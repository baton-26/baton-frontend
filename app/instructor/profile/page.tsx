import { PrivatePage } from "@/app/_lib/private-page";
import { MemberProfile } from "@/components/instructor/member-profile";
import { previewOptions } from "@/app/_preview";
import { InstructorConditionForm } from "@/components/instructor-condition-form";
import { InstructorFrame } from "@/components/member/ui";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { readCatalog } from "@/app/jobs/_lib/recruitment-store";
import {
  changeSources,
  planChanges,
} from "@/app/matches/_lib/condition-changes";
import { instructorWorkspace } from "../_lib/profile-store";
import { profileContactErrors } from "../_lib/profile-validation";

/** 본인 편집용 응답만 폼에 전달하며 디자인 상태 링크는 조회로만 처리한다. */
async function Screen({ searchParams }: PageProps<"/instructor/profile">) {
  const [workspace, { state }] = await Promise.all([
    instructorWorkspace(),
    previewOptions(searchParams),
  ]);
  if (!workspace) return <p>강사 계정에서 프로필을 확인해 주세요.</p>;
  const { profile, revision, context } = workspace;
  let initialChange = null;
  if (state === "profile-change" || state === "interview-changed") {
    const session = await currentBoardSession();
    const sources = await changeSources("instructor", session.accountId);
    initialChange = planChanges(await readCatalog(), sources, {
      role: "instructor",
      before: profile,
      after: { ...profile, payMin: "250" },
    }).review;
    if (initialChange && state === "interview-changed")
      initialChange.outdated = true;
  }
  const initialErrors =
    state === "contact"
      ? profileContactErrors({ ...profile, scope: "연락처 010-0000-0000" })
      : {};
  return (
    <InstructorFrame current="내 프로필" role="instructor">
      <InstructorConditionForm
        key={context}
        initial={profile}
        revision={revision}
        context={context}
        state={state}
        initialErrors={initialErrors}
        initialChange={initialChange}
      />
    </InstructorFrame>
  );
}

/** 권한과 상태에 맞는 프로필을 읽는 동안 공통 로딩 화면을 표시한다. */
export default function Page(props: PageProps<"/instructor/profile">) {
  return (
    <PrivatePage path="/instructor/profile" member={<MemberProfile />}>
      <Screen {...props} />
    </PrivatePage>
  );
}
