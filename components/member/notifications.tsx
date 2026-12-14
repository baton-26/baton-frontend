"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  FileText,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { readMemberNotices } from "@/app/notifications/_lib/actions";
import type { MemberNotice } from "./notification-types";
import { announceNoticeChange } from "./notification-bell";
import { Action, Heading } from "./ui";

const icons = {
  file: FileText,
  clock: Clock3,
  calendar: CalendarDays,
  account: UserRound,
  confirmed: ShieldCheck,
};
const filters = {
  전체: "",
  "읽지 않음": "unread",
  추천: "recommendation",
  면접: "interview",
  계정: "account",
} as const;
type Filter = keyof typeof filters;
const tabs = Object.keys(filters) as Filter[];
const day = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
});
const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 서버의 발송 순서와 날짜를 유지하면서 실제 알림을 열 때에만 읽음으로 바꾼다. */
export function Notifications({
  items,
  initialFilter = "",
}: {
  items: MemberNotice[];
  initialFilter?: string;
}) {
  const query = useSearchParams();
  const current =
    query.get("tab") ??
    (query.get("state") === "result-reminder" ? initialFilter : "");
  const tab = tabs.find((label) => filters[label] === current) ?? "전체";
  /** 공개 가능한 분류만 주소에 남겨 새로고침·뒤로 가기에서도 선택을 유지한다. */
  function setTab(label: Filter) {
    const url = new URL(window.location.href);
    url.searchParams.delete("state");
    if (filters[label]) url.searchParams.set("tab", filters[label]);
    else url.searchParams.delete("tab");
    window.history.pushState(null, "", url.pathname + url.search);
  }
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const unread = items.filter((item) => !item.read).length;
  const groups = new Map<string, MemberNotice[]>();
  for (const item of items) {
    if (tab !== "전체" && (tab === "읽지 않음" ? item.read : item.kind !== tab))
      continue;
    const key = dayKey.format(new Date(item.sentAt));
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  /** 요청이 실패하면 현재 목록과 필터를 유지해 같은 동작을 다시 실행할 수 있게 한다. */
  async function mark(id: string | null) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const saved = await readMemberNotices(id);
      if (!saved) throw new Error();
      announceNoticeChange();
      if (saved.href) router.push(saved.href);
      else router.refresh();
    } catch {
      setError("알림을 확인하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Heading
        eyebrow="알림"
        title="알림함"
        description="추천, 일정, 계정 상태의 다음 행동을 놓치지 않도록 알려드려요."
        action={
          <Action
            variant="outline"
            disabled={pending || !unread}
            onClick={() => void mark(null)}
          >
            모두 읽음 처리
          </Action>
        }
      />
      <div className="svc2-tabs" role="group" aria-label="알림 필터">
        {tabs.map((label) => (
          <button
            type="button"
            key={label}
            aria-pressed={tab === label}
            className={tab === label ? "active" : ""}
            onClick={() => setTab(label)}
          >
            {label}
            {label === "읽지 않음" && (
              <span className="svc2-count">{unread}</span>
            )}
          </button>
        ))}
      </div>
      {error && (
        <p className="svc-save-feedback" role="alert">
          {error}
        </p>
      )}
      {!groups.size && (
        <div className="svc-panel svc2-empty" role="status">
          <h2>표시할 알림이 없어요</h2>
        </div>
      )}
      {Array.from(groups, ([key, notices]) => (
        <section className="svc2-notification-group" key={key}>
          <h2>{day.format(new Date(notices[0].sentAt))}</h2>
          {notices.map((n) => {
            const Icon = icons[n.icon];
            return (
              <Link
                href={n.href}
                key={n.id}
                prefetch={false}
                onNavigate={(event) => {
                  event.preventDefault();
                  void mark(n.id);
                }}
                className={
                  "svc-panel svc2-notice-row " + (n.read ? "read" : "unread")
                }
                aria-busy={pending}
              >
                <span className="svc2-notice-icon">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="svc2-notice-copy">
                  <span>
                    <b>{n.title}</b>
                    {!n.read && <i aria-label="읽지 않음" />}
                  </span>
                  <small>{n.summary}</small>
                  <small>
                    {n.kind} ·{" "}
                    <time dateTime={n.sentAt}>
                      {clock.format(new Date(n.sentAt))}
                    </time>
                  </small>
                </span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            );
          })}
        </section>
      ))}
    </>
  );
}
