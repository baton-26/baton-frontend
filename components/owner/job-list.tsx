"use client";

import Link from "next/link";
import { useState } from "react";
import { listAllAcademies } from "@/app/_lib/api/academies";
import { countLabel } from "@/app/_lib/api/home";
import { jobStates, koreanTime, label, listJobs } from "@/app/_lib/api/jobs";
import { appendPage } from "@/app/_lib/api/member-data";
import type { WebMember } from "@/app/_lib/api/session";
import { MemberOverview } from "../member/home-overview";
import {
  ActionMessage,
  MemberWorkspace,
  useMemberAction,
} from "../member/workspace";

/** 원장 홈에서 목록과 학원 이름을 함께 준비한다. */
async function home(user: WebMember, signal: AbortSignal) {
  const [page, academies] = await Promise.all([
    listJobs(user, signal),
    listAllAcademies(user, signal),
  ]);
  // 필터나 더보기로 목록이 변할 때마다 공고별로 전체 학원을 다시 찾지 않는다.
  const names = new Map(
    academies.map((school) => [school.id, school.alias || school.name]),
  );
  return { page, names };
}

/** 실제 회원에게는 서버가 반환한 공고만 표시한다. */
export function JobList() {
  return (
    <MemberWorkspace
      title="내 구인 공고"
      description="초안을 이어 쓰거나 공고별 모집 상태를 관리하세요."
      load={home}
      controls={<MemberOverview />}
    >
      {(user, initial) => <Jobs user={user} initial={initial} />}
    </MemberWorkspace>
  );
}

/** 필터와 커서를 함께 적용해 서로 다른 상태의 결과가 섞이지 않도록 한다. */
function Jobs({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof home>>;
}) {
  const action = useMemberAction();
  const [view, setView] = useState<{
    source: typeof initial.page;
    page: typeof initial.page;
    status: string;
  }>();
  // 홈을 다시 조회하면 이전 목록에 적용한 필터·더보기 결과도 함께 만료한다.
  const { page, status } =
    view?.source === initial.page ? view : { page: initial.page, status: "" };
  /** 실패한 조회로 목록이나 현재 필터를 교체하지 않는다. */
  function load(next: string, cursor?: string) {
    action.run(
      (signal) => listJobs(user, signal, next, cursor),
      (result) => {
        setView({
          source: initial.page,
          page: cursor ? appendPage(page, result) : result,
          status: next,
        });
      },
    );
  }
  return (
    <>
      <nav className="member-actions">
        <Link className="svc-btn primary" href="/owner/jobs/new">
          구인 공고 작성
        </Link>
        <Link className="svc-btn outline" href="/owner/academy">
          학원 정보와 인증
        </Link>
        <Link className="svc-btn outline" href="/proposals">
          추천된 강사
        </Link>
        <Link className="svc-btn outline" href="/jobs">
          공고 둘러보기
        </Link>
      </nav>
      <fieldset disabled={action.busy} className="member-stack">
        <div className="member-actions">
          {Object.entries({ "": "전체", ...jobStates }).map(([s, name]) => (
            <button
              key={s}
              className="member-chip"
              aria-pressed={s === status}
              onClick={() => load(s)}
            >
              {name}
              {(s === "DRAFT" || s === "OPEN") &&
                " · " +
                  countLabel(
                    !status || status === s ? page : initial.page,
                    (row) => row.status === s,
                  )}
            </button>
          ))}
        </div>
        <ActionMessage action={action} />
        {!page.items.length && (
          <p className="cf-card">
            {status
              ? label(jobStates, status) + " 공고가 없어요."
              : "아직 작성한 공고가 없어요."}
          </p>
        )}
        {page.items.map((item) => {
          const school = initial.names.get(item.academyId);
          return (
            <article className="cf-card member-stack" key={item.id}>
              <div className="member-row">
                <strong>
                  BT-{item.publicNo} · {school || "내 학원"}
                </strong>
                <span className="member-badge">{jobStates[item.status]}</span>
              </div>
              <h2>
                <Link href={"/owner/jobs/" + item.id} prefetch={false}>
                  {item.title || "제목 없는 초안"}
                </Link>
              </h2>
              <div className="member-row">
                <span>
                  {item.closesAt
                    ? koreanTime(item.closesAt).replace("T", " ") + " 마감"
                    : "마감 미지정"}{" "}
                  · 게시판 공개 설정 {item.boardVisible ? "켜짐" : "꺼짐"}
                </span>
                <Link
                  className="svc-btn outline"
                  href={"/owner/jobs/" + item.id}
                  prefetch={false}
                >
                  {item.status === "DRAFT" ? "이어서 작성" : "상세 보기"}
                </Link>
              </div>
            </article>
          );
        })}
        {page.nextCursor && (
          <button
            className="svc-btn outline"
            onClick={() => load(status, page.nextCursor!)}
          >
            공고 더 보기
          </button>
        )}
      </fieldset>
    </>
  );
}
