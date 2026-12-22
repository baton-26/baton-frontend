"use server";
import { revalidatePath } from "next/cache";
import {
  currentMember,
  updateMemberState,
} from "@/app/notifications/_lib/member-state";
import { reportTargets } from "./safety";

/** 새로고침해도 본인의 개발용 기본 정보만 유지한다. 연락처는 끝 네 자리 외에는 저장하지 않는다. */
export async function saveDetails(name: string, phone: string | null) {
  const member = await currentMember();
  if (
    !member ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 50 ||
    (phone !== null &&
      (typeof phone !== "string" || !/^\d{2,3}-?\d{3,4}-?\d{4}$/.test(phone)))
  )
    return null;
  const saved = await updateMemberState(member.accountId, (before) => ({
    ...before,
    details: {
      name: name.trim(),
      phone:
        phone === null
          ? (before.details?.phone ?? member.profile.phone)
          : phone.slice(0, phone.startsWith("02") ? 2 : 3) +
            "-****-" +
            phone.slice(-4),
    },
  }));
  revalidatePath("/account");
  return saved.noticeStates?.[member.accountId]?.details ?? null;
}

/** 현재 계정에 남은 예시 차단만 해제한다. */
export async function unblock() {
  const member = await currentMember();
  if (!member) return false;
  await updateMemberState(member.accountId, (before) =>
    before.unblocked ? before : { ...before, unblocked: true },
  );
  revalidatePath("/account");
  return true;
}

/** 당사자와 사유를 다시 검사하고 동일 제출의 재시도는 같은 접수 번호를 반환한다. */
export async function fileReport(
  number: string,
  reason: string,
  requestId: string,
) {
  const member = await currentMember();
  if (
    !member ||
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.length > 500 ||
    typeof requestId !== "string" ||
    !/^[-0-9a-f]{36}$/.test(requestId)
  )
    return null;
  const target = (await reportTargets(member)).find(
    (row) => row.number === number,
  );
  if (!target) return null;
  const id =
    "RPT-" +
    new Date().getFullYear() +
    "-" +
    crypto.randomUUID().slice(0, 8).toUpperCase();
  const saved = await updateMemberState(member.accountId, (before) => {
    if (before.reports?.some((row) => row.requestId === requestId))
      return before;
    const report = {
      id,
      target: target.label,
      category: member.role === "owner" ? "프로필 내용" : "공고 내용",
      reason: reason.trim(),
      status: "접수" as const,
      requestId,
    };
    return { ...before, reports: [report, ...(before.reports ?? [])] };
  });
  revalidatePath("/account");
  return (
    saved.noticeStates?.[member.accountId]?.reports?.find(
      (row) => row.requestId === requestId,
    )?.id ?? null
  );
}
