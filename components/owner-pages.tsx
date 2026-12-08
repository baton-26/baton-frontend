"use client";

import { useOwnerAcademy } from "./owner/academy-context";
import { useManagedJobs } from "./public-job-data";
import { JobConditionForm } from "./job-condition-form";
import { ActionButton, AppFrame, PageHeading } from "./owner/layout";
import { HomeScreen } from "./owner/dashboard";
import { AcademyScreen } from "./owner/academy";
import { JobDetail } from "./owner/job-detail";
import type { ChangeReview } from "./member/condition-revision";
import type { Recommendation } from "./member/recommendations";

/** 원장 메뉴 경로에 맞는 화면을 공통 내비게이션 안에 표시한다. */
export function OwnerPages({
  path,
  state,
  editId,
  initialErrors,
  initialChange,
  recommendations = [],
}: {
  path: string;
  state?: string;
  editId?: string;
  initialErrors?: Record<string, string>;
  recommendations?: Recommendation[];
  initialChange?: ChangeReview | null;
}) {
  const { academy } = useOwnerAcademy();
  const segment = path.split("/")[3];
  const jobId =
    segment && segment !== "new"
      ? segment
      : (editId ?? (state === "edit-102" ? "job-102" : "job-101"));
  const { records } = useManagedJobs();
  const record = records.find((row) => row.id === jobId);
  const existing =
    !!segment &&
    (segment !== "new" ||
      state === "edit" ||
      state === "edit-102" ||
      state === "change");
  if (existing && !record) {
    return (
      <AppFrame path={path}>
        <PageHeading
          title="구인을 찾을 수 없어요"
          action={<ActionButton href="/owner">내 구인으로</ActionButton>}
        />
      </AppFrame>
    );
  }
  let content;
  if (path === "/owner")
    content = <HomeScreen recommendations={recommendations} />;
  else if (path === "/owner/academy") content = <AcademyScreen state={state} />;
  else if (path === "/owner/jobs/new")
    content = (
      <JobConditionForm
        key={academy.id + jobId + (state ?? "")}
        jobId={jobId}
        record={existing ? record : undefined}
        initialErrors={initialErrors}
        initialChange={initialChange}
        state={state === "edit-102" ? "edit" : state}
      />
    );
  else
    content = (
      <JobDetail
        key={jobId}
        record={record!}
        preview={state}
        recommendations={recommendations}
      />
    );
  return (
    <AppFrame path={path} state={state}>
      {content}
    </AppFrame>
  );
}
