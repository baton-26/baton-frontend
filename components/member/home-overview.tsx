"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, CalendarDays, ClipboardList, Inbox } from "lucide-react";
import { results, disputes } from "@/app/_lib/api/hiring";
import { interviews, when } from "@/app/_lib/api/interviews";
import { recommendations, matchNumber } from "@/app/_lib/api/recommendations";
import { reports } from "@/app/_lib/api/report-review";
import { countLabel, needsResult, upcoming } from "@/app/_lib/api/home";
import { getProfile } from "@/app/_lib/api/instructor-profile";
import type { WebMember } from "@/app/_lib/api/session";
import { useSessionError } from "../web-session";
import { MemberWorkspace } from "./workspace";
import "./home-overview.css";

/** 요약 한 영역의 조회 실패가 다른 업무나 목록을 막지 않도록 분리한다. */
function Summary<T>({
  user,
  title,
  href,
  load,
  children,
}: {
  user: WebMember;
  title: string;
  href: string;
  load: (user: WebMember, signal: AbortSignal) => Promise<T>;
  children: (data: T) => ReactNode;
}) {
  const handleError = useSessionError();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data: T } | null>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load(user, signal).then(
      (data) => {
        if (!signal.aborted) setResult({ data });
      },
      (error) => {
        if (!signal.aborted && !handleError(error)) setResult(null);
      },
    );
    return () => controller.abort();
  }, [user, load, attempt, handleError]);
  return (
    <section className="home-summary">
      <h2>
        <Link href={href} prefetch={false}>
          {title}
          <ArrowUpRight size={17} aria-hidden />
        </Link>
      </h2>
      {result === undefined ? (
        <p role="status">불러오는 중…</p>
      ) : result === null ? (
        <>
          <p role="alert">현황을 불러오지 못했어요.</p>
          <button
            className="svc-btn outline"
            onClick={() => {
              setResult(undefined);
              setAttempt((n) => n + 1);
            }}
          >
            다시 시도
          </button>
        </>
      ) : (
        children(result.data)
      )}
    </section>
  );
}

/** 회원용 추천에는 서버가 내린 순서, 내 의사와 공통 기한만 표시한다. */
function RecommendationPreview({
  user,
  page,
}: {
  user: WebMember;
  page: Awaited<ReturnType<typeof recommendations>>;
}) {
  return (
    <>
      <strong>
        <Inbox size={19} aria-hidden />
        응답 필요 {countLabel(page, (row) => !row.answered)}
      </strong>
      {page.items.length === 0 && <p>아직 받은 추천이 없어요.</p>}
      {page.items.slice(0, 2).map((row) => (
        <Link key={row.id} prefetch={false} href={"/matches/" + row.id}>
          <b>
            {matchNumber(user, row.matchNo)} · {row.subjects}
          </b>
          <span>{row.answered ? "응답 완료 · 결과 대기" : row.expires}</span>
        </Link>
      ))}
    </>
  );
}

/** 조회한 일정 중 가장 가까운 확정 면접과 조율 중인 면접을 분리한다. */
function InterviewPreview({
  user,
  page,
}: {
  user: WebMember;
  page: Awaited<ReturnType<typeof interviews>>;
}) {
  const [now] = useState(() => Date.now());
  const next = upcoming(page.items, now);
  const row = next[0] ?? page.items.find((item) => item.state === "SCHEDULING");
  return (
    <>
      <strong>
        <CalendarDays size={19} aria-hidden />
        조율 중 {countLabel(page, (item) => item.state === "SCHEDULING")}
      </strong>
      {row ? (
        <Link href={"/interviews?match=" + row.id} prefetch={false}>
          <b>
            {matchNumber(user, row.matchNo)} · {row.subjects}
          </b>
          <span>
            {row.state === "CONFIRMED" && row.selected
              ? when(row.selected)
              : "일정 조율하기"}
          </span>
        </Link>
      ) : (
        <p>
          {page.nextCursor
            ? "전체 일정을 확인해 주세요."
            : "예정된 면접이 없어요."}
        </p>
      )}
    </>
  );
}

/** 원장과 강사는 본인의 모든 매칭을 기준으로 다음 업무를 확인한다. */
export function MemberOverview({ user }: { user: WebMember }) {
  const role = user.role;
  if (role === "OPERATOR") return null;
  return (
    <div className="home-overview" key={user.id}>
      <Summary
        user={user}
        load={recommendations}
        title={role === "OWNER" ? "추천된 강사" : "추천 공고"}
        href="/proposals"
      >
        {(page) => <RecommendationPreview user={user} page={page} />}
      </Summary>
      <Summary
        user={user}
        load={interviews}
        title="면접 일정"
        href="/interviews"
      >
        {(page) => <InterviewPreview user={user} page={page} />}
      </Summary>
      <Summary
        user={user}
        load={results}
        title="면접·채용 결과"
        href="/interviews?tab=results"
      >
        {(page) => (
          <>
            <strong>
              <ClipboardList size={19} aria-hidden />
              {role === "OWNER" ? "기록 필요" : "확인 필요"}{" "}
              {countLabel(page, (item) => needsResult(role, item.status))}
            </strong>
            <p>
              {role === "OWNER"
                ? "면접을 마친 뒤 채용 결과를 기록해 주세요."
                : "채용 결과와 확인 기한을 살펴보세요."}
            </p>
          </>
        )}
      </Summary>
    </div>
  );
}

/** 실제 프로필 상태를 읽고 희망 조건을 편집할 수 있도록 연결한다. */
export function InstructorHome() {
  return (
    <MemberWorkspace
      title="내 추천 현황"
      description="추천 조건과 응답 기한을 확인하고 면접을 준비하세요."
      load={getProfile}
    >
      {(user, profile) => (
        <>
          <MemberOverview user={user} />
          <section className="cf-card member-row">
            <div>
              <h2>내 구직 상태</h2>
              <p className="cf-hint">
                {profile.searchStatus === "SEARCHING" ? "구직 중" : "구직 중지"}{" "}
                ·{" "}
                {profile.preferences.teaching.length
                  ? "저장한 희망 조건을 확인하세요."
                  : "프로필에 희망 조건을 등록해 주세요."}
              </p>
            </div>
            <Link href="/instructor/profile" className="svc-btn outline">
              내 프로필
            </Link>
          </section>
          <nav className="member-actions">
            <Link href="/proposals" className="svc-btn primary">
              추천 공고 보기
            </Link>
            <Link className="svc-btn outline" href="/jobs">
              공고 둘러보기 (준비 중)
            </Link>
            <Link href="/notifications" className="svc-btn outline">
              알림함 (준비 중)
            </Link>
          </nav>
        </>
      )}
    </MemberWorkspace>
  );
}

/** 열람 이력을 남기지 않는 운영 목록의 건수만 표시한다. */
export function OperatorOverview({
  user,
  queueLabel,
}: {
  user: WebMember;
  queueLabel: string;
}) {
  return (
    <div className="home-overview" key={user.id}>
      <section className="home-summary">
        <h2>학원 인증 검수</h2>
        <strong>{queueLabel}</strong>
        <p>아래 목록에서 신청서를 확인하세요.</p>
      </section>
      <Summary
        user={user}
        load={reports}
        title="신고 관리"
        href="/admin/reports"
      >
        {(page) => <strong>신규 신고 {countLabel(page)}</strong>}
      </Summary>
      <Summary
        user={user}
        load={disputes}
        title="채용 이의"
        href="/admin/matches"
      >
        {(page) => <strong>검토 대기 {countLabel(page)}</strong>}
      </Summary>
    </div>
  );
}
