import { BoardSessionRefresh } from "../_lib/session-refresh";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Loading from "@/app/loading";
import { BoardHeader, PublicJobDetail } from "@/components/public-job-detail";
import {
  currentBoardSession,
  forViewer,
  visibleSummaries,
} from "../_lib/board-server";

/** 시안의 공개 공고 경로로 동적 상세 셸을 검증한다. */
export function generateStaticParams() {
  return [{ jobId: "BT-1048" }];
}

/** 서버의 게시 자격과 역할을 다시 확인하고 목록으로 돌아갈 필터만 전달한다. */
async function Detail({ params, searchParams }: PageProps<"/jobs/[jobId]">) {
  const { jobId } = await params;
  const { role, validUntil } = await currentBoardSession();
  const row = (await visibleSummaries()).find((job) => job.id === jobId);
  if (!row) notFound();
  const query = await searchParams;
  const filters = new URLSearchParams();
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
    <>
      <BoardSessionRefresh validUntil={validUntil} />
      <BoardHeader role={role} path={"/jobs/" + jobId + suffix} />
      <PublicJobDetail
        role={role}
        job={forViewer(row, role)}
        back={"/jobs" + suffix}
      />
    </>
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
