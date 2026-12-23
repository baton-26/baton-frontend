/** 원장이 진행한 면접에 기록할 수 있는 채용 결과다. */
export type HiringOutcome = "hired" | "not-hired" | "undecided";

export const hiringLabels = {
  hired: "채용",
  "not-hired": "미채용",
  undecided: "아직 결정 전",
} as const satisfies Record<HiringOutcome, string>;

export const absenceLabels = {
  cancelled: "일정 취소",
  absent: "상대가 참석하지 않음",
  other: "기타",
} as const;

/** 미진행 사유는 해당 공고 원장의 입력과 조회에서만 사용한다. */
export type AbsenceReason = keyof typeof absenceLabels;

/** 원장이 저장 버튼으로 명시적으로 제출하는 한 번의 결정이다. */
export type ResultDecision =
  | { held: true; hiring: HiringOutcome; recruitment?: "close" | "keep" }
  | { held: false; reason: AbsenceReason; next: "reschedule" | "close" };

/** 매칭 당사자에게 공개할 수 있는 결과다. 미진행 사유나 기록자 정보는 포함하지 않는다. */
export type ResultStatus =
  | "recordable"
  | HiringOutcome
  | "not-held"
  | "pending"
  | "disputed";

/** 채용 결과나 미진행 종료를 확정한 매칭은 지난 추천에서 조회한다. */
export function isFinalResult(status?: ResultStatus) {
  return status === "hired" || status === "not-hired" || status === "not-held";
}
