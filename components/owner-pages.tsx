"use client";

import { useOwnerAcademy } from "./owner/academy-context";
import { postingAcademyId } from "./owner/academy-types";
import { isOwnerJobId } from "./job-identifiers";
import { useBrowserPreviewValue } from "./preview-storage";
import { PUBLISHED_KEY } from "./job-conditions";
import { JobConditionForm } from "./job-condition-form";
import { ActionButton, AppFrame, PageHeading } from "./owner/layout";
import { HomeScreen } from "./owner/dashboard";
import { AcademyScreen } from "./owner/academy";
import { JobDetail } from "./owner/job-detail";
import { Candidates, CandidateDetail, candidates } from "./owner/candidates";

/** 원장 메뉴 경로에 맞는 화면을 공통 내비게이션 안에 표시한다. */
export function OwnerPages({
  path,
  state,
  editId,
  boardPaused,
}: {
  path: string;
  state?: string;
  editId?: string;
  boardPaused?: boolean;
}) {
  const { academy } = useOwnerAcademy();
  const segment = path.split("/")[3];
  const jobId =
    segment && segment !== "new"
      ? segment
      : (editId ?? (state === "edit-102" ? "job-102" : "job-101"));
  const snapshot = useBrowserPreviewValue(PUBLISHED_KEY + ":" + jobId);
  const needsSavedJob = jobId !== "job-101" && jobId !== "job-102";
  const existing = Boolean(
    segment && (segment !== "new" || state === "edit" || state === "edit-102"),
  );
  const otherAcademy =
    existing && postingAcademyId(jobId, snapshot) !== academy.id;
  if (otherAcademy || (needsSavedJob && (!isOwnerJobId(jobId) || !snapshot))) {
    return (
      <AppFrame path={path}>
        <PageHeading
          title={
            needsSavedJob && snapshot === undefined
              ? "구인을 불러오는 중이에요"
              : "구인을 찾을 수 없어요"
          }
          action={<ActionButton href="/owner">내 구인으로</ActionButton>}
        />
      </AppFrame>
    );
  }
  let content;
  if (path === "/owner") content = <HomeScreen />;
  else if (path === "/owner/academy") content = <AcademyScreen state={state} />;
  else if (path === "/owner/jobs/new")
    content = (
      <JobConditionForm
        key={academy.id + jobId + (state ?? "")}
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
  } else
    content = <JobDetail key={jobId} jobId={jobId} boardPaused={boardPaused} />;
  return (
    <AppFrame path={path} state={state}>
      {content}
    </AppFrame>
  );
}
