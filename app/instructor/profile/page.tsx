import { InstructorConditionForm } from "@/components/instructor-condition-form";
import { InstructorFrame } from "@/components/member/ui";

/** 희망 조건 화면을 표시한다. */
export default function Page() {
  return (
    <InstructorFrame current="내 프로필" role="instructor">
      <InstructorConditionForm />
    </InstructorFrame>
  );
}
