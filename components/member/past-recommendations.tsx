"use client";

import Link from "next/link";
import { useState } from "react";
import { results, resultStates } from "@/app/_lib/api/hiring";
import { appendPage } from "@/app/_lib/api/member-data";
import { matchNumber } from "@/app/_lib/api/recommendations";
import type { WebMember } from "@/app/_lib/api/session";
import { ActionMessage, MemberWorkspace, useMemberAction } from "./workspace";

/** 현재 회원에게 허용된 면접 결과 중 확정된 건만 보여 준다. 추천 만료·거절 여부는 추론하지 않는다. */
export function PastRecommendations() {
  return (
    <MemberWorkspace
      title="지난 추천"
      description="현재는 면접 후 채용 또는 미채용으로 결정된 매칭만 확인할 수 있어요."
      controls={
        <nav className="member-actions" aria-label="추천 구분">
          <Link className="svc-btn outline" href="/proposals" prefetch={false}>
            진행 중인 추천
          </Link>
          <Link
            className="svc-btn outline"
            href="/interviews?tab=results"
            prefetch={false}
          >
            전체 면접 결과
          </Link>
        </nav>
      }
      load={results}
    >
      {(user, data) => <History user={user} initial={data} />}
    </MemberWorkspace>
  );
}

/** 페이지에 미결정 기록만 있어도 다음 커서를 유지하고 사용자 요청이 있을 때만 더 읽는다. */
function History({
  user,
  initial,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof results>>;
}) {
  const [page, setPage] = useState(initial);
  const action = useMemberAction();
  const records = page.items.filter(
    (row) => row.status === "HIRED" || row.status === "NOT_HIRED",
  );
  const cursor = page.nextCursor;
  return (
    <section className="member-stack" aria-label="결과가 확정된 매칭">
      {!records.length && (
        <p className="cf-card" role="status">
          {cursor
            ? "지금까지 불러온 기록에 확정된 결과가 없어요. 이전 기록을 더 확인해 보세요."
            : "아직 결과가 확정된 매칭이 없어요."}
        </p>
      )}
      {records.map((row) => (
        <article className="cf-card member-row" key={row.id}>
          <h2>{matchNumber(user, row.matchNo)}</h2>
          <span className="member-badge">{resultStates[row.status]}</span>
          <Link
            className="svc-btn outline"
            prefetch={false}
            href={"/interviews?result=" + row.id}
            aria-label={matchNumber(user, row.matchNo) + " 면접 결과 보기"}
          >
            면접 결과 보기
          </Link>
        </article>
      ))}
      {cursor && (
        <button
          className="svc-btn outline"
          type="button"
          disabled={action.busy}
          onClick={() =>
            action.run(
              (s) => results(user, s, cursor),
              (next) => setPage(appendPage(page, next)),
            )
          }
        >
          이전 기록 더 보기
        </button>
      )}
      <ActionMessage action={action} />
    </section>
  );
}
