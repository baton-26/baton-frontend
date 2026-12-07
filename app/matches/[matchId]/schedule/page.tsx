import { Suspense } from "react";
import { notFound } from "next/navigation";
import Loading from "@/app/loading";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { interviewAccess, publicSchedule } from "../../_lib/interview-access";
import { Schedule } from "@/components/member/schedule";
import { InstructorFrame } from "@/components/member/ui";
/** 양측이 희망한 회차만 기존 일정 조율 화면에 연결한다. */
async function Screen({ params }: PageProps<"/matches/[matchId]/schedule">) {
  const { matchId } = await params;
  const access = await interviewAccess(matchId);
  if (!access) notFound();
  return (
    <div className="rec-private">
      <BoardSessionRefresh area="matches" validUntil={access.validUntil} />
      <InstructorFrame
        current={access.role === "owner" ? "추천함" : "추천 공고함"}
        role={access.role}
      >
        <Schedule
          match={access.match}
          role={access.role}
          progress={publicSchedule(access.state, access.role)}
        />
      </InstructorFrame>
    </div>
  );
}
/** 권한 확인 중에는 관계자 정보를 표시하지 않는다. */
export default function Page(props: PageProps<"/matches/[matchId]/schedule">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
