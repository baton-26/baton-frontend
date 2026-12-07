import "server-only";
import { join } from "node:path";
import { boardPreviewRoot } from "@/app/jobs/_lib/preview-store";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import {
  latestRevision,
  updateRevision,
} from "@/app/owner/_lib/revision-store";
import { findParticipantMatch, matchDetail } from "./match-store";
import type { MatchRole } from "@/components/member/recommendations";
import type {
  DisclosureView,
  InterviewSchedule,
  ScheduleChange,
  Slot,
} from "@/components/member/interview-types";

/** 기존 일정·동의 화면의 권한 근거는 같은 회차에 대한 양측 희망과 서버의 공유 기록이다. */
type Interview = InterviewSchedule & {
  consents: Partial<Record<MatchRole, boolean>>;
};
const initial: Interview = {
  revision: 0,
  stage: "accepted",
  slots: [],
  consents: {},
};
/** 번호와 역할을 새로 검증하고 매칭 성사가 확정된 경우에만 다음 화면의 자료를 읽는다. */
export async function interviewAccess(number: string) {
  const session = await currentBoardSession();
  const fixture = findParticipantMatch(number, session);
  const detail = await matchDetail(number, session);
  if (!fixture || session.role === "guest" || detail?.status !== "matched")
    return null;
  const directory = join(boardPreviewRoot, "interviews", fixture.round);
  const state = await latestRevision(directory, initial);
  const revised = detail.change ? detail.comparison : [];
  const match = {
    id: number,
    path: "/matches/" + number,
    subject: detail.subject,
    academy: detail.area,
    hours:
      revised.find((row) => row.label === "요일·시간")?.job ?? fixture.hours,
    pay: revised.find((row) => row.label === "급여")?.job ?? fixture.pay,
    flag: detail.fit,
  };
  return {
    directory,
    state,
    match,
    role: session.role,
    validUntil: session.validUntil,
  };
}
/** 렌더링 시 일정에 필요 없는 상대 동의는 전송하지 않는다. */
export function publicSchedule(
  state: Interview,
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
  const access = await interviewAccess(number);
  if (!access || access.role !== role || !change) return false;
  let saved = false;
  await updateRevision<Interview>(access.directory, initial, (state) => {
    saved = false;
    if (state.revision !== revision || state.stage === "confirmed")
      return state;
    if (
      role === "owner" &&
      change.stage === "offered" &&
      Array.isArray(change.slots) &&
      change.slots.every(validSlot) &&
      change.slots.some((s) => s.enabled) &&
      new Set(change.slots.map((s) => s.id)).size === change.slots.length
    ) {
      saved = true;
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
        saved = true;
        return { ...state, stage: "selected", selection: change.selection };
      }
      if (change.stage === "requested") {
        saved = true;
        return { ...state, stage: "requested", selection: undefined };
      }
    }
    if (
      role === "owner" &&
      state.stage === "selected" &&
      change.stage === "confirmed"
    ) {
      saved = true;
      return { ...state, stage: "confirmed" };
    }
    return state;
  });
  return saved;
}
/** 일정 확정·양측 동의를 모두 확인한 순간에만 상대의 예시 연락처를 구성한다. */
export function disclosureView(
  state: Interview,
  role: MatchRole,
): DisclosureView {
  const slot =
    state.stage === "confirmed"
      ? (state.slots.find((s) => s.id === state.selection) ?? null)
      : null;
  const allowed = !!slot && state.consents.owner && state.consents.instructor;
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
  const access = await interviewAccess(number);
  if (!access || access.role !== role || typeof consent !== "boolean")
    return false;
  const saved = await updateRevision<Interview>(
    access.directory,
    initial,
    (state) => {
      if (
        state.stage !== "confirmed" ||
        (consent && state.revision !== revision) ||
        state.consents[role] === consent
      )
        return state;
      return { ...state, consents: { ...state.consents, [role]: consent } };
    },
  );
  return saved.stage === "confirmed" && saved.consents[role] === consent;
}
