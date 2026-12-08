import { Suspense } from "react";
import Loading from "@/app/loading";
import { InterviewScreen } from "../../_lib/interview-screen";

/** 매칭 번호를 서버 권한 확인을 거치는 정보 공개 동의 화면에 전달한다. */
async function Screen({ params }: PageProps<"/matches/[matchId]/disclosure">) {
  const { matchId } = await params;
  return <InterviewScreen number={matchId} page="disclosure" />;
}

/** 권한을 확인하는 동안 이전 참여자의 정보를 표시하지 않는다. */
export default function Page(
  props: PageProps<"/matches/[matchId]/disclosure">,
) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
