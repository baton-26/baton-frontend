import { RecommendationDetail } from "@/components/member/member-recommendations";
import { isMemberId } from "@/components/job-identifiers";
import { PrivatePage } from "@/app/_lib/private-page";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { DetailScreen } from "../_lib/screens";
/** 역할 쿼리 대신 세션에 해당하는 익명 상세를 조회한다. */
async function Screen({ params }: PageProps<"/matches/[matchId]">) {
  const { matchId } = await params;
  if (isMemberId(matchId))
    return (
      <PrivatePage
        path="/matches/[matchId]"
        params={params}
        member={<RecommendationDetail id={matchId} />}
      >
        <p>추천을 찾을 수 없어요.</p>
      </PrivatePage>
    );
  return <DetailScreen number={matchId} />;
}
/** 개인 정보를 읽는 동안 공통 로딩 화면을 표시한다. */
export default function Page(props: PageProps<"/matches/[matchId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
