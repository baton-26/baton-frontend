import { Suspense } from "react";
import Loading from "@/app/loading";
import { BatonHome } from "@/components/baton-home";
import { previewOptions } from "@/app/_preview";

/** 로그인 전과 두 회원 역할의 홈 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/">) {
  const { role, state } = await previewOptions(searchParams, "owner");
  return (
    <BatonHome initialMemberRole={state === "logged-in" ? role : undefined} />
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
