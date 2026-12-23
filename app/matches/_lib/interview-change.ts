import "server-only";
import type { HiringReview } from "./hiring-review";
import { join } from "node:path";
import { boardPreviewRoot } from "@/app/jobs/_lib/preview-store";
import { latestRevision } from "@/app/owner/_lib/revision-store";
import type { ConditionDelta } from "@/components/member/condition-revision";
import type {
  InterviewChangeView,
  InterviewSchedule,
} from "@/components/member/interview-types";
import type {
  Comparison,
  MatchRole,
} from "@/components/member/recommendations";
import type { MatchFixture } from "./fixtures";
import { currentResult, type ResultEntry } from "./interview-result";

/** 조건 변경 결과를 저장한다. 상대의 추가 응답이나 별도 기한은 없다. */
type InterviewChange = {
  actor: MatchRole;
  mode: "notice" | "ended";
  rows: ConditionDelta[];
};

/** 동의와 판단 근거를 포함한 서버 전용 면접 기록이다. */
export type StoredInterview = InterviewSchedule & {
  scheduleVersion?: number;
  cancelledBy?: MatchRole;
  previousVenue?: string;
  results?: ResultEntry[];
  hiringReview?: HiringReview;
  resultRequested?: boolean;
  resultRequestedAt?: string;
  consents: Partial<Record<MatchRole, boolean>>;
  change?: InterviewChange;
  // 같은 당사자의 연속 동의 변경만 있었다면 상대가 보고 있던 일정은 여전히 유효하다.
  lastConsentChange?: { role: MatchRole; from: number; through: number };
};

/** 공용 저장소로 옮기기 전에 확정한 일정·동의도 계속 사용한다. */
export function legacyInterview(match: MatchFixture) {
  return latestRevision<StoredInterview>(
    join(boardPreviewRoot, "interviews", match.round),
    match.initialInterview ?? {
      revision: 0,
      stage: "accepted",
      slots: [],
      consents: {},
    },
  );
}

/** 직접 취소되거나 조건 변경으로 종료된 면접은 이후 어떤 경로에서도 공개하거나 수정하지 않는다. */
export function interviewEnded(state?: StoredInterview) {
  return !!state?.cancelledBy || state?.change?.mode === "ended";
}
export const interviewOnHold = interviewEnded;

/** 서버가 허용한 상태에서 양측이 동의한 확정 일정만 공개한다. */
export function hasDisclosure(state: StoredInterview) {
  const decision = currentResult(state)?.decision;
  return (
    !state.hiringReview?.disputedAt &&
    (!decision || (decision.held && decision.hiring !== "not-hired")) &&
    !interviewOnHold(state) &&
    state.stage === "confirmed" &&
    state.slots.some((slot) => slot.id === state.selection && slot.enabled) &&
    state.consents.owner === true &&
    state.consents.instructor === true
  );
}

/** 바뀐 항목이 양쪽 모두 필수이고 충돌할 때만 종료한다. 기존 불일치나 안내 문구는 제외한다. */
export function reviseInterview(
  state: StoredInterview,
  actor: MatchRole,
  rows: ConditionDelta[],
  comparison: Comparison[],
): StoredInterview {
  const edited = new Set(
    rows.map(({ label }) => (label === "수강 대상" ? "담당 대상" : label)),
  );
  const cancel = comparison.some(
    (row) =>
      edited.has(row.label) &&
      row.different &&
      row.jobRule === "필수" &&
      row.teacherRule === "필수",
  );
  return {
    ...state,
    change: { actor, mode: cancel ? "ended" : "notice", rows },
    consents: cancel ? {} : state.consents,
    revision: state.revision + 1,
  };
}

/** 종료 사유는 양쪽에, 유지된 면접의 변경 안내는 상대에게만 전달한다. */
export function interviewChangeView(
  state: StoredInterview,
  role: MatchRole,
): InterviewChangeView | undefined {
  const change = state.change;
  if (!change || (change.mode !== "ended" && change.actor === role)) return;
  return {
    status: change.mode === "ended" ? "ended" : "notice",
    subject: change.actor === "owner" ? "공고 조건" : "강사 희망 조건",
    rows: change.rows,
  };
}
