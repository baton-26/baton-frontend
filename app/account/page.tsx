import { PrivatePage } from "@/app/_lib/private-page";
import { MemberAccount } from "@/components/member/member-account";
import { previewOptions } from "@/app/_preview";

/** 계정과 안전 관리 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/account">) {
  if (process.env.NODE_ENV !== "development") return null;
  const { MemberPages } = await import("@/components/member/member-pages");
  const { role, state } = await previewOptions(searchParams);
  return <MemberPages path="/account" state={state} role={role} />;
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/account">) {
  return (
    <PrivatePage
      path="/account"
      searchParams={props.searchParams}
      member={<MemberAccount />}
    >
      <Screen {...props} />
    </PrivatePage>
  );
}
