import { ProfileHome } from "@/components/member/instructor-home";
import { InstructorFrame } from "@/components/member/ui";

/** 강사 홈 화면을 표시한다. */
export default function Page() {
  return (
    <InstructorFrame current="홈" role="instructor">
      <ProfileHome />
    </InstructorFrame>
  );
}
