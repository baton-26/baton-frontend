import { Suspense } from "react";
import Loading from "@/app/loading";
import { BatonHome } from "@/components/baton-home";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { WebSession } from "@/components/web-session";
import { currentMember } from "@/app/notifications/_lib/member-state";
import { HomeStructuredData } from "@/app/_lib/home-structured-data";
import { homeActivity } from "@/app/_lib/home-activity";
import { homeJobs } from "@/app/_lib/api/home";
import { visibleJobs } from "@/app/jobs/_lib/board-server";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";

/** 실제 회원은 브라우저에서 세션을 확인하고, 개발 전용 홈에서만 예시 활동 정보를 읽는다. */
async function Screen() {
  if (await hasWebSessionCookie()) {
    return <WebSession publicContent={<BatonHome />} />;
  }
  const member = await currentMember();
  // 시연 계정에서만 게시판과 같은 개발용 공고를 가져온다.
  const preview = member && (await visibleJobs(member.role));
  return (
    <div className="rec-private">
      <BoardSessionRefresh area="matches" validUntil={member?.validUntil} />
      <BatonHome
        initialMemberRole={member?.role}
        previewJobs={
          preview?.status === "preview" ? homeJobs(preview.jobs) : undefined
        }
        activity={member ? await homeActivity(member) : undefined}
      />
    </div>
  );
}

/** 개발용 미리보기 경로는 검색에서 제외하고 기존 세션 검사를 유지한다. */
export default function Page() {
  return (
    <>
      <HomeStructuredData />
      <Suspense fallback={<Loading />}>
        <Screen />
      </Suspense>
    </>
  );
}
