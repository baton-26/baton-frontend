import "server-only";
import { initialWorkspace } from "@/app/owner/_lib/academy-fixtures";
import { confirmedSlot } from "./interview-result";

import { withScheduleDelivery } from "@/app/notifications/_lib/schedule-delivery";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { readCatalog, saveCatalog } from "@/app/jobs/_lib/recruitment-store";
import { findParticipantMatch } from "./match-store";
import { legacyRound, type MatchRound } from "./condition-round";
import {
  hasDisclosure,
  interviewOnHold,
  legacyInterview,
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

/** 공개 시연은 공고를 등록한 본원의 예시 정보로 고정한다. 화면에서 선택한 학원을 따라 바꾸지 않는다. */
const academy = initialWorkspace.academies[0];
const defaultVenue = "경북 구미시 " + academy.address;

/** 장소와 취소는 면접 시작 시점까지만 변경할 수 있다. */
export function canEditInterview(state: StoredInterview, now: number) {
  const slot = confirmedSlot(state);
  return (
    !interviewOnHold(state) &&
    !currentResult(state) &&
    (!slot || futureSlot(slot, now))
  );
}
/** 한국 시간으로 이미 시작한 후보는 발송·선택·확정에서 다시 사용하지 않는다. */
function futureSlot(slot: Slot, now: number) {
  return Date.parse(slot.date + "T" + slot.time + ":00+09:00") > now;
}
/** 시간 경과로 기본 후보가 모두 무효가 되지 않도록 예시 서버가 다음 세 날짜를 보낸다. */
function suggestedSlots(now: number): Slot[] {
  return ["16:00", "15:00", "17:00"].map((time, i) => ({
    id: "slot-" + (i + 1),
    date: new Date(now + 32400000 + (2 + i * 2) * 86400000)
      .toISOString()
      .slice(0, 10),
    time,
    enabled: true,
  }));
}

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
    // 일정·장소·공개 변경을 알리는 기록에는 장소나 연락처를 복사하지 않는다.
    const event = next.cancelledBy
      ? "cancelled"
      : scheduleAction || next.scheduleVersion !== state.scheduleVersion
        ? next.stage
        : !hasDisclosure(state) && hasDisclosure(next)
          ? "disclosed"
          : hasDisclosure(next) && next.venue !== state.venue
            ? "venue"
            : null;
    const saved = event
      ? withScheduleDelivery(
          catalog,
          access.fixture,
          role,
          event,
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
    slots:
      role === "owner"
        ? stage === "accepted"
          ? suggestedSlots(Date.now())
          : slots
        : slots.filter((slot) => slot.enabled),
    ...(role === "owner"
      ? { venue: state.venue || defaultVenue, defaultVenue }
      : {}),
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
    new Date(slot.date).toISOString().slice(0, 10) === slot.date &&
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
        typeof change.venue === "string" &&
        change.venue.length <= 200 &&
        Array.isArray(change.slots) &&
        change.slots.every(validSlot) &&
        change.slots.some((s) => s.enabled) &&
        change.slots.every((s) => !s.enabled || futureSlot(s, Date.now())) &&
        new Set(change.slots.map((s) => s.date + "T" + s.time)).size ===
          change.slots.length &&
        new Set(change.slots.map((s) => s.id)).size === change.slots.length
      ) {
        return {
          ...state,
          stage: "offered",
          venue: change.venue.trim() || defaultVenue,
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
          state.slots.some(
            (s) =>
              s.enabled &&
              s.id === change.selection &&
              futureSlot(s, Date.now()),
          )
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
        change.stage === "confirmed" &&
        state.slots.some(
          (s) =>
            s.enabled && s.id === state.selection && futureSlot(s, Date.now()),
        )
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
  instructor: string,
): DisclosureView {
  const slot =
    state.stage === "confirmed" && !interviewOnHold(state)
      ? (state.slots.find((s) => s.id === state.selection) ?? null)
      : null;
  const allowed = hasDisclosure(state);
  const place = state.venue || defaultVenue;
  const owner = { name: academy.name, phone: academy.phone, place };
  const teacher =
    instructor === "instructor-time"
      ? { name: "시간 조건 예시 강사", phone: "010-0000-0167" }
      : instructor === "instructor-duties"
        ? { name: "업무 조건 예시 강사", phone: "010-0000-0209" }
        : { name: "이서연", phone: "010-0000-1042" };
  return {
    slot,
    revision: state.revision,
    consented: !!state.consents[role],
    mine: slot ? (role === "owner" ? owner : teacher) : null,
    ...(role === "owner" && slot ? { defaultVenue } : {}),
    ...(allowed && state.previousVenue
      ? { previousVenue: state.previousVenue }
      : {}),
    contact: allowed ? (role === "owner" ? teacher : owner) : null,
  };
}
/** 시작 전 당사자 한쪽의 취소로 종료한다. 동의를 닫고 뒤늦은 장소·동의 요청을 거절한다. */
export function cancelInterview(
  number: string,
  role: MatchRole,
  revision: number,
) {
  return updateInterview(number, role, (state) => {
    if (state.revision !== revision || !canEditInterview(state, Date.now()))
      return null;
    return {
      ...state,
      cancelledBy: role,
      consents: {},
      lastConsentChange: undefined,
      previousVenue: undefined,
    };
  });
}
/** 장소만 변경하면 시간과 동의를 그대로 유지한다. 공개 전 장소 이력은 강사에게 제공하지 않는다. */
export function changeVenue(number: string, revision: number, value: string) {
  return updateInterview(number, "owner", (state) => {
    if (
      state.stage !== "confirmed" ||
      state.revision !== revision ||
      !canEditInterview(state, Date.now()) ||
      typeof value !== "string" ||
      value.length > 200
    )
      return null;
    const venue = value.trim() || defaultVenue;
    const old = state.venue || defaultVenue;
    if (venue === old) return state;
    return {
      ...state,
      venue,
      previousVenue: hasDisclosure(state) ? old : undefined,
    };
  });
}
/** 일정과 공개할 정보가 같은 회차에 한해 당사자 본인의 묶음 동의를 기록한다. */
export async function changeConsent(
  number: string,
  role: MatchRole,
  revision: number,
) {
  return updateInterview(number, role, (state) => {
    const last = state.lastConsentChange;
    const recorded = currentResult(state)?.decision;
    if (recorded && (!recorded.held || recorded.hiring === "not-hired"))
      return null;
    const otherConsentOnly =
      last &&
      last.role !== role &&
      last.through === state.revision &&
      revision >= last.from &&
      revision < state.revision;
    if (
      state.stage !== "confirmed" ||
      (state.revision !== revision && !otherConsentOnly) ||
      interviewOnHold(state)
    )
      return null;
    if (state.consents[role]) return state;
    return {
      ...state,
      consents: { ...state.consents, [role]: true },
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
