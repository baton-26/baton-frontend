import "server-only";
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

/** 한쪽이 바꾼 조건 중 상대가 아직 확인해야 할 조건과 기한이다. */
type InterviewConfirmation = {
  actor: MatchRole;
  mode: "confirm";
  rows: ConditionDelta[];
  deadline: string;
  requirements: string[];
  validSince?: number;
};

/** 확인이 끝난 결정이나 추가 응답이 필요 없는 변경 안내다. */
type InterviewChange =
  | InterviewConfirmation
  | {
      actor: MatchRole;
      mode: "notice" | "continued" | "ended";
      rows: ConditionDelta[];
    };

/** 동의와 판단 근거를 포함한 서버 전용 면접 기록이다. */
export type StoredInterview = InterviewSchedule & {
  scheduleVersion?: number;
  results?: ResultEntry[];
  resultRequested?: boolean;
  resultRequestedAt?: string;
  consents: Partial<Record<MatchRole, boolean>>;
  change?: InterviewChange;
  otherConfirmation?: InterviewConfirmation;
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

/** 양쪽이 각각 조건을 고친 경우에도 먼저 요청한 확인을 보존한다. */
function confirmations(state: StoredInterview): InterviewConfirmation[] {
  if (state.change?.mode !== "confirm") return [];
  return state.otherConfirmation
    ? [state.change, state.otherConfirmation]
    : [state.change];
}

/** 종료한 사람이나 무응답 여부를 공개하지 않고 동일한 종료 결과를 얻는다. */
export function interviewEnded(state?: StoredInterview, now = Date.now()) {
  return (
    !!state &&
    (state.change?.mode === "ended" ||
      confirmations(state).some((entry) => now >= Date.parse(entry.deadline)))
  );
}

/** 응답을 기다리거나 종료된 동안 일정 변경 및 새로운 공개를 막는다. */
export function interviewOnHold(state: StoredInterview) {
  return state.change?.mode === "confirm" || state.change?.mode === "ended";
}

/** 서버가 허용한 상태에서 양측이 동의한 확정 일정만 공개한다. */
export function hasDisclosure(state: StoredInterview) {
  const decision = currentResult(state)?.decision;
  return (
    (!decision || (decision.held && decision.hiring === "undecided")) &&
    !interviewOnHold(state) &&
    state.stage === "confirmed" &&
    state.slots.some((slot) => slot.id === state.selection && slot.enabled) &&
    state.consents.owner === true &&
    state.consents.instructor === true
  );
}

/** 상대가 필수로 지정했고 지금 조건에 맞지 않는 항목만 돌려준다. */
function unmet(rows: Comparison[], role: MatchRole) {
  return rows
    .filter(
      (row) =>
        row.different &&
        (role === "owner" ? row.jobRule : row.teacherRule) === "필수",
    )
    .map((row) => row.label);
}

/** 확인 중 추가 수정된 경우에도 아직 확인하지 않은 변경 전후를 보존한다. */
function combinedRows(previous: ConditionDelta[], next: ConditionDelta[]) {
  const rows = new Map(previous.map((row) => [row.label, row]));
  for (const row of next) {
    const before = rows.get(row.label)?.before ?? row.before;
    if (row.after === before) rows.delete(row.label);
    else rows.set(row.label, { ...row, before });
  }
  return [...rows.values()];
}

/** 공고 마감이 앞당겨지면 진행 중인 확인 기한을 각각 그 시각 이내로 맞춘다. */
export function capInterviewDeadline(state: StoredInterview, close: number) {
  const waiting = confirmations(state);
  if (!waiting.some((entry) => close < Date.parse(entry.deadline)))
    return state;
  const [change, otherConfirmation] = waiting.map((entry) =>
    close < Date.parse(entry.deadline)
      ? {
          ...entry,
          deadline: new Date(close).toISOString(),
          validSince: state.revision + 1,
        }
      : entry,
  );
  return { ...state, change, otherConfirmation, revision: state.revision + 1 };
}

/** 기존 일정은 보존하고, 새로 어긋난 상대의 필수 조건에만 계속 여부를 묻는다. */
export function reviseInterview(
  state: StoredInterview,
  actor: MatchRole,
  rows: ConditionDelta[],
  before: Comparison[],
  after: Comparison[],
  deadline: string,
): StoredInterview {
  const recipient = actor === "owner" ? "instructor" : "owner";
  const previous = unmet(before, recipient);
  const newlyUnmet = unmet(after, recipient).filter(
    (label) => !previous.includes(label),
  );
  const waiting: InterviewConfirmation[] = [];
  if (!hasDisclosure(state)) {
    for (const pending of confirmations(state)) {
      const waitingRole = pending.actor === "owner" ? "instructor" : "owner";
      const remaining = unmet(after, waitingRole).filter((label) =>
        pending.requirements.includes(label),
      );
      const sameActor = pending.actor === actor;
      const requirements = sameActor
        ? [...new Set([...remaining, ...newlyUnmet])]
        : remaining;
      if (requirements.length)
        waiting.push({
          ...pending,
          validSince: state.revision + 1,
          rows: sameActor ? combinedRows(pending.rows, rows) : pending.rows,
          requirements,
          deadline: new Date(
            Math.min(Date.parse(pending.deadline), Date.parse(deadline)),
          ).toISOString(),
        });
    }
    if (newlyUnmet.length && !waiting.some((entry) => entry.actor === actor)) {
      waiting.push({
        actor,
        mode: "confirm",
        rows,
        deadline,
        requirements: newlyUnmet,
        validSince: state.revision + 1,
      });
    }
  }
  const [change, otherConfirmation] = waiting;
  return {
    ...state,
    change: change ?? { actor, mode: "notice", rows },
    otherConfirmation,
    revision: state.revision + 1,
  };
}

/** 계속을 선택해도 다른 쪽의 확인이 남아 있으면 기존 일정을 보관하고 기다린다. */
export function resolveInterviewChange(
  state: StoredInterview,
  role: MatchRole,
  revision: number,
  keep: boolean,
): StoredInterview | null {
  const waiting = confirmations(state);
  const decision = waiting.find((entry) => entry.actor !== role);
  if (!decision || interviewEnded(state)) return null;
  // 상대가 먼저 확인해도 내가 본 조건과 기한이 같다면 내 선택을 함께 반영한다.
  if (
    !Number.isInteger(revision) ||
    revision < (decision.validSince ?? state.revision) ||
    revision > state.revision
  )
    return null;
  const remaining = keep
    ? waiting.find((entry) => entry.actor === role)
    : undefined;
  return {
    ...state,
    change: remaining ?? {
      mode: keep ? "continued" : "ended",
      actor: decision.actor,
      rows: decision.rows,
    },
    otherConfirmation: undefined,
  };
}

/** 같은 기록도 변경자에게는 대기, 상대에게는 선택 가능한 화면으로 전달한다. */
export function interviewChangeView(
  state: StoredInterview,
  role: MatchRole,
): InterviewChangeView | undefined {
  const ended = interviewEnded(state);
  const change =
    (!ended && confirmations(state).find((entry) => entry.actor !== role)) ||
    state.change;
  if (!change) return;
  const status = ended
    ? "ended"
    : change.mode === "confirm"
      ? change.actor === role
        ? "wait"
        : "decide"
      : change.mode;
  return {
    status,
    subject: change.actor === "owner" ? "공고 조건" : "강사 희망 조건",
    rows: change.rows,
    ...(change.mode === "confirm" && !ended
      ? { deadline: change.deadline }
      : {}),
  };
}
