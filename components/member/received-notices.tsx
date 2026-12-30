"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { appendPage } from "@/app/_lib/api/member-data";
import {
  receivedNotices,
  noticeSubject,
  type Subject,
} from "@/app/_lib/api/operator-notes";
import type { WebMember } from "@/app/_lib/api/session";
import { useMemberAction, ActionMessage, MemberWorkspace } from "./workspace";

/** 알림 읽음과 분리하여 수신 기록만 추가 조회한다. */
function Messages({
  user,
  initial,
  subject,
}: {
  user: WebMember;
  initial: Awaited<ReturnType<typeof receivedNotices>>;
  subject: Subject | null;
}) {
  const [page, setPage] = useState(initial),
    action = useMemberAction(),
    cursor = page.nextCursor;
  return (
    <>
      {!page.items.length && (
        <p className="cf-card">받은 운영 안내가 없어요.</p>
      )}
      {page.items.map((row) => (
        <article className="cf-card member-stack" key={row.id}>
          <strong>{row.at}</strong>
          <p style={{ whiteSpace: "pre-wrap" }}>{row.message}</p>
        </article>
      ))}
      <ActionMessage action={action} />
      {cursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run(
              (s) => receivedNotices(user, subject, s, cursor),
              (next) => setPage(appendPage(page, next)),
            )
          }
        >
          이전 안내 더 보기
        </button>
      )}
    </>
  );
}
/** 수신 대상이 바뀌면 이전 안내를 즉시 제거한다. */
export function ReceivedNotices() {
  const query = useSearchParams().toString(),
    subject = noticeSubject(new URLSearchParams(query));
  const load = useCallback(
    (user: WebMember, signal: AbortSignal) =>
      receivedNotices(user, noticeSubject(new URLSearchParams(query)), signal),
    [query],
  );
  return (
    <MemberWorkspace
      key={query}
      title="운영 안내"
      description="이 건에 대해 내가 받은 안내만 최근 순으로 표시해요."
      controls={
        <Link href="/notifications" prefetch={false}>
          ← 알림함으로
        </Link>
      }
      load={load}
    >
      {(user, initial) => (
        <Messages user={user} subject={subject} initial={initial} />
      )}
    </MemberWorkspace>
  );
}
