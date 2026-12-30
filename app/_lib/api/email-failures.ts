import {
  appendPage,
  integer,
  readPage,
  record,
  str,
  uuid,
  type Page,
} from "./member-data";
import { memberRequest, type WebMember } from "./session";
import { ApiError, invalidResponse } from "./problem";

const path = "/admin/email-deliveries";
const topics: Record<string, string> = {
  NEW_MATCH: "새 추천",
  RECONFIRM_REQUEST: "추천 조건 재확인",
  RESPONSE_DUE_SOON: "응답 기한 안내",
  SLOT_SELECT_REQUEST: "면접 시간 선택 요청",
  SLOT_REPROPOSE_REQUEST: "면접 시간 재제시 요청",
  SLOT_SELECTED: "면접 시간 선택",
  OTHER_SLOTS_REQUESTED: "다른 면접 일정 요청",
  INTERVIEW_CONFIRMED: "면접 확정",
  INTERVIEW_RESCHEDULED: "면접 일정 재조율",
  INTERVIEW_PLACE_CHANGED: "면접 장소 변경",
  CONDITION_CHANGE_NOTICE: "조건 변경",
  INTERVIEW_CANCELLED: "면접 취소",
  INTERVIEW_CONDITION_CANCELLED: "조건 변경에 따른 면접 취소",
  HIRING_CONFIRM_REQUEST: "채용 기록 확인 요청",
  VERIFICATION_RESULT: "학원 인증 결과",
};

/** 알 수 없는 실패나 메일 발송 대상이 아닌 종류에는 재발송을 허용하지 않는다. */
function reason(code: string, retryable: boolean) {
  if (code === "ACCEPTANCE_UNKNOWN")
    return "접수 여부 불명 · 중복 발송을 막기 위해 다시 보내지 않아요.";
  if (code === "SMTP_REJECTED")
    return "영구 거부 · 발송 설정과 거부 원인을 확인하세요.";
  if (retryable) return "자동 재시도 한도 소진";
  return "추가 확인 필요 · 재발송할 수 없는 기록이에요.";
}

/** 이름, 이메일 주소, 발송 본문과 내부 오류 원문은 화면 상태에 보관하지 않는다. */
function parseFailure(value: unknown) {
  const row = record(value);
  const kind = str(row.kind);
  const known = Object.hasOwn(topics, kind);
  const error = str(row.errorCode);
  const attemptCount = integer(row.attemptCount);
  const failedAt = str(row.failedAt);
  const retryable = known && error === "RETRY_EXHAUSTED" && attemptCount > 0;
  if (!Number.isFinite(Date.parse(failedAt))) throw invalidResponse(200);
  return {
    id: uuid(row.id),
    attemptCount,
    failedAt,
    title: known ? topics[kind] : "기타 알림",
    description: reason(error, retryable),
    retryable,
  };
}

/** 재예약 시 조회한 시도 횟수를 그대로 전달하기 위한 실패 항목이다. */
export type Failure = ReturnType<typeof parseFailure>;

/** 메뉴 및 페이지 권한과 별도로 운영자 요청만 전송한다. */
function requireOperator(user: WebMember) {
  if (user.role !== "OPERATOR")
    throw new ApiError(403, "FORBIDDEN", "운영자 계정으로 확인해 주세요.");
}

/** 통합 업무에서 한 건을 찾을 때는 이전 페이지를 보관하지 않는다. */
export async function failurePage(
  user: WebMember,
  signal: AbortSignal,
  cursor?: string,
) {
  requireOperator(user);
  return readPage(user, path + "/failures", parseFailure, signal, cursor);
}

/** 발송 기록 순서를 보존하면서 이미 처리해 목록에서 사라진 마지막 행의 커서도 사용한다. */
export async function listFailures(
  user: WebMember,
  signal: AbortSignal,
  previous?: Page<Failure>,
) {
  const page = await failurePage(
    user,
    signal,
    previous?.nextCursor ?? undefined,
  );
  return previous ? appendPage(previous, page) : page;
}

/** 202는 수동 예약 접수만 의미한다. 발송 가능 시점과 수신 자격은 서버에서 다시 판단한다. */
export async function scheduleRetry(
  user: WebMember,
  item: Failure,
  signal: AbortSignal,
) {
  requireOperator(user);
  if (!item.retryable)
    throw new ApiError(
      null,
      "RETRY_NOT_ALLOWED",
      "재발송을 예약할 수 없는 기록이에요.",
    );
  await memberRequest(user, path + "/" + uuid(item.id) + "/retry", {
    method: "POST",
    body: { attemptCount: integer(item.attemptCount, 1) },
    signal,
    expectedStatus: 202,
  });
}
