import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HomeStructuredData } from "@/app/_lib/home-structured-data";
import { isPrivateView, publicMetadata } from "@/app/_lib/seo";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { WebSession } from "@/components/web-session";
import { BatonHome } from "@/components/baton-home";
import { GuidePrototype } from "@/components/guide-prototype";

/** 공개할 세 본문은 요청 시 쿠키나 쿼리를 기다리지 않도록 미리 준비한다. */
export function generateStaticParams() {
  return ["home", "owner", "instructor"].flatMap((view) => [
    { session: "guest", view },
    { session: "check", view },
  ]);
}

/** 검색 허용 여부와 소유 확인값은 빌드 시점이 아닌 매 요청에서 확인한다. */
export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/public-view/[session]/[view]">): Promise<Metadata> {
  const { session, view } = await params;
  const query = await searchParams;
  if (session !== "guest" || (await isPrivateView(query))) return {};
  if (view === "owner" || view === "instructor")
    return query.role === view ? publicMetadata(view) : {};
  if (view !== "home" || "role" in query) return {};

  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  const naver = process.env.NAVER_SITE_VERIFICATION?.trim();
  return {
    ...publicMetadata("home"),
    verification: {
      google: google || undefined,
      other: naver ? { "naver-site-verification": naver } : undefined,
    },
  };
}

/** 런타임 메타데이터가 필요하다는 신호만 분리해 공개 본문을 로딩 경계 밖에 둔다. */
async function RequestMetadata() {
  await connection();
  return null;
}

/** 브라우저와 검색 로봇에 동일한 공개 본문을 보내고 실시간 공고는 기존 요청을 사용한다. */
export default async function PublicPage({
  params,
}: PageProps<"/public-view/[session]/[view]">) {
  const { session, view } = await params;
  if (session !== "guest" && session !== "check") notFound();
  if (view !== "home" && view !== "owner" && view !== "instructor") notFound();
  const content =
    view === "home" ? <BatonHome /> : <GuidePrototype initialRole={view} />;
  return (
    <>
      <Suspense fallback={null}>
        <RequestMetadata />
      </Suspense>
      {view === "home" && <HomeStructuredData />}
      {session === "check" ? (
        <WebSession publicContent={content} />
      ) : view === "home" ? (
        <div className="rec-private">
          <BoardSessionRefresh area="matches" />
          {content}
        </div>
      ) : (
        content
      )}
    </>
  );
}
