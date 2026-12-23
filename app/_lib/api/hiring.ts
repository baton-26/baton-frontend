import {
  choice,
  integer,
  nullable,
  readPage,
  record,
  str,
  uuid,
} from "./member-data";
import { type WebMember, memberRequest } from "./session";
import { invalidResponse } from "./problem";
export const decisions = { HIRED: "채용", NOT_HIRED: "미채용" };
export const reporting = { ...decisions, UNDECIDED: "아직 결정 전" };
export const resultStates = {
  ...reporting,
  PENDING: "결과 기록 전",
  UNDER_REVIEW: "운영자 확인 중",
  AWAITING_CONFIRMATION: "강사 확인 대기",
};
export const noMeeting = {
  CANCELLED: "일정 취소",
  NO_SHOW: "상대 불참",
  OTHER: "기타",
};
export const followUp = { RESCHEDULE: "일정 다시 잡기", CLOSE: "매칭 종료" };
/** 당사자와 운영자가 서로 다른 기록 권한을 사용한다. */
function base(user: WebMember, id: string) {
  return (user.role === "OPERATOR" ? "/admin" : "") + "/interviews/" + uuid(id);
}
/** 처리 사유와 상대 신원은 결과에 포함하지 않는다. */
export function readResult(value: unknown) {
  const d = record(value);
  return {
    id: uuid(d.id),
    matchNo: integer(d.matchNo, 100000, 999999),
    status: choice(d.status, [
      "PENDING",
      "UNDECIDED",
      "HIRED",
      "NOT_HIRED",
      "UNDER_REVIEW",
      "AWAITING_CONFIRMATION",
    ] as const),
    message: str(d.message),
    due: nullable(d.confirmDueAt),
    confirmed: nullable(d.confirmedAt),
  };
}
/** 면접 진행 후 결과다. */
export type Result = ReturnType<typeof readResult>;
/** 목록과 상세에서 동일한 서버 상태를 적용한다. */
export function results(user: WebMember, signal: AbortSignal, cursor?: string) {
  return readPage(
    user,
    "/interviews/hiring-results",
    readResult,
    signal,
    cursor,
  );
}
/** 조회 및 변경 응답은 요청 대상과 일치해야 한다. */
async function result(
  user: WebMember,
  id: string,
  path: string,
  signal: AbortSignal,
  body?: object,
) {
  const row = readResult(
    await memberRequest(
      user,
      path,
      body
        ? { method: "POST", body, signal, expectedStatus: 200 }
        : { signal, expectedStatus: 200 },
    ),
  );
  if (row.id !== id) throw invalidResponse(200);
  return row;
}
/** 목록에서 명시적으로 최신 결과를 확인한다. */
export function currentResult(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  return result(user, id, base(user, id) + "/hiring-result", signal);
}
/** 확정한 후보와 회차를 확인할 수 있는 면접만 기록한다. */
export type Meeting = { id: string; slotId: string; scheduleVersion: number };
/** 미진행 사유와 후속 동작을 한 요청에 포함한다. */
export async function attend(
  user: WebMember,
  m: Meeting,
  signal: AbortSignal,
  missed?: { reason: string; next: string },
) {
  const body = {
    slotId: uuid(m.slotId),
    scheduleVersion: integer(m.scheduleVersion, 1),
    ...(!missed
      ? { status: "HELD" }
      : {
          status: "NOT_HELD",
          reason: choice(missed.reason, Object.keys(noMeeting)),
          next: choice(missed.next, Object.keys(followUp)),
        }),
  };
  const d = record(
    await memberRequest(user, base(user, m.id) + "/attendance", {
      signal,
      method: "POST",
      body,
      expectedStatus: 200,
    }),
  );
  if (d.status !== body.status || d.next !== (missed?.next ?? null))
    throw invalidResponse(200);
  return d.status;
}
/** 결과에는 원본 공고 ID가 없어 공고 종료는 본인 구인 상세에서 별도로 한다. */
export function report(
  user: WebMember,
  id: string,
  outcome: string,
  reason: string,
  signal: AbortSignal,
) {
  return result(user, id, base(user, id) + "/hiring-result", signal, {
    outcome: choice(outcome, Object.keys(reporting)),
    ...(outcome === "HIRED" && user.role === "OWNER"
      ? { closeJob: false }
      : {}),
    ...(reason.trim() ? { reason: reason.trim() } : {}),
  });
}
/** 강사의 확인·이의 중 하나만 전송한다. */
export function answer(
  user: WebMember,
  id: string,
  answer: "CONFIRM" | "DISPUTE",
  signal: AbortSignal,
) {
  return result(user, id, base(user, id) + "/hiring-response", signal, {
    answer,
  });
}
/** 운영자는 처리 전 이의 건만 받는다. */
export function disputes(
  user: WebMember,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(
    user,
    "/admin/hiring-disputes",
    (value) => {
      const d = record(value);
      return {
        id: uuid(d.id),
        matchNo: integer(d.matchNo, 100000, 999999),
        reportedAt: str(d.reportedAt),
        disputedAt: nullable(d.disputedAt),
      };
    },
    signal,
    cursor,
  );
}
/** 양측 확인과 근거가 필요한 최종 결정이다. */
export function resolve(
  user: WebMember,
  id: string,
  outcome: string,
  grounds: string,
  signal: AbortSignal,
) {
  return result(
    user,
    id,
    "/admin/hiring-disputes/" + uuid(id) + "/resolve",
    signal,
    {
      bothChecked: true,
      outcome: choice(outcome, Object.keys(decisions)),
      grounds: grounds.trim(),
    },
  );
}
