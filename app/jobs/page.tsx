import Link from "next/link";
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
  if (board.status === "preparing")
    return (
      <ServiceNotice
        section="공고 둘러보기"
        title="공고 둘러보기를 준비하고 있어요"
        icon={<ClipboardCheck size={32} />}
        destination="/guide?role=instructor"
        action="강사 이용 안내"
        extra={
          board.canPreview && (
            <Link
              className="svc-btn outline"
              href="/jobs?mode=preview"
              prefetch={false}
            >
              예시 공고 미리보기
            </Link>
          )
        }
      >
        게시판이 열리면 학원이 공개한 강사 채용공고를 이곳에서 확인할 수 있어요.
      </ServiceNotice>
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
    <>
      <PreviewBoardHeader role={role} path="/jobs" validUntil={validUntil} />
      <PublicJobBoard role={role} cities={cities} jobs={board.jobs} />
    </>
  );
}

/** 로그인 전에도 접근 가능한 모집 중 공고 목록이다. */
export default function Page(props: PageProps<"/jobs">) {
  return (
    <Suspense fallback={<Loading />}>
      <PublicSession>
        <Listings {...props} />
      </PublicSession>
    </Suspense>
  );
}
