import type { ScheduleChange, Slot } from "@/components/member/interview-types";
import type { MatchRole } from "@/components/member/recommendations";
import { offerError, slotStart } from "@/components/member/interview-slots";
import { interviewOnHold, type StoredInterview } from "./interview-change";
import { currentResult } from "./interview-result";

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

/** 새 회차에는 이전 시간·장소와 그 조건에 대한 공개 동의를 넘기지 않는다. */
function restart(state: StoredInterview, role: MatchRole): StoredInterview {
  return {
    ...state,
    scheduleVersion: (state.scheduleVersion ?? 1) + 1,
    stage: role === "instructor" ? "requested" : "accepted",
    selection: undefined,
    slots: [],
    venue: undefined,
    previousVenue: undefined,
    consents: {},
    lastConsentChange: undefined,
  };
}

/** 참여자 확인 후 저장 직전의 회차와 역할, 시간, 진행 단계로 요청을 재검증한다. */
export function nextSchedule(
  state: StoredInterview,
  role: MatchRole,
  revision: number,
  change: ScheduleChange,
  now: number,
  defaultVenue: string,
): StoredInterview | null {
  if (
    state.revision !== revision ||
    interviewOnHold(state) ||
    currentResult(state)
  )
    return null;
  const selected = state.slots.find(
    (slot) => slot.enabled && slot.id === state.selection,
  );
  if (change.stage === "reschedule") {
    if (state.stage !== "selected" && state.stage !== "confirmed") return null;
    if (
      state.stage === "confirmed" &&
      (!selected || slotStart(selected) <= now)
    )
      return null;
    return restart(state, role);
  }
  if (state.stage === "confirmed") return null;
  if (state.stage === "selected") {
    // 확정할 때는 직전 제안을 수정하거나 다른 후보를 끼워 넣을 수 없다.
    if (
      role !== "owner" ||
      change.stage !== "confirmed" ||
      !selected ||
      slotStart(selected) <= now
    )
      return null;
    return { ...state, stage: "confirmed" };
  }
  if (role === "owner" && change.stage === "offered") {
    const { slots, venue } = change;
    if (
      typeof venue !== "string" ||
      venue.length > 200 ||
      !Array.isArray(slots) ||
      !slots.every(validSlot) ||
      new Set(slots.map((s) => s.id)).size !== slots.length ||
      new Set(slots.map((s) => s.date + "T" + s.time)).size !== slots.length ||
      offerError(slots, now)
    )
      return null;
    return {
      ...state,
      stage: "offered",
      venue: venue.trim() || defaultVenue,
      slots: slots.map(({ id, date, time, enabled }) => ({
        id,
        date,
        time,
        enabled,
      })),
      selection: undefined,
    };
  }
  if (role !== "instructor" || state.stage !== "offered") return null;
  if (change.stage === "requested") return restart(state, role);
  if (
    change.stage === "selected" &&
    state.slots.some(
      (slot) =>
        slot.enabled && slot.id === change.selection && slotStart(slot) > now,
    )
  )
    return { ...state, stage: "selected", selection: change.selection };
  return null;
}
