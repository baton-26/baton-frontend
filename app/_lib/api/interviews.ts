import {
  array,
  choice,
  integer,
  nullable,
  readPage,
  record,
  str,
  uuid,
} from "./member-data";
import { memberRequest, type WebMember } from "./session";
import { ApiError, invalidResponse } from "./problem";
import { instant, koreanTime, flag } from "./jobs";
import { subjects, grades } from "./instructor-profile";
import {
  codes,
  publicJob,
  publicTeacher,
  conditionNotice,
} from "./recommendations";
const root = "/interviews";
/** 현재 회차의 일정 후보만 사용한다. */
function readSlot(value: unknown) {
  const s = record(value);
  return {
    id: uuid(s.id),
    startAt: str(s.startAt),
    endAt: str(s.endAt),
    available: flag(s.available),
  };
}
/** 표시할 날짜와 시각은 한국 시각으로 통일한다. */
export function moment(value: string) {
  return koreanTime(value).replace("T", " ");
}
/** 후보가 자정을 지나는 경우 종료 날짜도 함께 표시한다. */
export function when(slot: { startAt: string; endAt: string }) {
  const start = moment(slot.startAt),
    end = moment(slot.endAt);
  return (
    start +
    " – " +
    (start.slice(0, 10) === end.slice(0, 10) ? end.slice(11) : end)
  );
}
/** 상태와 공개 절차 진입 여부를 서버 판정에서 읽는다. */
export function readInterview(value: unknown) {
  const d = record(value),
    slots = array(d.slots, readSlot);
  const selectedSlotId =
      d.selectedSlotId === null ? null : uuid(d.selectedSlotId),
    selected = slots.find((x) => x.id === selectedSlotId);
  const state = choice(d.state, ["CONFIRMED", "SCHEDULING"] as const);
  if ((selectedSlotId || state === "CONFIRMED") && !selected)
    throw invalidResponse(200);
  return {
    id: uuid(d.id),
    // 신고는 일정 변경 횟수와 독립적인 추천 회차에 귀속된다.
    roundId: uuid(d.roundId),
    matchNo: integer(d.matchNo, 100000, 999999),
    academyUnderReview: flag(d.academyUnderReview),
    canCancel: flag(d.canCancel),
    scheduleVersion: integer(d.scheduleVersion, 1),
    state,
    workRegionId: str(d.workRegionId),
    subjects: codes(subjects, d.subjects),
    grades: codes(grades, d.grades),
    needsProposal: flag(d.needsProposal),
    waiting: flag(d.awaitingOwnerConfirmation),
    review: flag(d.canReviewDisclosure),
    selectedSlotId,
    selected,
    slots,
  };
}
/** 매칭과 일정 회차를 연결하는 서버 요약이다. */
export type Interview = ReturnType<typeof readInterview>;
/** 당사자별 목록을 조회한다. */
export function interviews(
  user: WebMember,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(user, root, readInterview, signal, cursor);
}
/** 신고 가능한 본인 회차만 서버 순서대로 조회한다. 취소·종료 사유나 상대 정보는 보관하지 않는다. */
export function reportTargets(
  user: WebMember,
  signal: AbortSignal,
  cursor?: string,
) {
  if (user.role === "OPERATOR")
    throw new TypeError("일반 회원 전용 조회입니다.");
  return readPage(
    user,
    root + "/report-targets",
    (value) => {
      const row = record(value);
      const matchedAt = moment(str(row.matchedAt));
      if (!matchedAt) throw invalidResponse(200);
      return {
        // 같은 매칭에서 다시 성사된 회차도 별도의 행이므로 목록 키는 회차 ID다.
        id: uuid(row.roundId),
        caseId: uuid(row.caseId),
        matchNo: integer(row.matchNo, 100000, 999999),
        matchedAt,
      };
    },
    signal,
    cursor,
  );
}
/** 면접 상세에서 상대의 장소나 연락처를 미리 받지 않는다. */
export async function interview(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  try {
    const d = record(
      await memberRequest(user, root + "/" + uuid(id), {
        signal,
        expectedStatus: 200,
      }),
    );
    const item = readInterview(d.summary);
    if (item.id !== id) throw invalidResponse(200);
    return {
      item,
      job: publicJob(d.job),
      teacher: publicTeacher(d.instructor),
      venue:
        user.role === "OWNER" && !item.academyUnderReview
          ? nullable(d.venue)
          : null,
      changes: array(d.conditionChanges, conditionNotice),
    };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
/** 입력값은 전송 직전까지 한국 시각을 유지한다. */
export type Range = { start: string; end: string };
/** 미래의 30분 단위 후보 세 건을 검증한다. 인접한 후보는 허용한다. */
export function rangeErrors(slots: Range[], now = Date.now()) {
  return slots.map(({ start, end }, i) => {
    if (!start || !end) return "시작과 종료를 모두 입력해 주세요.";
    if (![start, end].every((x) => /T\d{2}:(00|30)$/.test(x)))
      return "정각이나 30분 단위로 입력해 주세요.";
    if (Date.parse(instant(start)!) <= now)
      return "현재보다 늦은 시간을 선택해 주세요.";
    if (end <= start) return "종료는 시작보다 늦어야 해요.";
    if (slots.some((s, j) => i !== j && s.start < end && s.end > start))
      return "다른 후보와 시간이 겹쳐요.";
    return "";
  });
}
/** 동작별 요청에 필요한 값만 받는다. */
export type ScheduleCommand =
  | { kind: "slots"; slots: Range[]; venue: string }
  | { kind: "select-slot" | "confirm"; slotId: string }
  | { kind: "request-slots" | "reschedule" | "cancel" };
/** 변경 시점에 읽은 회차·선택과 제출 대상을 결합한다. */
export async function schedule(
  user: WebMember,
  item: Interview,
  cmd: ScheduleCommand,
  signal: AbortSignal,
) {
  const { id, scheduleVersion, state, selectedSlotId } = item;
  // 재검수 중에도 기존 면접 취소에는 조회한 선택과 일정 회차가 필요하다.
  if (
    (item.academyUnderReview && cmd.kind !== "cancel") ||
    (!item.canCancel && (cmd.kind === "cancel" || cmd.kind === "reschedule"))
  ) {
    throw new ApiError(
      409,
      "STATE_CONFLICT",
      "현재 면접 상태에서는 요청할 수 없어요.",
    );
  }
  const payload: Record<string, unknown> = { scheduleVersion };
  if (cmd.kind === "slots") {
    if (cmd.slots.length !== 3 || rangeErrors(cmd.slots).some(Boolean))
      throw new ApiError(
        400,
        "INVALID_SLOT",
        "후보 시간을 다시 확인해 주세요.",
      );
    payload.slots = cmd.slots.map((x) => ({
      startAt: instant(x.start),
      endAt: instant(x.end),
    }));
    if (cmd.venue.trim()) payload.venue = cmd.venue.trim();
  } else if ("slotId" in cmd) payload.slotId = uuid(cmd.slotId);
  else if (cmd.kind !== "request-slots")
    Object.assign(payload, { state, selectedSlotId });
  const d = record(
    await memberRequest(user, root + "/" + uuid(id) + "/" + cmd.kind, {
      method: "POST",
      body: payload,
      signal,
      expectedStatus: cmd.kind === "slots" ? 201 : 200,
    }),
  );
  if (d.id !== id || integer(d.scheduleVersion) < scheduleVersion)
    throw invalidResponse(200);
  if (cmd.kind === "slots") {
    if (array(d.slotIds, uuid).length !== 3) throw invalidResponse(201);
  } else choice(d.state, ["SCHEDULING", "CONFIRMED", "CANCELLED"]);
}
