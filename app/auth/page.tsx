import { Suspense } from "react";
import Loading from "@/app/loading";
import { AuthPrototype } from "@/components/auth-prototype";
import { previewOptions } from "@/app/_preview";

/** 로그인과 회원가입 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/auth">) {
  const { role, mode } = await previewOptions(searchParams, "owner");
  return <AuthPrototype initialMode={mode} initialRole={role} />;
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/auth">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
