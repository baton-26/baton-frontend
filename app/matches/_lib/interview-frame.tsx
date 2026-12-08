import { ownerWorkspace } from "@/app/owner/_lib/academy-store";
import { AcademyProvider } from "@/components/owner/academy-context";
import { AppFrame } from "@/components/owner/layout";
import { InstructorFrame } from "@/components/member/ui";
import type { MatchRole } from "@/components/member/recommendations";
import "@/components/owner/academies.css";

/** 면접 화면에 당사자의 메뉴를 표시하고 원장에게만 본인 학원 전환 기능을 제공한다. */
export async function InterviewFrame({
  role,
  title,
  path,
  now,
  children,
}: {
  role: MatchRole;
  title: string;
  path: string;
  now: number;
  children: React.ReactNode;
}) {
  if (role === "instructor")
    return (
      <InstructorFrame current="추천 공고함" role={role} screenTitle={title}>
        {children}
      </InstructorFrame>
    );
  return (
    <AcademyProvider workspace={await ownerWorkspace()} jobs={[]} now={now}>
      <AppFrame path={path}>{children}</AppFrame>
    </AcademyProvider>
  );
}
