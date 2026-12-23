import { NewJob } from "@/components/owner/member-jobs";
import { PrivatePage } from "@/app/_lib/private-page";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { recruitmentAccess } from "@/app/owner/_lib/academy-store";
import { ownerRecruitments } from "@/app/owner/_lib/owner-recruitments";
import { previewRecruitmentChange } from "@/app/owner/_lib/recruitment-actions";
import { jobFieldErrors } from "@/app/owner/_lib/job-validation";
import { SAMPLE_DRAFT } from "@/components/job-conditions";
import { OwnerPages } from "@/components/owner-pages";
import { previewOptions } from "@/app/_preview";

/** 구인 작성 화면을 표시한다. */
async function Screen({ searchParams }: PageProps<"/owner/jobs/new">) {
  const { state } = await previewOptions(searchParams);
  const { jobId } = await searchParams;
  let initialChange = null;
  if (
    (state === "change" || state === "interview-changed") &&
    (await currentBoardSession()).role === "owner"
  ) {
    const { jobs } = await ownerRecruitments(await recruitmentAccess());
    const row = jobs.find((job) => job.id === (jobId ?? "job-101"));
    if (row)
      initialChange = await previewRecruitmentChange(row.id, {
        ...row.job,
        payMin: "240",
        payMax: "260",
      });
    if (initialChange && state === "interview-changed")
      initialChange.outdated = true;
  }
  return (
    <OwnerPages
      path="/owner/jobs/new"
      state={state}
      initialChange={initialChange}
      initialErrors={
        state === "contact"
          ? jobFieldErrors(
              { ...SAMPLE_DRAFT, title: "중등 수학 · 연락처 010-0000-0000" },
              [],
              true,
            )
          : undefined
      }
      editId={typeof jobId === "string" ? jobId : undefined}
    />
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page(props: PageProps<"/owner/jobs/new">) {
  return (
    <PrivatePage member={<NewJob />} path="/owner/jobs/new">
      <Screen {...props} />
    </PrivatePage>
  );
}
