import { LiveBoard } from "@/components/live-job-board";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { ClipboardCheck } from "lucide-react";
import { ServiceNotice } from "@/components/service-notice";
import { Suspense } from "react";
import { PublicSession } from "@/app/_lib/public-session";
import Loading from "@/app/loading";
import { PublicJobBoard } from "@/components/public-job-board";
import { PreviewBoardHeader } from "@/components/public-job-detail";
import { SERVICE_REGIONS } from "@/components/work-regions";
import { currentBoardSession, visibleJobs } from "./_lib/board-server";

/** 익명 응답에는 동 목록도 포함하지 않고 강사 세션에만 동네 필터를 제공한다. */
async function Listings({ searchParams }: PageProps<"/jobs">) {
  const { role, validUntil } = await currentBoardSession();
  const board = await visibleJobs(role, (await searchParams).mode);
  if (board.status === "live")
    return (
      <LiveBoard
        restore={await hasWebSessionCookie()}
        canPreview={board.canPreview}
      />
    );

  // 검색 전 전체가 비어 있을 때만 필터 없는 안내를 표시한다.
  if (board.jobs.length === 0)
    return (
      <ServiceNotice
        section="공고 둘러보기"
        title="아직 등록된 공고가 없어요"
        icon={<ClipboardCheck size={32} />}
        destination="/"
        action="메인으로"
      >
        학원이 게시판에 공개한 공고가 생기면 이곳에서 확인할 수 있어요.
      </ServiceNotice>
    );

  const cities = SERVICE_REGIONS[0].municipalities.map(
    ({ name, localities }) =>
      role === "instructor" ? { name, localities } : { name },
  );
  return (
    <PublicSession>
      <PreviewBoardHeader role={role} path="/jobs" validUntil={validUntil} />
      <PublicJobBoard role={role} cities={cities} jobs={board.jobs} />
    </PublicSession>
  );
}

/** 로그인 전에도 접근 가능한 모집 중 공고 목록이다. */
export default function Page(props: PageProps<"/jobs">) {
  return (
    <Suspense fallback={<Loading />}>
      <Listings {...props} />
    </Suspense>
  );
}
