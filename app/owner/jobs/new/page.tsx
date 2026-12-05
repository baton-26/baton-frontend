import { Suspense } from "react";
import Loading from "@/app/loading";
import { OwnerPages } from "@/components/owner-pages";
import { previewOptions } from "@/app/_preview";

/** 구인 작성 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/owner/jobs/new">) {
  const { state } = await previewOptions(searchParams);
  const { jobId } = await searchParams;
  return (
    <OwnerPages
      path="/owner/jobs/new"
      state={state}
      editId={typeof jobId === "string" ? jobId : undefined}
    />
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/owner/jobs/new">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
