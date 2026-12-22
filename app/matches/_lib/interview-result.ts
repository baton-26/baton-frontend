import "server-only";
import { requestConfirmation, reviewStatus } from "./hiring-review";
import type { StoredInterview } from "./interview-change";
import {
  INTERVIEW_MINUTES,
  type Slot,
} from "@/components/member/interview-types";
import {
  absenceLabels,
  hiringLabels,
  type ResultDecision,
  type ResultStatus,
} from "@/components/member/interview-result-types";

/** 기록 시점의 면접 회차·시각·기록자를 보존한다. 재조율 이전의 후보와 사유도 서버 안에만 남긴다. */
export type ResultEntry = {
  decision: ResultDecision;
  reportedAt: string;
  reportedBy: string;
  scheduleVersion: number;
  slot: Slot;
  previousSlots?: Slot[];
};

/** 새 일정에는 이전 회차에 제출한 결과가 적용되지 않는다. */
export function currentResult(state: StoredInterview) {
  const last = state.results?.at(-1);
  return last?.scheduleVersion === (state.scheduleVersion ?? 1)
    ? last
    : undefined;
}

/** 실제로 확정된 후보만 결과 기록의 기준으로 삼는다. */
export function confirmedSlot(state: StoredInterview) {
  return state.stage === "confirmed"
    ? state.slots.find((slot) => slot.id === state.selection && slot.enabled)
    : undefined;
}

/** 한국 시간으로 확정한 면접의 종료 시각이다. 경과 자체는 면접 진행 기록을 만들지 않는다. */
export function interviewEndsAt(slot: Slot) {
  return (
    Date.parse(slot.date + "T" + slot.time + ":00+09:00") +
    INTERVIEW_MINUTES * 60_000
  );
}

/** 서버가 확정한 진행 상태 중 상대에게 알려도 되는 결과만 추린다. */
export function resultStatus(
  state: StoredInterview,
  now: number,
): ResultStatus | undefined {
  const decision = currentResult(state)?.decision;
  if (decision?.held && decision.hiring === "hired" && state.hiringReview)
    return reviewStatus(state.hiringReview, now);
  if (decision) return decision.held ? decision.hiring : "not-held";
  const slot = confirmedSlot(state);
  if (slot && now >= interviewEndsAt(slot)) return "recordable";
}

/** 요청에서 허용된 열거값만 새 객체로 만들어 저장한다. */
function checkedDecision(input: ResultDecision): ResultDecision | null {
  if (!input || typeof input !== "object") return null;
  if (
    input.held === true &&
    typeof input.hiring === "string" &&
    Object.hasOwn(hiringLabels, input.hiring)
  )
    return { held: true, hiring: input.hiring };
  if (
    input.held === false &&
    typeof input.reason === "string" &&
    Object.hasOwn(absenceLabels, input.reason) &&
    (input.next === "reschedule" || input.next === "close")
  )
    return { held: false, reason: input.reason, next: input.next };
  return null;
}

/** 확정 일정과 최신 버전을 대조한 뒤 결과·진행 이력·공개 종료를 한 번에 반영한다. */
export function recordResult(
  state: StoredInterview,
  revision: number,
  input: ResultDecision,
  account: string,
  now: number,
): StoredInterview | null {
  const slot = confirmedSlot(state);
  const status = resultStatus(state, now);
  const decision = checkedDecision(input);
  if (
    !slot ||
    (status !== "recordable" && status !== "undecided") ||
    !decision ||
    state.revision !== revision ||
    state.hiringReview
  )
    return null;
  if (
    status === "undecided" &&
    (!decision.held || decision.hiring === "undecided")
  )
    return null;
  const scheduleVersion = state.scheduleVersion ?? 1;
  const reschedule = !decision.held && decision.next === "reschedule";
  const entry: ResultEntry = {
    decision,
    scheduleVersion,
    slot,
    reportedAt: new Date(now).toISOString(),
    reportedBy: account,
    ...(reschedule ? { previousSlots: state.slots } : {}),
  };
  const next = {
    ...state,
    results: [...(state.results ?? []), entry],
    resultRequested: false,
  };
  if (reschedule)
    return {
      ...next,
      scheduleVersion: scheduleVersion + 1,
      stage: "accepted",
      slots: [],
      previousVenue: undefined,
      selection: undefined,
      consents: {},
      lastConsentChange: undefined,
      change: undefined,
    };
  if (!decision.held || decision.hiring === "not-hired")
    return { ...next, consents: {}, lastConsentChange: undefined };
  if (decision.hiring === "hired") {
    const choice = input.held ? input.recruitment : undefined;
    // 대리 기록은 기존 모집 상태만 유지한다.
    if (choice === undefined)
      return { ...next, hiringReview: requestConfirmation(now, "unchanged") };
    if (choice !== "keep" && choice !== "close") return null;
    return { ...next, hiringReview: requestConfirmation(now, choice) };
  }
  return next;
}
