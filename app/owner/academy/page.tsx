import { PrivatePage } from "@/app/_lib/private-page";
import { AcademyNotice } from "@/components/owner/academy-notice";
import { OwnerPages } from "@/components/owner-pages";
import { previewOptions } from "@/app/_preview";

/** 학원 인증 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/owner/academy">) {
  const { state } = await previewOptions(searchParams);
  return <OwnerPages path="/owner/academy" state={state} />;
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/owner/academy">) {
  return (
    <PrivatePage
      path="/owner/academy"
      searchParams={props.searchParams}
      member={<AcademyNotice search={props.searchParams} />}
    >
      <Screen {...props} />
    </PrivatePage>
  );
}
