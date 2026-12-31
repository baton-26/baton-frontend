import { PrivatePage } from "@/app/_lib/private-page";
import { JobRecommendations } from "@/components/owner/job-recommendations";
import { Inbox } from "@/app/matches/_lib/screens";
/** 해당 공고에 배정된 익명 강사를 서버 순서로 조회한다. */
async function Screen({
  params,
  searchParams,
}: PageProps<"/owner/jobs/[jobId]/candidates">) {
  const { jobId } = await params;
  const query = await searchParams;
  return (
    <Inbox
      jobId={jobId}
      past={query.tab === "past"}
      empty={query.state === "empty"}
    />
  );
}
/** 추천 목록을 읽는 동안 로딩 상태를 표시한다. */
export default function Page(
  props: PageProps<"/owner/jobs/[jobId]/candidates">,
) {
  return (
    <PrivatePage
      path="/owner/jobs/[jobId]/candidates"
      params={props.params}
      member={<JobRecommendations params={props.params} />}
    >
      <Screen {...props} />
    </PrivatePage>
  );
}
