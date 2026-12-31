import { InstructorHome } from "@/components/member/home-overview";
import { PrivatePage } from "@/app/_lib/private-page";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { recommendations } from "@/app/matches/_lib/match-store";
import { homeSummary } from "@/components/instructor/profile";
import { instructorWorkspace } from "./_lib/profile-store";

/** 홈에는 희망 조건 요약만 전달하고 비공개 학원명과 전화번호는 편집 화면에만 보낸다. */
async function Screen() {
  if (process.env.NODE_ENV !== "development") return null;
  const [{ ProfileHome }, { InstructorFrame }, workspace] = await Promise.all([
    import("@/components/member/instructor-home"),
    import("@/components/member/ui"),
    instructorWorkspace(),
  ]);
  if (!workspace) return <p>강사 계정에서 프로필을 확인해 주세요.</p>;
  const { profile } = workspace;
  return (
    <InstructorFrame current="홈" role="instructor">
      <ProfileHome
        summary={homeSummary(profile, profile.otherSubjectName)}
        recommendations={await recommendations(await currentBoardSession())}
        readLegacy={false}
      />
    </InstructorFrame>
  );
}

/** 현재 요청의 강사 홈 요약을 불러온다. */
export default function Page() {
  return (
    <PrivatePage path="/instructor" member={<InstructorHome />}>
      <Screen />
    </PrivatePage>
  );
}
