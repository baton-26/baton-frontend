import { Suspense } from "react";
import { PublicSession } from "@/app/_lib/public-session";
import { LiveBoard } from "@/components/live-job-board";
import { jobPublicNo } from "../_lib/board-types";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import Loading from "@/app/loading";
import {
  JobNotFound,
  PreviewBoardHeader,
  PublicJobDetail,
} from "@/components/public-job-detail";
import { currentBoardSession, visibleJobs } from "../_lib/board-server";
import { findPublishedJob } from "../_lib/published-jobs";

/** 서버의 게시 자격과 역할을 다시 확인하고 목록으로 돌아갈 필터만 전달한다. */
async function Detail({ params, searchParams }: PageProps<"/jobs/[jobId]">) {
  const { jobId } = await params;
  const { role, validUntil } = await currentBoardSession();
  const query = await searchParams;
  const board = await visibleJobs(role, query.mode);
  if (board.status === "live") {
    const publicNo = jobPublicNo(jobId);
    if (!publicNo) return <JobNotFound />;
    return (
      <LiveBoard restore={await hasWebSessionCookie()} publicNo={publicNo} />
    );
  }
  const row = findPublishedJob(board, jobId);
  if (!row) return <JobNotFound />;
  const filters = new URLSearchParams();
  if (role === "guest") filters.set("mode", "preview");
  const keys =
    role === "instructor"
      ? ["city", "subject", "sort", "locality", "day", "q"]
      : ["city", "subject", "sort"];
  for (const name of keys) {
    const value = query[name];
    if (typeof value === "string") filters.set(name, value);
    if (Array.isArray(value))
      for (const item of value) filters.append(name, item);
  }
  const suffix = filters.size ? "?" + filters.toString() : "";
  return (
    <PublicSession>
      <PreviewBoardHeader
        role={role}
        path={"/jobs/" + jobId + suffix}
        validUntil={validUntil}
      />
      <PublicJobDetail role={role} job={row} back={"/jobs" + suffix} />
    </PublicSession>
  );
}

/** 요청 세션을 읽기 전에는 역할별 공고 정보를 포함하지 않는다. */
export default function Page(props: PageProps<"/jobs/[jobId]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail {...props} />
    </Suspense>
  );
}
