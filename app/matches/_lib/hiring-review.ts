import "server-only";
import type { StoredInterview } from "./interview-change";

/** 근거와 담당자는 운영자 전용이다. 회원 화면에는 확정 결과와 시각만 투영한다. */
export type DisputeDecision = {
  outcome: "hired" | "not-hired";
  reviewedAt: string;
  reviewedBy: string;
  evidence: string;
};

/** 한 면접에 하나만 연결하는 확인 요청이다. 종료한 공고와 철회한 동의는 복원하지 않는다. */
export type HiringReview = {
  dueAt: string;
  recruitment: "keep" | "close" | "unchanged";
  confirmedAt?: string;
  disputedAt?: string;
  decision?: DisputeDecision;
};

/** 실제 연동 시 서버가 지정하는 기한을 개발용 저장소에서 한 번만 발급한다. */
export function requestConfirmation(
  now: number,
  recruitment: HiringReview["recruitment"],
): HiringReview {
  return { dueAt: new Date(now + 2 * 86400000).toISOString(), recruitment };
}

/** 조회는 쓰기를 일으키지 않는다. 이의 접수가 기한 경과보다 항상 우선한다. */
export function reviewStatus(review: HiringReview, now: number) {
  if (review.disputedAt) return review.decision?.outcome ?? "disputed";
  if (review.confirmedAt || now >= Date.parse(review.dueAt)) return "hired";
  return "pending";
}

/** 강사 응답을 검증한 뒤 이의와 동의 철회를 한 버전에 함께 저장한다. */
export function respondToHiring(
  state: StoredInterview,
  revision: number,
  answer: "confirm" | "dispute",
  now: number,
): StoredInterview | null {
  const review = state.hiringReview;
  if (
    !review ||
    state.revision !== revision ||
    reviewStatus(review, now) !== "pending"
  )
    return null;
  const at = new Date(now).toISOString();
  if (answer === "confirm")
    return { ...state, hiringReview: { ...review, confirmedAt: at } };
  if (answer !== "dispute") return null;
  return {
    ...state,
    hiringReview: { ...review, disputedAt: at },
    consents: {},
    lastConsentChange: undefined,
    previousVenue: undefined,
  };
}
