import { BoardSessionRefresh } from "./_lib/session-refresh";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { PublicJobBoard } from "@/components/public-job-board";
import { BoardHeader } from "@/components/public-job-detail";
import { SERVICE_REGIONS } from "@/components/work-regions";
import {
  currentBoardSession,
  forViewer,
  visibleSummaries,
} from "./_lib/board-server";

/** 익명 응답에는 동 목록도 포함하지 않고 강사 세션에만 동네 필터를 제공한다. */
async function Listings() {
  const { role, validUntil } = await currentBoardSession();
  const rows = await visibleSummaries();
  const cities = SERVICE_REGIONS[0].municipalities.map(
    ({ name, localities }) =>
      role === "instructor" ? { name, localities } : { name },
  );
  return (
    <>
      <BoardSessionRefresh validUntil={validUntil} />
      <BoardHeader role={role} path="/jobs" />
      <PublicJobBoard
        role={role}
        cities={cities}
        jobs={rows.map((row) => forViewer(row, role))}
      />
    </>
  );
}

/** 로그인 전에도 접근 가능한 모집 중 공고 목록이다. */
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Listings />
    </Suspense>
  );
}
