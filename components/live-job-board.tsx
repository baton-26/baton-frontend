"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import {
  boardDistrict,
  boardSearch,
  getPublicJob,
  listPublicJobs,
} from "@/app/_lib/api/public-jobs";
import type { WebMember } from "@/app/_lib/api/session";
import { listRegions } from "@/app/_lib/api/regions";
import { BoardPending, useBoardRead } from "@/app/jobs/_lib/board-read";
import { WebSession, useSessionError, useWebMember } from "./web-session";
import { BoardHeader, JobNotFound, PublicJobDetail } from "./public-job-detail";
import { LiveJobList } from "./public-job-board";

/** 실제 계정의 쿠키 유무와 개발 서버에서만 허용한 미리보기 링크다. */
type BoardProps = { publicNo?: number; canPreview?: boolean; restore: boolean };

/** 다른 탭의 로그인과 로그아웃도 감지한다. 쿠키가 없으면 회원 API를 호출하지 않는다. */
export function LiveBoard({ restore, ...props }: BoardProps) {
  const [visit, setVisit] = useState(0);
  // Next.js가 이전 경로를 숨겨 둔 사이의 세션으로 목록을 먼저 읽지 않는다.
  // 검색 조건은 URL에서 복원하고, 복귀 시에는 인증이 끝난 뒤에만 회원용 요청을 보낸다.
  useLayoutEffect(() => {
    return () => {
      if (restore) setVisit((n) => n + 1);
    };
  }, [restore]);
  return (
    <WebSession
      key={visit}
      restore={restore}
      guest={<CurrentBoard {...props} user={null} />}
    >
      <MemberBoard {...props} />
    </WebSession>
  );
}

/** 인증된 조회 중 세션이 만료되면 강사 조건과 필터를 함께 제거한다. */
function MemberBoard(props: Omit<BoardProps, "restore">) {
  const user = useWebMember();
  const sessionError = useSessionError();
  return (
    <CurrentBoard
      key={user?.role}
      {...props}
      user={user}
      sessionError={sessionError}
    />
  );
}

/** 확인된 사용자와 해당 세션의 오류 처리만 실제 API 요청에 사용한다. */
type Viewer = {
  user: WebMember | null;
  sessionError?: (error: unknown) => boolean;
};

/** 화면용 검색어와 정렬은 서버 검색에서 제외하고 상세 및 로그인에서 돌아올 경로에는 보존한다. */
function CurrentBoard({
  user,
  sessionError,
  publicNo,
  canPreview,
}: Omit<BoardProps, "restore"> & Viewer) {
  const params = useSearchParams();
  const permitted = boardSearch(user, Object.fromEntries(params));
  const query = permitted.toString();
  const role =
    user?.role === "INSTRUCTOR" ? "instructor" : user ? "owner" : "guest";
  const q = role === "instructor" ? params.get("q")?.slice(0, 60) : "";
  if (q) permitted.set("q", q);
  if (params.get("sort") === "deadline") permitted.set("sort", "deadline");
  const suffix = permitted.size ? "?" + permitted : "";
  const path = (publicNo ? "/jobs/BT-" + publicNo : "/jobs") + suffix;
  const read = useMemo(
    () =>
      publicNo
        ? (signal: AbortSignal) => getPublicJob(user, publicNo, signal)
        : null,
    [user, publicNo],
  );
  const detail = useBoardRead(read, user ? "session" : "visible", sessionError);
  if (detail.error === "missing") return <JobNotFound />;
  return (
    <>
      {canPreview && !user && (
        <aside className="board-demo-logins justify-center">
          <Link
            className="svc-btn outline"
            href="/jobs?mode=preview"
            prefetch={false}
          >
            예시 공고 미리보기
          </Link>
        </aside>
      )}
      <BoardHeader role={role} path={path} />
      {publicNo ? (
        detail.data ? (
          <PublicJobDetail
            role={role}
            job={detail.data}
            back={"/jobs" + suffix}
          />
        ) : (
          <main className="jb-inner jb-detail">
            <BoardPending failed={!!detail.error} retry={detail.retry} />
          </main>
        )
      ) : (
        <Listings
          user={user}
          sessionError={sessionError}
          query={query}
          params={permitted}
        />
      )}
    </>
  );
}

/** 필터가 바뀌면 이전 요청을 취소한다. 지역 조회 오류는 공고 조회와 독립적으로 복구한다. */
function Listings({
  user,
  sessionError,
  query,
  params,
}: Viewer & { query: string; params: URLSearchParams }) {
  const read = useCallback(
    (signal: AbortSignal) =>
      listPublicJobs(
        user,
        Object.fromEntries(new URLSearchParams(query)),
        signal,
      ),
    [user, query],
  );
  const page = useBoardRead(read, user ? "session" : "visible", sessionError);
  const full = user?.role === "INSTRUCTOR";
  const readRegions = useMemo(
    () =>
      user?.role === "INSTRUCTOR"
        ? (signal: AbortSignal) => listRegions(user, boardDistrict, signal)
        : null,
    [user],
  );
  const regions = useBoardRead(
    full && params.has("districtId") ? readRegions : null,
    "manual",
    sessionError,
  );
  return (
    <LiveJobList
      full={full}
      params={params}
      page={page.data}
      pending={<BoardPending failed={!!page.error} retry={page.retry} />}
      regions={regions.data}
      regionRetry={regions.error ? regions.retry : undefined}
    />
  );
}
