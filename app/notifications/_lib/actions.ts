"use server";
import { revalidatePath } from "next/cache";
import type { NoticePreferences } from "@/components/member/notification-types";
import { currentMember, updateMemberState } from "./member-state";
import { noticeFeed } from "./notice-feed";

/** 허용된 세 선택지만 저장한다. 필수 계정 안내를 끄는 옵션은 요청과 저장 모델에 없다. */
export async function saveNoticePreferences(input: NoticePreferences) {
  const member = await currentMember();
  if (
    !member ||
    !input ||
    typeof input.recommendations !== "boolean" ||
    typeof input.interviews !== "boolean" ||
    typeof input.email !== "boolean"
  )
    return false;
  const { recommendations, interviews, email } = input;
  const preferences = { recommendations, interviews, email };
  await updateMemberState(member.accountId, (before) => {
    if (
      Object.entries(preferences).every(
        ([key, value]) =>
          before.preferences[key as keyof NoticePreferences] === value,
      )
    )
      return before;
    return {
      ...before,
      preferences,
      changes: [
        ...(before.changes ?? []),
        { at: new Date().toISOString(), preferences },
      ],
    };
  });
  revalidatePath("/account");
  return true;
}

/** 세션 수신자의 실제 알림만 읽음으로 표시한다. 개별 이동 주소도 서버가 다시 확인한다. */
export async function readMemberNotices(id: string | null) {
  const member = await currentMember();
  if (!member || (id !== null && typeof id !== "string")) return null;
  const feed = await noticeFeed(member);
  const selected = id === null ? feed : feed.filter((item) => item.id === id);
  if (id !== null && !selected.length) return null;
  const at = new Date().toISOString();
  await updateMemberState(member.accountId, (before) => {
    const unread = selected.filter(
      (item) => !item.read && !Object.hasOwn(before.readAt, item.id),
    );
    if (!unread.length) return before;
    return {
      ...before,
      readAt: {
        ...before.readAt,
        ...Object.fromEntries(unread.map((item) => [item.id, at])),
      },
    };
  });
  revalidatePath("/notifications");
  return { href: id === null ? null : selected[0].href };
}
