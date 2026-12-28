"use client";
import Link from "next/link";
import { use, useCallback } from "react";
import { listAcademies, listResults } from "@/app/_lib/api/academies";
import { outcomeLabel } from "@/app/_lib/api/academy-data";
import type { WebMember } from "@/app/_lib/api/session";
import type { Page } from "@/app/_lib/api/member-data";
import { isMemberId } from "../job-identifiers";
import { MemberWorkspace } from "../member/workspace";
import { submittedTime } from "../member/academy-snapshot";
import { AcademyRegistration } from "./academy-registration";

/** 요청한 회차를 찾으면 다음 페이지는 불러오지 않는다. */
async function* rows<T>(load: (cursor?: string) => Promise<Page<T>>) {
  let cursor: string | undefined;
  do {
    const page = await load(cursor);
    yield* page.items;
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
}

/** 검수 ID만 내려오는 알림에서 내 학원의 공개 이력만 조회하고 신청 사본은 열지 않는다. */
async function findOutcome(user: WebMember, signal: AbortSignal, id: string) {
  for await (const academy of rows((cursor) =>
    listAcademies(user, signal, cursor),
  )) {
    for await (const item of rows((cursor) =>
      listResults(user, academy.id, signal, cursor),
    )) {
      if (item.id === id)
        return { label: academy.alias || academy.name || "내 학원", item };
    }
  }
  return null;
}

/** 일반 학원 관리와 알림으로 들어온 검수 결과를 구분한다. */
export function AcademyNotice({
  search,
}: {
  search: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { verification } = use(search);
  const id =
    typeof verification === "string" && isMemberId(verification)
      ? verification
      : null;
  const load = useCallback(
    (user: WebMember, signal: AbortSignal) => findOutcome(user, signal, id!),
    [id],
  );
  if (!id) return <AcademyRegistration />;
  return (
    <MemberWorkspace
      key={id}
      load={load}
      title="학원 인증 결과"
      description="알림을 받은 신청 회차의 결과예요."
    >
      {(_, result) => (
        <section className="cf-card member-stack">
          {result ? (
            <>
              <h2>
                {result.label} · {outcomeLabel(result.item)}
              </h2>
              <p>{submittedTime(result.item.submittedAt)} 제출</p>
              {result.item.reason && <p>{result.item.reason}</p>}
            </>
          ) : (
            <p>확인할 수 없는 인증 결과예요.</p>
          )}
          <Link className="svc-btn outline" href="/owner/academy">
            학원 정보와 인증
          </Link>
        </section>
      )}
    </MemberWorkspace>
  );
}
