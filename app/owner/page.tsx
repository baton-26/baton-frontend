import { JobList } from "@/components/owner/member-jobs";
import { PrivatePage } from "@/app/_lib/private-page";
import { ownerRecommendations } from "@/app/matches/_lib/screens";
import { previewOptions } from "@/app/_preview";
import { OwnerPages } from "@/components/owner-pages";

/** S12·S55의 학원 전환 메뉴를 직접 열어 볼 수 있게 한다. */
async function OwnerHome({ searchParams }: PageProps<"/owner">) {
  const { state } = await previewOptions(searchParams);
  return (
    <OwnerPages
      path="/owner"
      state={state}
      recommendations={await ownerRecommendations()}
    />
  );
}

/** 선택한 학원의 구인 현황을 표시한다. */
export default function Page(props: PageProps<"/owner">) {
  return (
    <PrivatePage path="/owner" member={<JobList />}>
      <OwnerHome {...props} />
    </PrivatePage>
  );
}
