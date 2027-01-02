import { Suspense } from "react";
import Loading from "@/app/loading";
import { PublicSession } from "@/app/_lib/public-session";
import { currentMember } from "@/app/notifications/_lib/member-state";
import { GuidePrototype } from "@/components/guide-prototype";
import { previewOptions } from "@/app/_preview";

/** 역할별 이용 안내 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/guide">) {
  const member = await currentMember();
  const { role } = await previewOptions(searchParams, member?.role ?? "owner");
  return (
    <PublicSession>
      <GuidePrototype initialRole={role} memberRole={member?.role} />
    </PublicSession>
  );
}

/** 세션·미리보기 및 잘못된 안내 주소는 기존 역할 선택과 검색 제외를 유지한다. */
export default function Page(props: PageProps<"/guide">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
