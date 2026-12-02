import { Suspense } from "react";
import Loading from "@/app/loading";
import { OwnerPages } from "@/components/owner-pages";
import { previewOptions } from "@/app/_preview";

/** 익명 후보 목록 화면을 표시한다. */
async function Screen({
  searchParams,
  params,
}: PageProps<"/owner/jobs/[jobId]/candidates">) {
  const { state } = await previewOptions(searchParams);
  const { jobId } = await params;
  return <OwnerPages path={`/owner/jobs/${jobId}/candidates`} state={state} />;
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(
  props: PageProps<"/owner/jobs/[jobId]/candidates">,
) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
