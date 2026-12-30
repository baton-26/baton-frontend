import {
  appendPage,
  choice,
  integer,
  nullable,
  readPage,
  record,
  str,
  uuid,
  type Page,
} from "./member-data";
import { invalidResponse } from "./problem";
import { memberRequest, type WebMember } from "./session";

const root = "/notifications";
export const filters = {
  all: "전체",
  unread: "안 읽음",
  recommendation: "추천",
  interview: "면접",
  account: "계정",
};
/** 주소와 서버 필터에 공통으로 쓰는 탭이다. */
export type Tab = keyof typeof filters;
/** 잘못된 탭이나 중복된 쿼리는 전체 목록을 연다. */
export function tabOf(value: unknown): Tab {
  return typeof value === "string" && Object.hasOwn(filters, value)
    ? (value as Tab)
    : "all";
}

/** 목록에는 익명 제목과 요약만 받으며 읽기 이전에 목적지를 만들지 않는다. */
function parseItem(value: unknown) {
  const item = record(value);
  const createdAt = str(item.createdAt);
  if (!Number.isFinite(Date.parse(createdAt))) throw invalidResponse(200);
  return {
    id: uuid(item.id),
    category: choice(item.category, [
      "RECOMMENDATION",
      "INTERVIEW",
      "ACCOUNT",
    ] as const),
    title: str(item.title),
    summary: str(item.summary),
    createdAt,
    read: nullable(item.readAt) !== null,
  };
}
/** 회원 알림 한 페이지다. */
export type InboxPage = Page<ReturnType<typeof parseItem>>;
/** 회원 변경 도중 겹친 항목도 한 번만 보인다. */
export async function inbox(
  user: WebMember,
  signal: AbortSignal,
  filter: Tab,
  page?: InboxPage,
) {
  const next = await readPage(
    user,
    root + "?filter=" + tabOf(filter).toUpperCase(),
    parseItem,
    signal,
    page?.nextCursor ?? undefined,
  );
  return page ? appendPage(page, next) : next;
}
/** 전체 미읽음은 필터나 첫 페이지 건수와 무관하다. */
export async function unreadCount(user: WebMember, signal: AbortSignal) {
  return integer(
    record(
      await memberRequest(user, root + "/unread-count", {
        signal,
        expectedStatus: 200,
      }),
    ).unreadCount,
  );
}

/** 서버가 허용한 화면 코드와 해당 회원 역할, 유효한 업무 번호만 내부 경로로 변환한다. */
export function destination(user: WebMember, value: unknown) {
  if (!value || user.role === "OPERATOR") return null;
  const d = record(value);
  const owner = user.role === "OWNER";
  switch (d.screen) {
    case "ACCOUNT":
      return "/account";
    case "PROFILE":
      return owner ? null : "/instructor/profile";
    case "ACCOUNT_PROTECTION":
      return "/account/protection";
    case "RECOMMENDATIONS":
      return "/proposals";
    case "INTERVIEWS":
      return "/interviews";
  }
  if (!d.resourceId) return null;
  switch (d.screen) {
    case "RECOMMENDATION":
      return "/matches/" + uuid(d.resourceId);
    case "DISCLOSURE":
    case "INTERVIEW":
      return "/interviews?match=" + uuid(d.resourceId);
    case "HIRING_RESULT":
      return "/interviews?result=" + uuid(d.resourceId);
    case "JOB_NOTICES":
      return owner
        ? "/notifications/notices?jobRequestId=" + uuid(d.resourceId)
        : null;
    case "MATCH_NOTICES":
      return "/notifications/notices?caseId=" + uuid(d.resourceId);
    case "JOB_MANAGEMENT":
      return owner ? "/owner/jobs/" + uuid(d.resourceId) : null;
    case "ACADEMY_VERIFICATIONS":
      return owner ? "/owner/academy?verification=" + uuid(d.resourceId) : null;
    default:
      return null;
  }
}

/** 사용자가 누른 알림과 응답이 일치할 때만 해당 화면으로 이동한다. */
export async function readNotice(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const result = record(
    await memberRequest(user, root + "/" + uuid(id) + "/read", {
      method: "POST",
      signal,
      expectedStatus: 200,
    }),
  );
  if (result.id !== id || !Number.isFinite(Date.parse(str(result.readAt))))
    throw invalidResponse(200);
  return destination(user, result.destination);
}

/** 선택한 탭에 관계없이 전체 미읽음에 적용한다. */
export function readAll(user: WebMember, signal: AbortSignal) {
  return memberRequest(user, root + "/read-all", {
    method: "POST",
    signal,
    expectedStatus: 204,
  });
}
