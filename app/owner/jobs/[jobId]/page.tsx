import { SavedJob } from "@/components/owner/member-jobs";
import { PrivatePage } from "@/app/_lib/private-page";
import { ownerRecommendations } from "@/app/matches/_lib/screens";
import { OwnerPages } from "@/components/owner-pages";
import { previewOptions } from "@/app/_preview";

/** 구인 상세 화면을 표시한다. */
async function Screen({
  searchParams,
  params,
}: PageProps<"/owner/jobs/[jobId]">) {
  const { state } = await previewOptions(searchParams);
  const { jobId } = await params;
  return (
    <OwnerPages
      path={`/owner/jobs/${jobId}`}
      state={state}
      recommendations={await ownerRecommendations(jobId)}
    />
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/owner/jobs/[jobId]">) {
  return (
    <PrivatePage
      member={<SavedJob params={props.params} searchParams={props.searchParams} />}
      path="/owner/jobs/[jobId]"
      params={props.params}
    >
      <Screen {...props} />
    </PrivatePage>
  );
}
