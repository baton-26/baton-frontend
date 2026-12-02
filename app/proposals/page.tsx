import { Suspense } from "react";
import Loading from "@/app/loading";
import { MemberPages } from "@/components/member/member-pages";
import { previewOptions } from "@/app/_preview";

/** 제안함 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/proposals">) {
  const { role, state } = await previewOptions(searchParams);
  return <MemberPages path="/proposals" state={state} role={role} />;
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/proposals">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
