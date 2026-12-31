"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Building2, CalendarDays, ClipboardCheck, FileText, Flag, House,
  Inbox, MailWarning, MessagesSquare, Scale, Settings, UserRound,
  type LucideIcon,
} from "lucide-react";
import { roleHome, type PrivatePath, type Role } from "@/app/_lib/access";
import type { WebMember } from "@/app/_lib/api/session";
import { MobileMenuDrawer } from "../mobile-menu-drawer";
import { BatonBrand } from "../site-footer";
import { NotificationLink } from "./notification-link";
import "./workspace.css";

/** 실제 회원용 경로와 공개 게시판만 메뉴에 사용한다. */
type MenuEntry = {
  href: PrivatePath | "/jobs";
  label: string;
  icon: LucideIcon;
};

const roleTitle = {
  OWNER: "원장 서비스",
  INSTRUCTOR: "강사 서비스",
  OPERATOR: "바톤 운영",
};

const account = { href: "/account", label: "내 계정", icon: Settings } as const;
const interviews = { href: "/interviews", label: "내 면접", icon: CalendarDays } as const;
const board = { href: "/jobs", label: "공고 둘러보기", icon: FileText } as const;

const menus: Record<Role, MenuEntry[]> = {
  OWNER: [
    { href: roleHome.OWNER, label: "홈 · 내 구인", icon: House },
    { href: "/proposals", label: "추천함", icon: Inbox },
    interviews,
    { href: "/owner/academy", label: "학원 정보", icon: Building2 },
    board,
    account,
  ],
  INSTRUCTOR: [
    { href: roleHome.INSTRUCTOR, label: "홈", icon: House },
    board,
    { href: "/proposals", label: "추천 공고함", icon: Inbox },
    interviews,
    { href: "/instructor/profile", label: "내 프로필", icon: UserRound },
    account,
  ],
  OPERATOR: [
    { href: roleHome.OPERATOR, label: "업무 현황", icon: House },
    { href: "/admin/verifications", label: "인증 검수", icon: ClipboardCheck },
    { href: "/admin/jobs", label: "모집 공고", icon: FileText },
    { href: "/admin/matches/search", label: "매칭 관리", icon: MessagesSquare },
    { href: "/admin/reports", label: "신고 관리", icon: Flag },
    { href: "/admin/matches", label: "채용 이의", icon: Scale },
    { href: "/admin/email-deliveries", label: "이메일 발송 실패", icon: MailWarning },
    account,
  ],
};

/** 상세 화면에서도 한 항목만 강조한다. 운영자의 채용 이의와 매칭 검색은 경로가 겹친다. */
function currentMenu(items: MenuEntry[], path: string) {
  if (path.startsWith("/matches/")) return "/proposals";
  if (path.startsWith("/admin/matches/")) return "/admin/matches/search";
  const exact = items.find(({ href }) => path === href);
  if (exact) return exact.href;
  // 예를 들어 /account/protection은 내 계정, /owner/jobs/new는 내 구인에 속한다.
  return items
    .filter(({ href }) => path.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

/** 역할별로 같은 경로를 데스크톱 사이드바와 모바일 메뉴에 제공한다. */
export function MemberFrame({
  user,
  title,
  description,
  showInbox = false,
  children,
}: {
  user: WebMember;
  title: string;
  description?: string;
  showInbox?: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const items = menus[user.role];
  const current = currentMenu(items, path);
  const role = roleTitle[user.role];
  const menuLabel = role + " 메뉴";

  return (
    <div className="member-workspace cf-form-page">
      <aside className="member-sidebar">
        <BatonBrand href="/" service />
        <nav aria-label={menuLabel}>
          <strong>{menuLabel}</strong>
          {items.map(({ href, icon: Icon, label }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              aria-current={current === href ? "page" : undefined}
            >
              <Icon size={19} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <header className="member-topbar">
        <MobileMenuDrawer
          title={menuLabel}
          items={items}
          current={items.find(({ href }) => href === current)?.label ?? ""}
        >
          {(close) => (
            <Link className="member-site-link" href="/" onClick={close} prefetch={false}>
              바톤 메인으로
            </Link>
          )}
        </MobileMenuDrawer>
        <Link className="member-home-link" href={roleHome[user.role]} prefetch={false}>
          {role}
        </Link>
        <span className="member-location">{title}</span>
        <div className="member-shortcuts">
          {showInbox && user.role !== "OPERATOR" && <NotificationLink user={user} />}
          <Link href="/account" aria-label="내 계정" prefetch={false}>
            <UserRound size={19} aria-hidden />
          </Link>
        </div>
      </header>
      <main className="member-content">
        <div className="member-heading">
          <span>{role}</span>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
