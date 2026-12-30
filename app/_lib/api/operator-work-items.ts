import {
  array,
  choice,
  integer,
  nullable,
  record,
  str,
  uuid,
  type Page,
} from "./member-data";
import { memberRequest, type WebMember } from "./session";
import { ApiError, invalidResponse } from "./problem";
import { flag } from "./jobs";
import { moment } from "./interviews";

export const workTypes = {
  VERIFICATION: "학원 검수",
  RECOMMENDATION_WAITING: "추천 대기",
  SCHEDULE_DELAYED: "일정 지연",
  HIRING_DISPUTE: "채용 이의",
  REPORT: "미처리 신고",
  EMAIL_FAILURE: "이메일 발송 실패",
};
/** 서버가 지정한 업무 유형별로 허용할 상세 화면을 고정한다. */
export type WorkType = keyof typeof workTypes;
const types = Object.keys(workTypes) as WorkType[];
const destinations = {
  VERIFICATION: "VERIFICATION_DETAIL",
  RECOMMENDATION_WAITING: "JOB_DETAIL",
  SCHEDULE_DELAYED: "MATCH_DETAIL",
  HIRING_DISPUTE: "HIRING_DISPUTES",
  REPORT: "REPORT_DETAIL",
  EMAIL_FAILURE: "FAILED_EMAILS",
} as const satisfies Record<WorkType, string>;
const failureReasons = {
  RETRY_EXHAUSTED: "자동 재시도 한도 소진",
  SMTP_REJECTED: "발송 거부",
  ACCEPTANCE_UNKNOWN: "접수 여부 불명",
  UNCLASSIFIED: "원인 확인 필요",
};

/** 검수와 이메일은 회원 식별 정보 없이 구분한다. 공고와 매칭에는 표시용 접두어만 붙인다. */
function identifier(type: WorkType, number: string | null) {
  if (type === "VERIFICATION" || type === "EMAIL_FAILURE") return null;
  if (!number) throw invalidResponse(200);
  if (type === "REPORT") return number;
  if (!/^\d+$/.test(number)) throw invalidResponse(200);
  return (type === "RECOMMENDATION_WAITING" ? "BT-" : "매칭 ") + number;
}

/** 알 수 없는 이동 경로는 거부하고 오류 원문과 개인정보는 보관하지 않는다. */
function workItem(value: unknown) {
  const row = record(value),
    type = choice(row.type, types);
  if (row.destination !== destinations[type]) throw invalidResponse(200);
  const id = uuid(row.id),
    code = nullable(row.errorCode);
  return {
    id,
    type,
    key: type + "-" + id,
    destination: destinations[type],
    number: identifier(type, nullable(row.number)),
    waitingSince: moment(str(row.waitingSince)),
    urgentAt: moment(str(row.urgentAt)),
    minutes: integer(row.elapsedMinutes),
    urgent: flag(row.urgent),
    reason:
      type === "EMAIL_FAILURE"
        ? failureReasons[
            code && Object.hasOwn(failureReasons, code)
              ? (code as keyof typeof failureReasons)
              : "UNCLASSIFIED"
          ]
        : null,
  };
}
/** 업무를 선택하기 전까지는 열람 기록이 생기지 않는 요약 정보만 사용한다. */
export type WorkItem = ReturnType<typeof workItem>;

/** 커서 앞뒤를 포함한 전체 건수를 서버에서 받은 그대로 표시한다. */
function counts(value: unknown) {
  const row = record(value),
    total = integer(row.totalCount);
  return { total, urgent: integer(row.urgentCount, 0, total) };
}

/** 화면에서 선택한 조건만 전송한다. 상세와 원문을 미리 읽지 않는다. */
export async function workItems(
  user: WebMember,
  query: URLSearchParams,
  signal: AbortSignal,
  cursor?: string,
) {
  if (user.role !== "OPERATOR")
    throw new ApiError(403, "FORBIDDEN", "운영자 계정으로 확인해 주세요.");
  const params = new URLSearchParams(),
    type = query.get("type"),
    urgent = query.get("urgent"),
    q = query.get("q")?.trim();
  if (type) params.set("type", choice(type, types));
  if (urgent) params.set("urgent", choice(urgent, ["true", "false"]));
  if (q && q.length > 64)
    throw new ApiError(
      400,
      "REQUEST_INVALID",
      "검색어는 64자까지 입력해 주세요.",
    );
  if (q) params.set("q", q.replace(/^(?:BT-|매칭\s+)(?=\d+$)/i, ""));
  if (cursor) params.set("cursor", cursor);
  const page = record(
    await memberRequest(
      user,
      "/admin/work-items" + (params.size ? "?" + params.toString() : ""),
      { signal, expectedStatus: 200 },
    ),
  );
  const totals = record(page.countsByType),
    nextCursor = nullable(page.nextCursor);
  if (nextCursor === "" || nextCursor === cursor) throw invalidResponse(200);
  return {
    ...counts(page),
    byType: types.map((type) => ({ type, ...counts(totals[type]) })),
    items: array(page.items, workItem),
    nextCursor,
  };
}
/** 같은 매칭 ID라도 이의와 일정 지연은 서로 다른 업무다. */
export function mergeWork(previous: WorkItem[], next: WorkItem[]) {
  return [
    ...new Map([...previous, ...next].map((row) => [row.key, row])).values(),
  ];
}

/** 단건 API가 없는 이의·발송 실패는 클릭한 ID만 찾아서 반환한다. 사라진 건을 다른 행으로 대체하지 않는다. */
export async function selectedRow<T extends { id: string }>(
  id: string,
  read: (cursor?: string) => Promise<Page<T>>,
) {
  const seen = new Set<string>();
  let cursor: string | undefined;
  while (true) {
    const page = await read(cursor);
    const found = page.items.find((row) => row.id === id);
    if (found) return found;
    if (!page.nextCursor)
      throw new ApiError(
        404,
        "NOT_FOUND",
        "이미 처리됐거나 찾을 수 없는 업무예요. 목록을 새로고침해 주세요.",
      );
    if (seen.has(page.nextCursor)) throw invalidResponse(200);
    cursor = page.nextCursor;
    seen.add(cursor);
  }
}
