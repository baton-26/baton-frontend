import { Suspense } from "react";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { WebSession } from "@/components/web-session";
import Loading from "@/app/loading";
import { MemberPages } from "@/components/member/member-pages";
import { previewOptions } from "@/app/_preview";

/** 계정과 안전 관리 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/account">) {
  if (await hasWebSessionCookie()) return <WebSession />;
  const { role, state } = await previewOptions(searchParams);
  return <MemberPages path="/account" state={state} role={role} />;
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/account">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
