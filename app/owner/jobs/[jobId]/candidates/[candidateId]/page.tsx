import { Suspense } from "react";
import Loading from "@/app/loading";
import { notFound } from "next/navigation";
import { OwnerPages } from "@/components/owner-pages";
import { previewOptions } from "@/app/_preview";

/** 후보 상세와 제안 작성 화면을 표시한다. */
async function Screen({
  searchParams,
  params,
}: PageProps<"/owner/jobs/[jobId]/candidates/[candidateId]">) {
  const { state } = await previewOptions(searchParams);
  const { jobId, candidateId } = await params;
  if (
    jobId !== "job-101" ||
    !["teacher-1042", "teacher-1088", "teacher-1136", "teacher-1191"].includes(
      candidateId,
    )
  )
    notFound();
  return (
    <OwnerPages
      path={`/owner/jobs/${jobId}/candidates/${candidateId}`}
      state={state}
    />
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(
  props: PageProps<"/owner/jobs/[jobId]/candidates/[candidateId]">,
) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
