import { RecommendationInbox } from "@/components/member/member-recommendations";
import { PastRecommendations } from "@/components/member/past-recommendations";
import { PrivatePage } from "@/app/_lib/private-page";
import { Inbox } from "@/app/matches/_lib/screens";
/** 기존 추천함 주소를 유지하고 실제 회원 역할에 맞는 목록을 연다. */
async function Screen({ searchParams }: PageProps<"/proposals">) {
  const query = await searchParams;
  return (
    <Inbox
      requestedRole={query.role === "owner" ? "owner" : "instructor"}
      empty={query.state === "empty"}
      past={query.tab === "past"}
    />
  );
}
/** 현재 회원의 지난 추천 주소에서는 진행 중인 추천을 조회하지 않는다. */
async function MemberScreen({ searchParams }: PageProps<"/proposals">) {
  return (await searchParams).tab === "past" ? (
    <PastRecommendations />
  ) : (
    <RecommendationInbox />
  );
}

/** 추천 조회가 끝나기 전에는 개인 정보를 전달하지 않는다. */
export default function Page(props: PageProps<"/proposals">) {
  return (
    <PrivatePage
      member={<MemberScreen {...props} />}
      path="/proposals"
      searchParams={props.searchParams}
    >
      <Screen {...props} />
    </PrivatePage>
  );
}
