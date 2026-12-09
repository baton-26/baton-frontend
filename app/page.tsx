import { Suspense } from "react";
import Loading from "@/app/loading";
import { BatonHome } from "@/components/baton-home";
import { previewOptions } from "@/app/_preview";
import { currentMember } from "@/app/notifications/_lib/member-state";
import { homeActivity } from "@/app/_lib/home-activity";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";

/** 로그인 전과 두 회원 역할의 홈 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/">) {
  const [{ role, state }, member] = await Promise.all([
    previewOptions(searchParams, "owner"),
    currentMember(),
  ]);
  const memberRole = member?.role ?? (state === "logged-in" ? role : undefined);
  return (
    <div className="rec-private">
      <BoardSessionRefresh area="matches" validUntil={member?.validUntil} />
      <BatonHome
        initialMemberRole={memberRole}
        name={member?.profile.name}
        activity={member ? await homeActivity(member) : undefined}
      />
    </div>
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/">) {
  return (
    <Suspense fallback={<Loading />}>
      <Screen {...props} />
    </Suspense>
  );
}
