"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  House,
  Inbox,
  Settings,
  UserRound,
} from "lucide-react";
import { roleHome } from "@/app/_lib/access";
import type { MemberRole } from "./member-home";
import { NotificationBell } from "./member/notification-bell";
import { NotificationLink } from "./member/notification-link";
import { MobileMenuDrawer } from "./mobile-menu-drawer";
import { BatonBrand } from "./site-footer";
import { SessionView, useWebMember } from "./web-session";

/** 강사의 모바일 전체 메뉴는 기존 회원 화면과 같은 접근 가능한 대화상자를 사용한다. */
function InstructorMenu({ preview }: { preview: boolean }) {
  const query = preview ? "?role=instructor" : "";
  return (
    <MobileMenuDrawer
      title="강사 서비스 메뉴"
      current=""
      items={[
        { label: "홈", href: "/instructor", icon: House },
        { label: "공고 둘러보기", href: "/jobs", icon: FileText },
        { label: "추천 공고함", href: "/proposals" + query, icon: Inbox },
        ...(!preview
          ? [{ label: "내 면접", href: "/interviews", icon: CalendarDays }]
          : []),
        { label: "내 프로필", href: "/instructor/profile", icon: UserRound },
        { label: "내 계정", href: "/account" + query, icon: Settings },
      ]}
    />
  );
}

/** 서버가 확인한 회원과 개발용 미리보기의 알림 및 업무 경로를 구분한다. */
export function HomeNavigation({ memberRole }: { memberRole?: MemberRole }) {
  const user = useWebMember();
  const instructor = user?.role === "INSTRUCTOR" || memberRole === "instructor";
  const member = !!user || !!memberRole;
  const dashboard = user
    ? roleHome[user.role]
    : instructor
      ? "/instructor"
      : "/owner";

  return (
    <header className="bh-header">
      <nav className="bh-wrap bh-nav" aria-label="주요 메뉴">
        <BatonBrand href="#top" />
        <Link href="/jobs" prefetch={false}>
          <span className="bh-wide">공고 둘러보기</span>
          <span className="bh-small">공고 보기</span>
        </Link>
        <Link className="bh-wide" href="/guide?role=owner">
          원장님 안내
        </Link>
        <Link className="bh-wide" href="/guide?role=instructor">
          강사님 안내
        </Link>
        {member ? (
          <div className="bh-shortcuts">
            {user && user.role !== "OPERATOR" && (
              <NotificationLink user={user} />
            )}
            {memberRole && <NotificationBell role={memberRole} home />}
            <Link
              className={instructor ? "bh-wide" : "bh-account"}
              href={memberRole ? "/account?role=" + memberRole : "/account"}
              aria-label="내 계정"
              prefetch={false}
            >
              <span className="bh-wide">내 계정</span>
              {!instructor && (
                <UserRound className="bh-small" size={22} aria-hidden />
              )}
            </Link>
            <Link className="svc-btn primary" href={dashboard} prefetch={false}>
              <House className="bh-wide" size={17} aria-hidden />내 홈
            </Link>
            {instructor && <InstructorMenu preview={!!memberRole} />}
          </div>
        ) : (
          <SessionView
            guest={
              <Link
                className="svc-btn primary bh-login"
                href="/auth"
                prefetch={false}
              >
                로그인
                <ArrowRight size={17} className="bh-wide" aria-hidden />
              </Link>
            }
          />
        )}
      </nav>
    </header>
  );
}
