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
import { moment, when } from "./interviews";
import { flag } from "./jobs";
import { operatorHistory, publicNumber } from "./operator-jobs";

const root = "/admin/matches";
export const stages = {
  RESPONDING: "응답 중",
  SCHEDULING: "일정 조율",
  CONFIRMED: "일정 확정",
  HIRING: "채용 결과 처리",
  CLOSED: "종료",
};
export const recordingLabels = {
  ATTENDANCE: "면접 진행 여부 기록 가능",
  HIRING: "채용 결과 기록 가능",
  FINAL_DECISION: "최종 결과 변경 가능",
  BEFORE_END: "면접 종료 시각 전",
  NOT_CONFIRMED: "일정 미확정",
  REPORTED: "기록 완료",
  UNDER_REVIEW: "채용 이의 검토 중",
  CLOSED: "매칭 종료",
};

/** 일정 후보의 내부 ID는 기록할 때만 사용하고 장소나 개인별 응답은 읽지 않는다. */
function times(v: unknown) {
  const d = record(v);
  return when({ startAt: str(d.startAt), endAt: str(d.endAt) });
}

/** 서버의 처리 구분과 허용 플래그가 모두 일치할 때만 대리 기록을 연다. */
export function matchRow(value: unknown) {
  const m = record(value),
    id = uuid(m.id),
    recording = choice(m.recording, Object.keys(recordingLabels)),
    stage = choice(m.stage, Object.keys(stages));
  const version =
    m.scheduleVersion === null ? null : integer(m.scheduleVersion);
  const meeting =
    flag(m.canRecordAttendance) &&
    stage === "CONFIRMED" &&
    recording === "ATTENDANCE" &&
    version &&
    m.slotId
      ? { id, scheduleVersion: version, slotId: uuid(m.slotId) }
      : null;
  return {
    id,
    publicNo: integer(m.publicNo, 1),
    matchNo: integer(m.matchNo, 100000, 999999),
    round: integer(m.roundNo, 1),
    stage,
    recording,
    meeting,
    canHire:
      flag(m.canReportHiring) &&
      stage === "HIRING" &&
      (recording === "HIRING" || recording === "FINAL_DECISION"),
    version,
    confirmed: m.startAt === null ? null : times(m),
    waiting: m.waitingSince === null ? null : moment(str(m.waitingSince)),
    delayed: flag(m.delayed),
    past: flag(m.past),
    held: nullable(m.heldStatus),
    outcome: nullable(m.hiringOutcome),
  };
}
/** 지연 여부와 예정 종료 시각 경과 여부는 독립적인 서버 필터다. */
export async function operatorMatches(
  user: WebMember,
  query: URLSearchParams,
  signal: AbortSignal,
  cursor?: string,
) {
  const params = new URLSearchParams();
  const no = publicNumber(query),
    match = query.get("matchNo")?.trim(),
    stage = query.get("stage");
  if (no) params.set("publicNo", no);
  if (match) {
    if (!/^[1-9]\d{5}$/.test(match))
      throw new ApiError(
        400,
        "INVALID_NUMBER",
        "매칭 번호 여섯 자리를 확인해 주세요.",
      );
    params.set("matchNo", match);
  }
  if (stage) params.set("stage", choice(stage, Object.keys(stages)));
  for (const key of ["delayed", "past"]) {
    const v = query.get(key);
    if (v) params.set(key, choice(v, ["true", "false"]));
  }
  return readPage(
    user,
    root + (params.size ? "?" + params : ""),
    matchRow,
    signal,
    cursor,
  );
}
/** 감사 대상인 현재 회차와 최신 저장 권한을 함께 읽는다. */
export async function operatorMatch(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const d = record(
      await memberRequest(user, root + "/" + uuid(id), {
        signal,
        expectedStatus: 200,
      }),
    ),
    summary = matchRow(d.summary);
  if (summary.id !== id) throw invalidResponse(200);
  return {
    summary,
    slots: array(d.slots, (v) => times(record(v).time)),
    history: operatorHistory(d.history),
  };
}
