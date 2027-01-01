"use client";

import { useMemo } from "react";
import { useBoardRead } from "@/app/jobs/_lib/board-read";
import { listHomeJobs } from "@/app/_lib/api/public-jobs";
import { recommendations, matchNumber } from "@/app/_lib/api/recommendations";
import { interviews } from "@/app/_lib/api/interviews";
import { listJobs } from "@/app/_lib/api/jobs";
import {
  pendingRecommendations,
  upcoming,
  type HomeLink,
} from "@/app/_lib/api/home";
import type { WebMember } from "@/app/_lib/api/session";
import { useSessionError, useWebMember } from "./web-session";
import { AccountHero, RoleHome } from "./home-hero";
import { HomeJobs } from "./home-jobs";

/** 공개 안내와 회원 홈에서 사용하는 두 업무 역할이다. */
export type MemberRole = "owner" | "instructor";

/** 공개된 공고만 서버 순서대로 읽고 강사 전용 상세 조건은 홈의 상태에 보관하지 않는다. */
export function LiveHomeJobs({
  user = null,
  handleError,
}: {
  user?: WebMember | null;
  handleError?: (error: unknown) => boolean;
}) {
  const read = useMemo(
    () => (signal: AbortSignal) => listHomeJobs(user, signal),
    [user],
  );
  const board = useBoardRead(read, user ? "session" : "visible", handleError);
  return (
    <HomeJobs jobs={board.data} retry={board.error ? board.retry : undefined} />
  );
}

/** 실제로 조율할 수 있는 면접과 확정된 다음 면접을 구분한다. */
async function interviewLink(
  user: WebMember,
  signal: AbortSignal,
): Promise<HomeLink | undefined> {
  const { items } = await interviews(user, signal);
  const row =
    items.find(
      (item) => item.state === "SCHEDULING" && !item.academyUnderReview,
    ) ?? upcoming(items, Date.now())[0];
  if (!row) return;
  const selectable =
    row.state === "SCHEDULING" &&
    user.role === "INSTRUCTOR" &&
    !row.needsProposal &&
    !row.waiting &&
    row.slots.some((slot) => slot.available);
  return {
    href: "/interviews?match=" + row.id,
    title:
      row.state === "CONFIRMED"
        ? "면접 일정 확인"
        : selectable
          ? "면접 일정 선택"
          : "면접 일정 조율",
    detail: selectable
      ? "면접 가능한 시간 고르기"
      : matchNumber(user, row.matchNo),
  };
}

/** 구인 제목은 본인 공고 관리에서만 표시하고 공개 미리보기와 분리한다. */
async function ownerLink(
  user: WebMember,
  signal: AbortSignal,
): Promise<HomeLink | undefined> {
  const page = await listJobs(user, signal, "OPEN");
  const job = page.items[0];
  if (!job) return;
  return {
    title: "내 구인 관리",
    detail: job.title || "BT-" + job.publicNo,
    href: "/owner",
  };
}

/** 추천과 면접, 내 구인을 독립적으로 읽어 한 조회의 실패가 다른 영역을 막지 않게 한다. */
function PersonalHome({ user }: { user: WebMember }) {
  const handleError = useSessionError();
  const owner = user.role === "OWNER";
  const reads = useMemo(
    () => ({
      pending: async (signal: AbortSignal) =>
        pendingRecommendations(await recommendations(user, signal)),
      interview: (signal: AbortSignal) => interviewLink(user, signal),
      job: owner ? (signal: AbortSignal) => ownerLink(user, signal) : null,
    }),
    [user, owner],
  );
  const pending = useBoardRead(reads.pending, "session", handleError);
  const meeting = useBoardRead(reads.interview, "manual", handleError);
  const job = useBoardRead(reads.job, "manual", handleError);
  const first = pending.data?.first;
  const highlight =
    !owner && first
      ? {
          title: [first.grades, first.subjects].filter(Boolean).join(" "),
          detail: matchNumber(user, first.matchNo),
          href: "/matches/" + first.id,
        }
      : job.data;

  return (
    <>
      {pending.data ? (
        <RoleHome
          role={owner ? "owner" : "instructor"}
          activity={{
            count: pending.data.count,
            more: pending.data.more,
            interview: meeting.data,
            highlight,
          }}
        />
      ) : pending.error ? (
        <AccountHero />
      ) : (
        <div className="bh-wrap bh-wait" role="status">
          추천 현황을 확인하고 있어요.
        </div>
      )}
      {[
        { name: "추천", result: pending },
        { name: "면접", result: meeting },
        { name: "구인", result: job },
      ].map(
        ({ name, result }) =>
          result.error && (
            <div className="bh-wrap bh-error" key={name} role="alert">
              {name} 현황을 불러오지 못했어요.
              <button className="svc-btn outline" onClick={result.retry}>
                {name} 다시 시도
              </button>
            </div>
          ),
      )}
    </>
  );
}

/** 실제 세션을 사용하는 홈은 운영자에게 회원 전용 조회를 보내지 않는다. */
export function LiveMemberHome() {
  const user = useWebMember();
  const handleError = useSessionError();
  if (!user) return null;
  return (
    <>
      {user.role === "OPERATOR" ? (
        <AccountHero />
      ) : (
        <PersonalHome user={user} />
      )}
      <LiveHomeJobs user={user} handleError={handleError} />
    </>
  );
}
