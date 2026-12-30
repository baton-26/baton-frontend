import { isMemberId, isOwnerJobId } from "@/components/job-identifiers";
import { boardReturnPath } from "@/app/jobs/_lib/board-types";
import type { PreviewRole } from "@/app/jobs/_lib/demo-accounts";
import type { WebMember } from "./api/session";

/** Spring이 현재 회원에게 확인한 역할이다. */
export type Role = WebMember["role"];
export const previewRoles: Record<PreviewRole, Role> = {
  owner: "OWNER",
  instructor: "INSTRUCTOR",
  operator: "OPERATOR",
};
export const roleHome = {
  OWNER: "/owner",
  INSTRUCTOR: "/instructor",
  OPERATOR: "/admin",
} as const;

/** 페이지와 메뉴가 같은 접근 규칙을 사용한다. 매칭 상세는 별도 당사자 확인이 필요하다. */
export const privatePages = {
  "/owner": ["원장 홈", "OWNER"],
  "/owner/academy": ["학원 정보", "OWNER"],
  "/owner/jobs/new": ["구인 조건 작성", "OWNER"],
  "/owner/jobs/[jobId]": ["구인 상세", "OWNER"],
  "/owner/jobs/[jobId]/candidates": ["추천된 강사", "OWNER"],
  "/instructor": ["강사 홈", "INSTRUCTOR"],
  "/instructor/profile": ["내 프로필", "INSTRUCTOR"],
  "/admin": ["운영자 홈", "OPERATOR"],
  "/admin/verifications": ["학원 인증 검수", "OPERATOR"],
  "/admin/jobs": ["모집 공고", "OPERATOR"],
  "/admin/verifications/verification-101": ["학원 인증 검수", "OPERATOR"],
  "/admin/reports": ["신고 관리", "OPERATOR"],
  "/admin/email-deliveries": ["이메일 발송 실패", "OPERATOR"],
  "/account/protection": ["회원 보호", "members"],
  "/admin/matches/search": ["매칭 관리", "OPERATOR"],
  "/admin/matches": ["채용 이의 확인", "OPERATOR"],
  "/admin/matches/match-101": ["구인·매칭 조율", "OPERATOR"],
  "/admin/matches/482131/result": ["면접 결과 대리 기록", "OPERATOR"],
  "/admin/reports/report-101": ["공고 신고 관리", "OPERATOR"],
  "/admin/reports/report-102": ["프로필 신고 관리", "OPERATOR"],
  "/account": ["내 계정", "all"],
  "/interviews": ["내 면접", "members"],
  "/proposals": ["추천함", "members"],
  "/matches/[matchId]": ["추천 상세", "members"],
  "/notifications/notices": ["운영 안내", "members"],
  "/notifications": ["알림함", "members"],
} as const;
/** 개별 접근 검사를 거치는 화면의 라우트다. */
export type PrivatePath = keyof typeof privatePages;

/** 같은 추천함의 이름도 화면과 메뉴에서 실제 회원 역할에 맞춘다. */
export function pageLabel(role: Role, path: PrivatePath) {
  if (path === "/proposals")
    return role === "OWNER" ? "추천된 강사" : "추천 공고";
  return privatePages[path][0];
}

/** 역할은 로그인 API에서 확인한 값 또는 서버에서 검증한 개발용 세션에서만 받는다. */
export function canVisit(role: Role, path: PrivatePath) {
  if (!Object.hasOwn(roleHome, role) || !Object.hasOwn(privatePages, path))
    return false;
  const [, required] = privatePages[path];
  if (required === "members") return role === "OWNER" || role === "INSTRUCTOR";
  return required === "all" || required === role;
}

/** 등록된 내부 주소만 허용한다. 상세의 당사자 여부는 복귀 후에도 API가 판정한다. */
function privatePath(value: string): PrivatePath | undefined {
  if (/^\/account\?state=(alerts|security|safety)$/.test(value))
    return "/account";
  if (
    /^\/notifications\?tab=(unread|recommendation|interview|account)$/.test(
      value,
    )
  )
    return "/notifications";
  if (/^\/proposals\?(role=(owner|instructor)|tab=past)$/.test(value))
    return "/proposals";
  if (value === "/interviews?tab=results") return "/interviews";
  // 실제 회원용 UUID 한 개만 받는다. 예시 번호와 임의의 추가 경로·쿼리는 복원하지 않는다.
  const notices =
    /^\/notifications\/notices\?(?:jobRequestId|caseId)=(.+)$/.exec(value);
  if (notices && isMemberId(notices[1])) return "/notifications/notices";
  const result = /^\/interviews\?result=(.+)$/.exec(value);
  if (result && isMemberId(result[1])) return "/interviews";
  const verification = /^\/owner\/academy\?verification=(.+)$/.exec(value);
  if (verification && isMemberId(verification[1])) return "/owner/academy";
  const interview = /^\/interviews\?match=(.+)$/.exec(value);
  if (interview && isMemberId(interview[1])) return "/interviews";
  const match = /^\/matches\/(.+)$/.exec(value);
  if (match && isMemberId(match[1])) return "/matches/[matchId]";
  const job = /^\/owner\/jobs\/([^/]+)(\/candidates)?$/.exec(value);
  if (job && isOwnerJobId(job[1]))
    return job[2] ? "/owner/jobs/[jobId]/candidates" : "/owner/jobs/[jobId]";
  if (!value.includes("[") && Object.hasOwn(privatePages, value))
    return value as PrivatePath;
}

/** 로그인 전에는 복귀 주소를 검증하고 로그인 후에는 확인된 역할로 한 번 더 제한한다. */
export function returnPath(value: unknown, role?: Role) {
  if (
    typeof value !== "string" ||
    value.length > 2000 ||
    /[\r\n\\#]/.test(value)
  )
    return undefined;
  const path = privatePath(value);
  if (!path) return boardReturnPath(value);
  if (role && !canVisit(role, path)) return roleHome[role];
  // 예전 추천함 링크의 역할은 현재 회원에게 적용하지 않는다.
  return value.startsWith("/proposals?role=") ? "/proposals" : value;
}
