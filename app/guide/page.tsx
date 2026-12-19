import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { PublicSession } from "@/app/_lib/public-session";
import { currentMember } from "@/app/notifications/_lib/member-state";
import { GuidePrototype } from "@/components/guide-prototype";
import { isPrivateView, publicMetadata } from "@/app/_lib/seo";
import { previewOptions } from "@/app/_preview";

/** 역할이 없거나 잘못된 링크는 공통 검색 제외 규칙을 유지한다. */
export async function generateMetadata({
  searchParams,
}: PageProps<"/guide">): Promise<Metadata> {
  const query = await searchParams;
  const { role } = query;
  if (role !== "owner" && role !== "instructor") return {};
  return (await isPrivateView(query)) ? {} : publicMetadata(role);
}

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

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/guide">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
