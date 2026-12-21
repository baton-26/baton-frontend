import { FileQuestionMark } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PublicSession } from "@/app/_lib/public-session";
import Loading from "@/app/loading";
import {
  PreviewBoardHeader,
  PublicJobDetail,
} from "@/components/public-job-detail";
import { currentBoardSession, visibleJobs } from "../_lib/board-server";
import { findPublishedJob } from "../_lib/published-jobs";

/** 프록시가 404로 응답한 공고에 같은 안내와 복귀 링크를 첫 HTML부터 제공한다. */
function JobNotFound() {
  return (
    <main className="jb-inner jb-missing">
      <div className="jb-empty">
        <FileQuestionMark size={32} aria-hidden="true" />
        <h1 className="text-balance">공고를 찾을 수 없어요</h1>
        <p>목록으로 돌아가 다른 공고를 확인해 주세요.</p>
        <Link className="svc-btn primary mt-6" href="/jobs" prefetch={false}>
          공고 목록으로
        </Link>
      </div>
    </main>
  );
}

/** 서버의 게시 자격과 역할을 다시 확인하고 목록으로 돌아갈 필터만 전달한다. */
async function Detail({ params, searchParams }: PageProps<"/jobs/[jobId]">) {
  const { jobId } = await params;
  const { role, validUntil } = await currentBoardSession();
  const query = await searchParams;
  const board = await visibleJobs(role, query.mode);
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
