import { Suspense } from "react";
import Loading from "@/app/loading";
import { notFound } from "next/navigation";
import { isOwnerJobId } from "@/components/job-identifiers";
const demoIds = ["job-101", "job-102"];
/** 디자인에 제공된 예시 주소를 빌드에 사용한다. */
export function generateStaticParams() {
  return demoIds.map((jobId) => ({ jobId }));
}
/** 예시 데이터가 존재하는 상세 화면을 제공한다. */
async function FixtureLayout({
  params,
  children,
}: LayoutProps<"/owner/jobs/[jobId]">) {
  const { jobId } = await params;
  if (!isOwnerJobId(jobId)) notFound();
  return children;
}

/** 동적 주소의 예시 데이터를 확인할 때 로딩 상태를 표시한다. */
export default function Layout(props: LayoutProps<"/owner/jobs/[jobId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <FixtureLayout {...props} />
    </Suspense>
  );
}
