"use client";

import { JobConditionForm } from "./job-condition-form";
import { ActionButton, AppFrame, PageHeading } from "./owner/layout";
import { HomeScreen } from "./owner/dashboard";
import { AcademyScreen } from "./owner/academy";
import { JobDetail } from "./owner/job-detail";
import { Candidates, CandidateDetail, candidates } from "./owner/candidates";
export { LegalPage } from "./owner/legal";

/** 원장 메뉴 경로에 맞는 화면을 공통 내비게이션 안에 표시한다. */
export function OwnerPages({ path, state }: { path: string; state?: string }) {
  const jobId =
    path.split("/")[3] === "job-102" || state === "edit-102"
      ? "job-102"
      : "job-101";
  let content;
  if (path === "/owner") content = <HomeScreen />;
  else if (path === "/owner/academy") content = <AcademyScreen state={state} />;
  else if (path === "/owner/jobs/new")
    content = (
      <JobConditionForm
        key={jobId + (state ?? "")}
        jobId={jobId}
        state={state === "edit-102" ? "edit" : state}
      />
    );
  else if (path.endsWith("/candidates"))
    content = <Candidates jobId={jobId} state={state} />;
  else if (path.includes("/candidates/")) {
    const candidate = candidates.find((item) =>
      path.endsWith("/teacher-" + item.id),
    );
    if (!candidate)
      return (
        <AppFrame path={path}>
          <PageHeading
            title="후보를 찾을 수 없어요"
            action={<ActionButton href="/owner">내 구인으로</ActionButton>}
          />
        </AppFrame>
      );
    content = <CandidateDetail key={candidate.id} candidate={candidate} />;
  } else content = <JobDetail jobId={jobId} />;
  return <AppFrame path={path}>{content}</AppFrame>;
}
