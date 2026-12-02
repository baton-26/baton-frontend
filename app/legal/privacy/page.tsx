import { Suspense } from "react";
import Loading from "@/app/loading";
import { LegalPage } from "@/components/owner/legal";
import { previewOptions } from "@/app/_preview";

/** 약관과 개인정보 안내 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/legal/privacy">) {
  const { tab } = await previewOptions(searchParams);
  return <LegalPage tab={tab} />;
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/legal/privacy">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
