import Link from "next/link";
import { BriefcaseBusiness } from "lucide-react";
import { Suspense } from "react";
import { PublicSession } from "@/app/_lib/public-session";
import Loading from "@/app/loading";
import { PublicJobBoard } from "@/components/public-job-board";
import { BoardHeader, PreviewBoardHeader } from "@/components/public-job-detail";
import { SERVICE_REGIONS } from "@/components/work-regions";
import { currentBoardSession, visibleJobs } from "./_lib/board-server";

/** 게시판 준비 중에는 검색이나 주기적인 목록 갱신 없이 이용 안내로 연결한다. */
function PreparingBoard({ canPreview }: { canPreview: boolean }) {
  return (
    <main className="jb-inner jb-missing">
      <div className="jb-empty">
        <BriefcaseBusiness size={32} aria-hidden="true" />
        <h1 className="text-balance">공고 둘러보기를 준비하고 있어요</h1>
        <p className="text-balance">
          게시판이 열리면 학원이 공개한 강사 채용공고를 이곳에서 확인할 수 있어요.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link className="svc-btn primary" href="/guide?role=instructor">
            강사 이용 안내
          </Link>
          {canPreview && (
            <Link
              className="svc-btn outline"
              href="/jobs?mode=preview"
              prefetch={false}
            >
              예시 공고 미리보기
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}

/** 익명 응답에는 동 목록도 포함하지 않고 강사 세션에만 동네 필터를 제공한다. */
async function Listings({ searchParams }: PageProps<"/jobs">) {
  const { role, validUntil } = await currentBoardSession();
  const board = await visibleJobs(role, (await searchParams).mode);
  if (board.status === "preparing")
    return (
      <>
        <BoardHeader role={role} path="/jobs" />
        <PreparingBoard canPreview={board.canPreview} />
      </>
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
