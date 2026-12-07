import { Suspense } from "react";
import { notFound } from "next/navigation";
import Loading from "@/app/loading";
import { DetailScreen } from "@/app/matches/_lib/screens";
/** 강사 프로필 ID와 구분되는 매칭별 번호를 해당 공고 안에서 확인한다. */
async function Screen({
  params,
}: PageProps<"/owner/jobs/[jobId]/candidates/[candidateId]">) {
  const { jobId, candidateId } = await params;
  const number = /^teacher-(\d{6})$/.exec(candidateId)?.[1];
  if (!number) notFound();
  return <DetailScreen number={number} jobId={jobId} />;
}
/** 공고의 추천 강사 상세를 권한 확인 뒤 표시한다. */
export default function Page(
  props: PageProps<"/owner/jobs/[jobId]/candidates/[candidateId]">,
) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
