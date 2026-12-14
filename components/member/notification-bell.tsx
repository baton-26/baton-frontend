"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import type { MatchRole } from "./recommendations";

const changed = "baton:notices-changed";

/** 현재 탭과 같은 브라우저의 다른 탭에 건수 재조회만 요청한다. */
export function announceNoticeChange() {
  window.dispatchEvent(new Event(changed));
  try {
    localStorage.setItem(changed, crypto.randomUUID());
  } catch {
    /* 현재 탭의 갱신은 이미 요청했다. */
  }
}

/** 헤더에서 로그인한 회원의 읽지 않은 알림만 표시한다. 조회 실패 시 마지막 건수를 재사용하지 않는다. */
export function NotificationBell({
  role,
  home = false,
  current = false,
}: {
  role: MatchRole;
  home?: boolean;
  current?: boolean;
}) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let pending: AbortController | undefined;
    /** 탭에 돌아오거나 읽음 상태가 바뀌면 현재 세션으로 건수를 다시 조회한다. */
    async function refresh() {
      pending?.abort();
      const request = new AbortController();
      pending = request;
      try {
        const response = await fetch("/notifications/unread", {
          cache: "no-store",
          signal: request.signal,
        });
        const next = response.ok ? (await response.json()).count : 0;
        if (!request.signal.aborted) setCount(next);
      } catch {
        if (!request.signal.aborted) setCount(0);
      }
    }
    /** 회원과 알림 관련 변경만 처리한다. */
    function storage(event: StorageEvent) {
      if (
        [
          changed,
          "baton:board-session-change",
          "baton:match-response-change",
        ].includes(event.key ?? "")
      )
        void refresh();
    }
    void refresh();
    window.addEventListener(changed, refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", storage);
    return () => {
      pending?.abort();
      window.removeEventListener(changed, refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("storage", storage);
    };
  }, [role]);
  return (
    <Link
      href={"/notifications?role=" + role}
      prefetch={false}
      className={home ? "member-notification" : "svc-icon-btn"}
      aria-current={current ? "page" : undefined}
      aria-label={count ? "알림 · 읽지 않은 알림 " + count + "개" : "알림"}
    >
      <Bell size={19} aria-hidden="true" />
      {count > 0 && (home ? <span /> : <i />)}
    </Link>
  );
}
