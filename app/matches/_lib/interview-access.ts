import "server-only";
import { withScheduleDelivery } from "@/app/notifications/_lib/schedule-delivery";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { readCatalog, saveCatalog } from "@/app/jobs/_lib/recruitment-store";
import { findParticipantMatch } from "./match-store";
import { legacyRound, type MatchRound } from "./condition-round";
import {
  hasDisclosure,
  interviewOnHold,
  legacyInterview,
  resolveInterviewChange,
  type StoredInterview,
} from "./interview-change";
import type { MatchRole } from "@/components/member/recommendations";
import { recordResult, currentResult } from "./interview-result";
import type { ResultDecision } from "@/components/member/interview-result-types";
import type {
  DisclosureView,
  InterviewSchedule,
  ScheduleChange,
  Slot,
} from "@/components/member/interview-types";

/** 추천 단계에서 이미 종료된 회차는 면접 자료를 열 수 없다. 면접 중 종료된 기록은 양측에 남긴다. */
function hasInterview(round: MatchRound) {
  return (
    !round.change?.ended &&
    round.intents.owner === "want" &&
    round.intents.instructor === "want"
  );
}
/** 번호와 역할을 새로 검증하고 매칭 성사가 확정된 경우에만 다음 화면의 자료를 읽는다. */
export async function interviewAccess(number: string) {
  const session = await currentBoardSession();
  const fixture = findParticipantMatch(number, session);
  if (!fixture || session.role === "guest") return null;
  const catalog = await readCatalog();
  const round = catalog.rounds?.[number] ?? (await legacyRound(fixture));
  if (!hasInterview(round)) return null;
  const state = round.interview ?? (await legacyInterview(fixture));
  const revised = round.conditions?.comparison ?? [];
  const match = {
    id: number,
    path: "/matches/" + number,
    posting: fixture.posting,
    subject: round.conditions?.subject ?? fixture.subject,
    academy: round.conditions?.area ?? fixture.area,
    hours:
      revised.find((row) => row.label === "요일·시간")?.job ?? fixture.hours,
    pay: revised.find((row) => row.label === "급여")?.job ?? fixture.pay,
    flag: round.conditions?.fit ?? fixture.fit,
  };
  return {
    round,
    state,
    match,
    now: Date.now(),
    role: session.role,
    accountId: session.accountId,
    fixture,
    validUntil: session.validUntil,
  };
}
/** 조건 저장과 일정·동의·결정을 같은 원자적 갱신 안에서 최신 권한으로 적용한다. */
async function updateInterview(
  number: string,
  role: MatchRole,
  update: (state: StoredInterview, account: string) => StoredInterview | null,
  scheduleAction = false,
) {
  const access = await interviewAccess(number);
  if (!access || access.role !== role || !access.accountId) return false;
  const account = access.accountId;
  let applied = false;
  await saveCatalog((catalog) => {
    applied = false;
    const round = catalog.rounds?.[number] ?? access.round;
    if (!hasInterview(round)) return catalog;
    const state = round.interview ?? access.state;
    const next = update(state, account);
    if (!next) return catalog;
    applied = true;
    if (next === state) return catalog;
    const changedSchedule =
      scheduleAction || next.scheduleVersion !== state.scheduleVersion;
    const saved = changedSchedule
      ? withScheduleDelivery(
          catalog,
          access.fixture,
          role,
          next.stage,
          state.revision + 1,
        )
      : catalog;
    return {
      ...saved,
      rounds: {
        ...catalog.rounds,
        [number]: {
          ...round,
          interview: { ...next, revision: state.revision + 1 },
        },
      },
    };
  });
  return applied;
}

