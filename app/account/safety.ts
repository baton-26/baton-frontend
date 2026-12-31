import "server-only";
import { recommendations } from "@/app/matches/_lib/match-store";
import { anonymousTitle } from "@/components/member/recommendations";
import type { Member } from "@/app/notifications/_lib/member-state";

/** 신고 원문을 새 알림·추천에 복사하지 않는다. 내 계정에 필요한 요약만 전달한다. */
export type SafetyReport = {
  id: string;
  target: string;
  category: string;
  status: "접수" | "검토 중" | "처리 완료";
};
/** 계정별 서버 저장 자료다. 신고 사유와 중복 방지 키는 화면으로 내보내지 않는다. */
export type SafetyRecord = {
  unblocked?: boolean;
  reports?: (SafetyReport & { reason: string; requestId: string })[];
  details?: { name: string; phone: string };
};

/** 본인에게 배정된 익명 매칭만 신고 대상으로 다시 조회한다. */
export async function reportTargets(member: Member) {
  return (await recommendations(member)).map((item) => ({
    number: item.number,
    label: anonymousTitle(item),
  }));
}

/** 차단과 신고 이력을 역할·계정별로 분리한다. */
export function safetyView(member: Member, record: SafetyRecord) {
  const owner = member.role === "owner";
  const blocked = owner ? "TC-482270" : "AC-482270 · 구미시 인동동";
  const initial: SafetyReport = {
    id: "RPT-2026-0086",
    target: blocked,
    category: owner ? "프로필 내용" : "공고 내용",
    status: "검토 중",
  };
  return {
    blocked: record.unblocked ? null : blocked,
    reports: [
      ...(record.reports ?? []).map(({ id, category, status, target }) => ({
        id,
        category,
        status,
        target,
      })),
      initial,
      // 종결 후 원문 보관 기간이 지난 예시에는 신고 사유나 답변을 넣지 않는다.
      {
        ...initial,
        id: "RPT-2026-0037",
        status: "처리 완료",
      } satisfies SafetyReport,
    ],
  };
}
