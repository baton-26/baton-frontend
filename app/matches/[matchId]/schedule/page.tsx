import { Suspense } from "react";
import Loading from "@/app/loading";
import { InterviewScreen } from "../../_lib/interview-screen";

/** 매칭 번호를 서버 권한 확인을 거치는 일정 조율 화면에 전달한다. */
async function Screen({ params }: PageProps<"/matches/[matchId]/schedule">) {
  const { matchId } = await params;
  return <InterviewScreen number={matchId} page="schedule" />;
}

/** 권한을 확인하는 동안 이전 참여자의 정보를 표시하지 않는다. */
export default function Page(props: PageProps<"/matches/[matchId]/schedule">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
