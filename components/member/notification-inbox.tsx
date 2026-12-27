"use client";
import Link from "next/link";
import { use, useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  inbox,
  readAll,
  readNotice,
  unreadCount,
  tabOf,
  filters,
  type Tab,
  type InboxPage,
} from "@/app/_lib/api/notifications";
import type { WebMember } from "@/app/_lib/api/session";
import { moment } from "@/app/_lib/api/interviews";
import { ActionMessage, MemberWorkspace, useMemberAction } from "./workspace";
import { ConfirmationDialog } from "./confirmation-dialog";
import "./notification-inbox.css";

/** 실제 회원 알림은 주소의 탭이 바뀔 때마다 첫 페이지부터 읽는다. */
export function NotificationInbox({
  search,
}: {
  search: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tab = tabOf(use(search).tab);
  const load = useCallback(
    async (user: WebMember, signal: AbortSignal) => {
      const [page, count] = await Promise.all([
        inbox(user, signal, tab),
        unreadCount(user, signal),
      ]);
      return { page, count };
    },
    [tab],
  );
  return (
    <MemberWorkspace
      key={tab}
      title="알림함"
      description="추천과 면접 일정, 계정 소식을 확인하세요."
      load={load}
      showInbox={false}
    >
      {(user, initial) => <Notices user={user} tab={tab} initial={initial} />}
    </MemberWorkspace>
  );
}

/** 서버에서 다시 조회할 때까지 읽지 않은 탭과 표시 건수를 함께 갱신한다. */
function Notices({
  user,
  tab,
  initial,
}: {
  user: WebMember;
  tab: Tab;
  initial: { page: InboxPage; count: number };
}) {
  const router = useRouter();
  const [page, setPage] = useState(initial.page);
  const [count, setCount] = useState(initial.count);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState("");
  const action = useMemberAction();
  /** 이미 읽었던 알림을 열어도 전체 건수를 다시 줄이지 않는다. */
  function open(item: InboxPage["items"][number]) {
    setNotice("");
    action.run(
      (signal) => readNotice(user, item.id, signal),
      (href) => {
        if (!item.read) setCount((n) => Math.max(0, n - 1));
        setPage({
          ...page,
          items:
            tab === "unread"
              ? page.items.filter((row) => row.id !== item.id)
              : page.items.map((row) =>
                  row.id === item.id ? { ...row, read: true } : row,
                ),
        });
        if (href) router.push(href);
        else setNotice("알림을 확인했어요. 연결된 화면이 없어요.");
      },
    );
  }
  /** 모든 탭의 알림을 읽음 처리하되 확인창을 닫으면 요청하지 않는다. */
  function all() {
    setConfirm(false);
    setNotice("");
    action.run(
      (signal) => readAll(user, signal),
      () => {
        setCount(0);
        setPage(
          tab === "unread"
            ? { items: [], nextCursor: null }
            : {
                ...page,
                items: page.items.map((row) => ({ ...row, read: true })),
              },
        );
        setNotice("모든 알림을 읽었어요.");
      },
    );
  }
  return (
    <>
      <div className="member-row">
        <strong aria-live="polite">전체 안 읽은 알림 {count}건</strong>
        <div className="member-actions">
          <Link
            className="svc-btn outline"
            href="/account?state=alerts"
            prefetch={false}
          >
            알림 설정
          </Link>
          <button
            className="svc-btn outline"
            disabled={!count || action.busy}
            onClick={() => setConfirm(true)}
          >
            모두 읽기
          </button>
        </div>
      </div>
      <nav className="member-actions" aria-label="알림 분류">
        {Object.entries(filters).map(([key, title]) => (
          <Link
            key={key}
            prefetch={false}
            className="member-chip"
            aria-current={tab === key ? "page" : undefined}
            href={
              key === "all" ? "/notifications" : "/notifications?tab=" + key
            }
          >
            {title}
          </Link>
        ))}
      </nav>
      <ActionMessage action={action} />
      {notice && <p role="status">{notice}</p>}
      <section aria-label="알림 목록" className="notice-items">
        {!page.items.length && !page.nextCursor && (
          <p className="cf-card">
            {tab === "unread"
              ? "안 읽은 알림이 없어요."
              : tab === "all"
                ? "아직 알림이 없어요."
                : "해당하는 알림이 없어요."}
          </p>
        )}
        {page.items.map((item) => (
          <button
            key={item.id}
            className="notice-entry"
            data-read={item.read}
            disabled={action.busy}
            onClick={() => open(item)}
          >
            <span className="member-badge">
              {filters[tabOf(item.category.toLowerCase())]}
            </span>
            <span className="notice-copy">
              <strong>
                {!item.read && <small>안 읽음 </small>}
                {item.title}
              </strong>
              <span>{item.summary}</span>
            </span>
            <time dateTime={item.createdAt}>{moment(item.createdAt)}</time>
            <ChevronRight size={18} aria-hidden />
          </button>
        ))}
      </section>
      {page.nextCursor && (
        <button
          className="svc-btn outline"
          disabled={action.busy}
          onClick={() =>
            action.run((signal) => inbox(user, signal, tab, page), setPage)
          }
        >
          알림 더 보기
        </button>
      )}
      {confirm && (
        <ConfirmationDialog
          title="모두 읽음으로 바꿀까요?"
          confirmLabel="모두 읽기"
          onConfirm={all}
          onClose={() => setConfirm(false)}
        >
          <p>현재 분류뿐 아니라 모든 분류의 알림을 읽음으로 표시해요.</p>
        </ConfirmationDialog>
      )}
    </>
  );
}
