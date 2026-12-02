"use client";
import { usePreviewValue, writePreviewValue } from "../preview-storage";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Action, Heading } from "./ui";

/** 역할별 예시 알림을 분류하고 읽음 상태를 관리한다. */
export function Notifications({ role }: { role: string }) {
  const [tab, setTab] = useState("전체");
  const readKey = "baton:preview:notifications:" + role;
  const read = (usePreviewValue(readKey) ?? "n3,n4").split(",");
  const notifications = [
    {
      id: "n1",
      group: "오늘 · 12월 1일",
      kind: "제안",
      title:
        role === "owner"
          ? "강사 1042님이 면접 의사를 밝혔어요"
          : "새로운 비공개 제안이 도착했어요",
      summary: "중등 수학 정규 강사 · 제안 금액 확인",
      time: "오전 10:42",
      href: "/matches/match-101?role=" + role,
      icon: FileText,
    },
    {
      id: "n2",
      group: "오늘 · 12월 1일",
      kind: "면접",
      title:
        role === "owner"
          ? "면접 후보 시간을 확인해 주세요"
          : "면접 후보 시간을 선택해 주세요",
      summary: "중등 수학 정규 강사 · 후보 시간 3개",
      time: "오전 09:15",
      href: "/matches/match-101/schedule?role=" + role,
      icon: CalendarDays,
    },
    {
      id: "n3",
      group: "이전 · 11월 30일",
      kind: "계정",
      title:
        role === "owner"
          ? "학원 정보 확인이 필요해요"
          : "프로필 확인이 필요해요",
      summary:
        role === "owner"
          ? "학원 주소와 담당자 정보를 확인해 주세요."
          : "시작 가능일을 입력하면 프로필이 더 정확해져요.",
      time: "오후 4:20",
      href: role === "owner" ? "/owner/academy" : "/instructor/profile",
      icon: UserRound,
    },
    {
      id: "n4",
      group: "이전 · 11월 29일",
      kind: "면접",
      title: "면접 일정이 확정됐어요",
      summary: "양측 공개 동의 후 면접 정보를 확인할 수 있어요.",
      time: "오전 11:02",
      href: "/matches/match-101/disclosure?role=" + role,
      icon: ShieldCheck,
    },
  ];
  const shown = notifications.filter(
    (n) =>
      tab === "전체" ||
      (tab === "읽지 않음" ? !read.includes(n.id) : n.kind === tab),
  );
  /** 읽음 상태를 먼저 반영한 뒤 알림의 목적지로 이동한다. */
  function mark(id: string) {
    if (!read.includes(id)) writePreviewValue(readKey, [...read, id].join(","));
  }
  return (
    <>
      <Heading
        eyebrow="알림"
        title="알림함"
        description="제안, 일정, 계정 상태의 다음 행동을 놓치지 않도록 알려드려요."
        action={
          <Action
            variant="outline"
            disabled={notifications.every((n) => read.includes(n.id))}
            onClick={() =>
              writePreviewValue(
                readKey,
                notifications.map((n) => n.id).join(","),
              )
            }
          >
            모두 읽음 처리
          </Action>
        }
      />
      <div className="svc2-tabs">
        {["전체", "읽지 않음", "제안", "면접", "계정"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
            {t === "읽지 않음" && (
              <span className="svc2-count">
                {notifications.filter((n) => !read.includes(n.id)).length}
              </span>
            )}
          </button>
        ))}
      </div>
      {!shown.length && (
        <div className="svc-panel svc2-empty" role="status">
          <h2>표시할 알림이 없어요</h2>
        </div>
      )}
      {["오늘 · 12월 1일", "이전 · 11월 30일", "이전 · 11월 29일"].map(
        (group) => {
          const groupItems = shown.filter((n) => n.group === group);
          return groupItems.length ? (
            <section className="svc2-notification-group" key={group}>
              <h2>{group}</h2>
              {groupItems.map((n) => {
                const Icon = n.icon;
                return (
                  <Link
                    href={n.href}
                    key={n.id}
                    onClick={() => mark(n.id)}
                    className={`svc-panel svc2-notice-row ${read.includes(n.id) ? "read" : ""}`}
                  >
                    <span className="svc2-notice-icon">
                      <Icon size={19} />
                    </span>
                    <span className="svc2-notice-copy">
                      <span>
                        <b>{n.title}</b>
                        {!read.includes(n.id) && <i />}
                      </span>
                      <small>{n.summary}</small>
                      <small>
                        {n.kind} · {n.time}
                      </small>
                    </span>
                    <ArrowRight size={17} />
                  </Link>
                );
              })}
            </section>
          ) : null;
        },
      )}
    </>
  );
}
