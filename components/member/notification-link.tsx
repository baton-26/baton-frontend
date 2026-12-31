"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { unreadCount } from "@/app/_lib/api/notifications";
import type { WebMember } from "@/app/_lib/api/session";
import { useSessionError } from "../web-session";

/** 메뉴 건수 조회 실패는 다른 업무를 막지 않고 미확인 수를 0으로 표시하지 않는다. */
export function NotificationLink({ user }: { user: WebMember }) {
  const [count, setCount] = useState<number>();
  const handleError = useSessionError();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    unreadCount(user, signal).then(
      (value) => {
        if (!signal.aborted) setCount(value);
      },
      (error) => {
        if (!signal.aborted) handleError(error);
      },
    );
    return () => controller.abort();
  }, [user, handleError]);
  return (
    <Link href="/notifications" prefetch={false}>
      <Bell size={16} aria-hidden />
      <span className="member-inbox-label">알림함</span>
      {count !== undefined && count > 0 && (
        <span className="member-badge">{count}</span>
      )}
    </Link>
  );
}
