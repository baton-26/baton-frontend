import { memberRequest, type WebMember } from "./session";
import {
  choice,
  integer,
  nullable,
  readPage,
  record,
  str,
  uuid,
} from "./member-data";
import {
  readDetails,
  readOutcome,
  readRound,
  reviewStates,
} from "./academy-data";
import { invalidResponse } from "./problem";
const root = "/admin/academy-verifications";
/** 신청 전 초안은 운영자 검수 대기열에서 제외한다. */
export type QueueStatus = (typeof reviewStates)[number];
export const decisions = [
  "APPROVED",
  "SUPPLEMENT_REQUESTED",
  "REJECTED",
] as const;
export const checks = {
  checkBasicInfo: "학원명과 소재지 등 기본 정보를 확인했어요.",
  checkBusiness: "국세청에서 사업자등록 상태를 대조했어요.",
  checkAuthority: "대표자와 신청 권한을 확인했어요.",
};
/** 원장에게 전달할 사유와 운영자 전용 메모를 분리한다. */
export type Decision = {
  status: (typeof decisions)[number];
  reason: string;
  internalNote: string | null;
} & Record<keyof typeof checks, boolean>;

/** 알 수 없는 판정이나 체크 여부는 승인으로 해석하지 않는다. */
function readDecision(value: unknown): Decision {
  const data = record(value);
  const { checkBasicInfo, checkBusiness, checkAuthority } = data;
  if (
    typeof checkBasicInfo !== "boolean" ||
    typeof checkBusiness !== "boolean" ||
    typeof checkAuthority !== "boolean"
  )
    throw invalidResponse(200);
  return {
    status: choice(data.status, decisions),
    reason: str(data.reason),
    internalNote: nullable(data.internalNote),
    checkBasicInfo,
    checkBusiness,
    checkAuthority,
  };
}

/** 세 가지 확인은 승인일 때만 모두 필요하고 처리 사유는 항상 필요하다. */
export function decisionError(input: Decision) {
  if (!input.reason.trim() || input.reason.length > 1000)
    return "원장에게 전달할 사유를 1~1,000자로 입력해 주세요.";
  if ((input.internalNote?.length ?? 0) > 2000)
    return "내부 메모는 2,000자까지 입력할 수 있어요.";
  if (
    input.status === "APPROVED" &&
    !(input.checkBasicInfo && input.checkBusiness && input.checkAuthority)
  )
    return "승인하려면 세 항목을 모두 확인해 주세요.";
}

/** 최초 진입과 상태 변경 시 식별 정보가 없는 회차 목록만 받는다. */
export function getQueue(
  user: WebMember,
  signal: AbortSignal,
  status: QueueStatus = "PENDING",
  cursor?: string,
) {
  return readPage(user, root + "?status=" + status, readRound, signal, cursor);
}

/** 감사 기록이 남는 열람은 운영자가 직접 선택한 회차에만 실행한다. */
export async function openReview(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const data = record(
    await memberRequest(user, root + "/" + uuid(id), {
      signal,
      expectedStatus: 200,
    }),
  );
  const review = record(data.review);
  const round = readRound(review);
  const decision =
    review.decision === null ? null : readDecision(review.decision);
  if (
    round.id !== id ||
    (round.status === "PENDING"
      ? decision !== null
      : decision?.status !== round.status)
  )
    throw invalidResponse(200);
  return {
    ...round,
    decision,
    snapshot: readDetails(review.snapshot),
    rowVersion: integer(review.rowVersion),
    academyVersion: integer(data.academyVersion),
  };
}
/** 직접 열람한 신청서의 사본과 결정에 필요한 버전이다. */
export type Review = Awaited<ReturnType<typeof openReview>>;

/** 과거 이력도 별도 열람으로 감사 기록이 남는다. */
export function getHistory(
  user: WebMember,
  id: string,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(
    user,
    root + "/" + uuid(id) + "/history",
    readOutcome,
    signal,
    cursor,
  );
}

/** 읽은 회차와 학원 버전이 둘 다 일치할 때만 서버가 결정을 허용한다. */
export function decideReview(
  user: WebMember,
  review: Review,
  input: Decision,
  signal: AbortSignal,
) {
  const error = decisionError(input);
  if (review.status !== "PENDING" || error)
    throw new TypeError(error ?? "처리된 신청이에요.");
  const decision = {
    ...input,
    reason: input.reason.trim(),
    internalNote: input.internalNote?.trim() || null,
  };
  return memberRequest(user, root + "/" + uuid(review.id) + "/decide", {
    method: "POST",
    body: {
      rowVersion: review.rowVersion,
      academyVersion: review.academyVersion,
      decision,
    },
    signal,
    expectedStatus: 204,
  });
}
