import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import Loading from "@/app/loading";
import { currentPreview } from "@/app/jobs/_lib/preview-store";
import { AccessDenied, RoleArea } from "@/components/role-area";
import { WebSession } from "@/components/web-session";
import { canVisit, previewRoles, returnPath, type PrivatePath } from "./access";
import { hasWebSessionCookie } from "./session-cookie";

/** 경로, 복귀에 필요한 주소 정보와 미리보기 전용 서버 콘텐츠다. */
type PageAccess = {
  path: PrivatePath;
  /** 역할 검사를 통과한 실제 회원용 클라이언트 화면만 전달한다. */
  member?: ReactNode;
  children: ReactNode;
  params?: Promise<{ jobId: string } | { matchId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** 화면에 필요한 탭 또는 식별자만 복원하고 나머지 요청 정보는 전달하지 않는다. */
async function destination({ path, params, searchParams }: PageAccess) {
  if (params) {
    const route = await params;
    if ("matchId" in route)
      return returnPath("/matches/" + route.matchId) ?? "/proposals";
    return returnPath(path.replace("[jobId]", route.jobId)) ?? "/owner";
  }
  const query = await searchParams;
  if (path === "/interviews") {
    // 면접 화면과 같은 순서로 결과 탭을 먼저 확인한다.
    if (query?.tab === "results") return "/interviews?tab=results";
    if (typeof query?.result === "string")
      return returnPath("/interviews?result=" + query.result) ?? path;
    return typeof query?.match === "string"
      ? (returnPath("/interviews?match=" + query.match) ?? path)
      : path;
  }
  if (path === "/owner/academy" && typeof query?.verification === "string")
    return (
      returnPath("/owner/academy?verification=" + query.verification) ?? path
    );
  if (path === "/notifications/notices" && query) {
    const keys = Object.keys(query);
    const value = query[keys[0]];
    if (keys.length === 1 && typeof value === "string")
      return returnPath(path + "?" + keys[0] + "=" + value) ?? "/notifications";
    return "/notifications";
  }
  const key = path === "/account" ? "state" : "tab";
  const value = query?.[key];
  return typeof value === "string"
    ? (returnPath(path + "?" + key + "=" + value) ?? path)
    : path;
}

/** 레이아웃과 별개로 매 페이지에서 검사한다. 예시 컴포넌트는 허용된 서버 요청에서만 렌더링한다. */
async function CheckAccess(props: PageAccess) {
  const { path, children } = props;
  if (await hasWebSessionCookie()) {
    // 실제 쿠키는 조회 힌트다. /auth/me가 성공할 때까지 보호할 데이터는 내려보내지 않는다.
    return (
      <WebSession returnTo={await destination(props)}>
        <RoleArea path={path}>{props.member}</RoleArea>
      </WebSession>
    );
  }
  const preview = await currentPreview();
  if (preview.role === "guest")
    redirect("/auth?returnTo=" + encodeURIComponent(await destination(props)));
  const role = previewRoles[preview.role];
  if (
    !canVisit(role, path) ||
    (preview.role === "operator" && path === "/account")
  )
    return <AccessDenied role={role} />;
  return children;
}

/** 요청의 쿠키를 읽는 동안 역할이나 회원 정보가 없는 공통 화면을 보낸다. */
export function PrivatePage(props: PageAccess) {
  return (
    <Suspense fallback={<Loading />}>
      <CheckAccess {...props} />
    </Suspense>
  );
}
