import { Suspense } from "react";
import { pausedNumbers } from "@/app/jobs/_lib/preview-store";
import { publicNumber } from "@/components/job-identifiers";
import Loading from "@/app/loading";
import { OwnerPages } from "@/components/owner-pages";
import { previewOptions } from "@/app/_preview";

/** 구인 상세 화면을 표시한다. */
async function Screen({
  searchParams,
  params,
}: PageProps<"/owner/jobs/[jobId]">) {
  const { state } = await previewOptions(searchParams);
  const { jobId } = await params;
  const boardPaused =
    jobId === "job-101" || jobId === "job-102"
      ? (await pausedNumbers()).has(publicNumber(jobId))
      : undefined;
  return (
    <OwnerPages
      path={`/owner/jobs/${jobId}`}
      state={state}
      boardPaused={boardPaused}
    />
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/owner/jobs/[jobId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
