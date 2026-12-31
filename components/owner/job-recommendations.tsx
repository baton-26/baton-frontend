"use client";

import { use, useCallback } from "react";
import Link from "next/link";
import { getJob, jobStates } from "@/app/_lib/api/jobs";
import type { WebMember } from "@/app/_lib/api/session";
import { isMemberId } from "../job-identifiers";
import { MemberWorkspace } from "../member/workspace";

/** 추천 API가 공고 연결을 제공하기 전에는 확인된 내 공고와 전체 추천함을 구분한다. */
export function JobRecommendations({
  params,
}: Pick<PageProps<"/owner/jobs/[jobId]/candidates">, "params">) {
  const { jobId } = use(params);
  const load = useCallback(
    async (user: WebMember, signal: AbortSignal) => {
      if (!isMemberId(jobId)) return null;
      const { publicNo, status } = await getJob(user, jobId, signal);
      return { publicNo, status };
    },
    [jobId],
  );
  return (
    <MemberWorkspace
      key={jobId}
      title="추천된 강사"
      description="추천함에서는 모든 공고의 추천 강사를 함께 볼 수 있어요."
      load={load}
    >
      {(_, job) => (
        <section className="cf-card member-stack">
          {job ? (
            <>
              <div className="member-row">
                <h2>공고 BT-{job.publicNo}</h2>
                <span className="member-badge">{jobStates[job.status]}</span>
              </div>
              <p>
                {job.status === "DRAFT"
                  ? "초안은 모집을 시작한 뒤에 추천을 받을 수 있어요."
                  : "공고별 추천 목록을 준비하고 있어요. 지금은 전체 추천함을 이용해 주세요."}
              </p>
            </>
          ) : (
            <h2>공고를 확인할 수 없어요</h2>
          )}
          <div className="member-actions">
            <Link
              href={job ? "/owner/jobs/" + jobId : "/owner"}
              className="svc-btn outline"
              prefetch={false}
            >
              {job ? "구인 상세로" : "내 구인 공고 보기"}
            </Link>
            <Link
              href="/proposals"
              className="svc-btn primary"
              prefetch={false}
            >
              전체 추천 강사 보기
            </Link>
          </div>
        </section>
      )}
    </MemberWorkspace>
  );
}
