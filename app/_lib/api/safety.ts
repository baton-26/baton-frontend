import {
  integer,
  nullable,
  readPage,
  record,
  str,
  uuid,
  choice,
} from "./member-data";
import { memberRequest, type WebMember } from "./session";
import { invalidResponse, ApiError } from "./problem";
export const statuses = {
  NEW: "접수",
  REVIEWING: "검토 중",
  RESOLVED: "처리 완료",
};
export const categories = {
  JOB_CONTENT: "공고 내용",
  PROFILE_CONTENT: "프로필 내용",
  OTHER: "상대방의 행동",
};
export const generalTypes = {
  NO_SHOW: "면접 불참",
  HARASSMENT: "욕설·괴롭힘·성희롱",
  PRIVACY_MISUSE: "개인정보 오용",
  SPAM_FRAUD: "광고·스팸·부정 이용",
  OTHER: "기타",
};
export const reportTypes = {
  FALSE_JOB: "허위 구인",
  FALSE_PROFILE: "허위 프로필",
  ...generalTypes,
};
/** 내 차단 내역에는 시각과 해제에 필요한 번호만 있다. */
function blockRecord(value: unknown) {
  const d = record(value);
  return { id: uuid(d.blockId), startedAt: str(d.startedAt) };
}
/** 본인이 건 차단만 조회한다. */
export function blocks(user: WebMember, signal: AbortSignal, cursor?: string) {
  return readPage(user, "/blocks", blockRecord, signal, cursor);
}
/** 차단 전 영향 건수를 매번 새로 읽는다. */
export async function blockImpact(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const d = record(
    await memberRequest(user, "/blocks/preview?caseId=" + uuid(id), {
      signal,
      expectedStatus: 200,
    }),
  );
  return {
    recommendations: integer(d.recommendations),
    interviews: integer(d.interviews),
  };
}
/** 상대 회원 번호는 서버가 매칭에서 찾는다. */
export async function block(user: WebMember, id: string, signal: AbortSignal) {
  return blockRecord(
    await memberRequest(user, "/blocks", {
      signal,
      method: "POST",
      body: { caseId: uuid(id) },
      expectedStatus: 200,
    }),
  );
}
/** 해제는 매칭 번호가 아닌 내 차단 목록의 식별자를 사용한다. */
export function unblock(user: WebMember, id: string, signal: AbortSignal) {
  return memberRequest(user, "/blocks/" + uuid(id), {
    signal,
    method: "DELETE",
    expectedStatus: 204,
  });
}
/** 접수 양식과 재시도 키다. */
export type Submission = {
  requestId: string;
  caseId: string;
  roundId: string;
  category: string;
  reportType: string;
  reason: string;
};
/** 번호는 단일 경로 조각이어야 한다. */
function receipt(input: unknown) {
  const number = str(input);
  if (!/^RPT-[A-Z0-9-]+$/.test(number))
    throw new ApiError(
      400,
      "REQUEST_INVALID",
      "RPT-로 시작하는 접수 번호를 확인해 주세요.",
    );
  return number;
}
/** 서버의 신고 사유 길이 제한을 입력과 제출 단계에서 공유한다. */
export const reportReasonLimit = 2000;

/** 기한이 끝났다는 서버 응답만 구분한다. 권한 오류나 다른 충돌로 종료 시각을 추측하지 않는다. */
export function reportPeriodEnded(error: ApiError | null) {
  return error?.status === 409 && error.code === "REPORT_PERIOD_ENDED";
}

/** 신고 원문과 대상 사본을 클라이언트에서 합치지 않는다. */
export async function submitReport(
  user: WebMember,
  input: Submission,
  signal: AbortSignal,
) {
  const { requestId, caseId, roundId, category, reportType, reason } = input;
  if (!reason.trim() || reason.length > reportReasonLimit)
    throw new ApiError(
      400,
      "REQUEST_INVALID",
      "신고 사유를 1~2,000자로 입력해 주세요.",
    );
  const body = {
    requestId: uuid(requestId),
    caseId: uuid(caseId),
    roundId: uuid(roundId),
    category,
    reportType,
    reason: reason.trim(),
  };
  const d = record(
    await memberRequest(user, "/reports", {
      method: "POST",
      body,
      signal,
      expectedStatus: 200,
    }),
  );
  return receipt(d.reportNo);
}
/** 신고자는 전달용 답변만 확인한다. */
export async function reply(
  user: WebMember,
  number: string,
  signal: AbortSignal,
) {
  const reportNo = receipt(number.trim().toUpperCase());
  const d = record(
    await memberRequest(user, "/reports/" + reportNo, {
      signal,
      expectedStatus: 200,
    }),
  );
  if (d.reportNo !== reportNo) throw invalidResponse(200);
  const status = choice(d.status, ["NEW", "REVIEWING", "RESOLVED"] as const);
  const message = nullable(d.reporterReply);
  return {
    reportNo,
    status,
    // 종결 후 서버가 원문을 대체한 표시값을 운영자의 답변으로 보여 주지 않는다.
    reporterReply: status === "RESOLVED" && message !== "파기됨" ? message : null,
  };
}
/** 회원이 확인한 최종 제출에서만 비밀번호를 전송한다. */
export function withdraw(
  user: WebMember,
  password: string,
  signal: AbortSignal,
) {
  return memberRequest(user, "/accounts/me/withdraw", {
    method: "POST",
    body: { password, confirmed: true },
    signal,
    expectedStatus: 204,
  });
}