/** 세션의 실제 공고 소유자만 해당 면접의 결과를 같은 저장 트랜잭션에 기록할 수 있다. */
export function changeResult(
  number: string,
  revision: number,
  decision: ResultDecision,
) {
  return updateInterview(number, "owner", (state, account) =>
    interviewOnHold(state)
      ? null
      : recordResult(state, revision, decision, account, Date.now()),
  );
}
/** 렌더링 시 일정에 필요 없는 상대 동의는 전송하지 않는다. */
export function publicSchedule(
  state: StoredInterview,
  role: MatchRole,
): InterviewSchedule {
  const { revision, stage, slots, selection } = state;
  return {
    revision,
    stage,
    slots: role === "owner" ? slots : slots.filter((slot) => slot.enabled),
    selection,
  };
}
/** 자유 입력 내용을 포함할 수 없도록 시각·날짜·식별자가 유효한 후보만 허용한다. */
function validSlot(slot: Slot) {
  return (
    !!slot &&
    typeof slot.id === "string" &&
    /^(?:slot-\d+|[a-f\d-]{36})$/.test(slot.id) &&
    typeof slot.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(slot.date) &&
    Number.isFinite(Date.parse(slot.date)) &&
    typeof slot.time === "string" &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.time) &&
    typeof slot.enabled === "boolean"
  );
}
/** 기존 일정 선택 동작을 그 단계의 당사자만 제출할 수 있게 하고 최신 버전에 한 번만 적용한다. */
export async function changeInterview(
  number: string,
  role: MatchRole,
  revision: number,
  change: ScheduleChange,
) {
  if (!change) return false;
  return updateInterview(
    number,
    role,
    (state) => {
      if (
        state.revision !== revision ||
        state.stage === "confirmed" ||
        interviewOnHold(state)
      )
        return null;
      if (
        role === "owner" &&
        change.stage === "offered" &&
        Array.isArray(change.slots) &&
        change.slots.every(validSlot) &&
        change.slots.some((s) => s.enabled) &&
        new Set(change.slots.map((s) => s.id)).size === change.slots.length
      ) {
        return {
          ...state,
          stage: "offered",
          slots: change.slots.map(({ id, date, time, enabled }) => ({
            id,
            date,
            time,
            enabled,
          })),
          selection: undefined,
        };
      }
      if (role === "instructor" && state.stage === "offered") {
        if (
          change.stage === "selected" &&
          state.slots.some((s) => s.enabled && s.id === change.selection)
        ) {
          return { ...state, stage: "selected", selection: change.selection };
        }
        if (change.stage === "requested") {
          return { ...state, stage: "requested", selection: undefined };
        }
      }
      if (
        role === "owner" &&
        state.stage === "selected" &&
        change.stage === "confirmed"
      ) {
        return { ...state, stage: "confirmed" };
      }
      return null;
    },
    true,
  );
}
/** 일정 확정·양측 동의를 모두 확인한 순간에만 상대의 예시 연락처를 구성한다. */
export function disclosureView(
  state: StoredInterview,
  role: MatchRole,
): DisclosureView {
  const slot =
    state.stage === "confirmed" && !interviewOnHold(state)
      ? (state.slots.find((s) => s.id === state.selection) ?? null)
      : null;
  const allowed = hasDisclosure(state);
  return {
    slot,
    revision: state.revision,
    consented: !!state.consents[role],
    contact: allowed
      ? role === "owner"
        ? { name: "예시 강사", phone: "010-0000-1042" }
        : {
            name: "예시 학원",
            phone: "010-0000-0101",
            place: "구미시 예시로 32, 3층",
          }
      : null,
  };
}
/** 일정이 확정된 당사자의 동의만 저장하고 철회 즉시 다음 조회에서 연락처를 제외한다. */
export async function changeConsent(
  number: string,
  role: MatchRole,
  revision: number,
  consent: boolean,
) {
  if (typeof consent !== "boolean") return false;
  return updateInterview(number, role, (state) => {
    const last = state.lastConsentChange;
    const recorded = currentResult(state)?.decision;
    if (recorded && (!recorded.held || recorded.hiring !== "undecided"))
      return null;
    const otherConsentOnly =
      last &&
      last.role !== role &&
      last.through === state.revision &&
      revision >= last.from &&
      revision < state.revision;
    if (
      state.stage !== "confirmed" ||
      (consent &&
        ((state.revision !== revision && !otherConsentOnly) ||
          interviewOnHold(state)))
    )
      return null;
    if (state.consents[role] === consent) return state;
    return {
      ...state,
      consents: { ...state.consents, [role]: consent },
      lastConsentChange: {
        role,
        from:
          last?.role === role && last.through === state.revision
            ? last.from
            : state.revision,
        through: state.revision + 1,
      },
    };
  });
}

/** 변경을 받은 당사자의 명시적 선택만 해당 기한과 버전에서 한 번 반영한다. */
export function decideInterview(
  number: string,
  role: MatchRole,
  revision: number,
  keep: boolean,
) {
  if (typeof keep !== "boolean") return Promise.resolve(false);
  return updateInterview(number, role, (state) =>
    resolveInterviewChange(state, role, revision, keep),
  );
}
