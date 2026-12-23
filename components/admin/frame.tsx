"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  FileCheck2,
  Users,
  ShieldAlert,
  ShieldCheck,
  Bell,
} from "lucide-react";
import { BatonBrand } from "../site-footer";
import { MobileMenuDrawer } from "../mobile-menu-drawer";
const adminNav = [
  { label: "업무 현황", href: "/admin", icon: House },
  {
    label: "인증 검수",
    href: "/admin/verifications/verification-101",
    icon: FileCheck2,
  },
  { label: "매칭 관리", href: "/admin/matches/match-101", icon: Users },
  { label: "채용 이의 확인", href: "/admin/matches", icon: ShieldCheck },
  { label: "신고·제재", href: "/admin/reports/report-101", icon: ShieldAlert },
];

/** 운영자 메뉴와 현재 업무를 모바일·데스크톱 내비게이션에 표시한다. */
export function AdminFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const current = path.startsWith("/admin/reports/")
    ? "신고·제재"
    : path.startsWith("/admin/matches/")
      ? "매칭 관리"
      : (adminNav.find((item) => item.href === path)?.label ?? "업무 현황");
  return (
    <div className="svc-app admin-shell">
      <aside className="svc-sidebar admin-sidebar">
        <BatonBrand href="/" service />
        <div className="svc-side-label">운영 도구</div>
        <nav aria-label="운영 메뉴">
          {adminNav.map(({ label, href, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              aria-current={current === label ? "page" : undefined}
              className={current === label ? "admin-nav-active" : ""}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="admin-side-note">
          <ShieldCheck size={17} />
          <span>
            <b>개인정보 보호</b>
            <small>운영자 변경 사항은 담당자 이력으로 남습니다.</small>
          </span>
        </div>
        <div className="svc-side-user">
          <span className="svc-avatar">김</span>
          <span>
            <b>김수민</b>
            <small>운영 담당자</small>
          </span>
        </div>
      </aside>
      <div className="svc-main">
        <header className="svc-topbar">
          <MobileMenuDrawer
            items={adminNav}
            current={current}
            title="운영자 메뉴"
          />
          <div className="svc-crumb">
            <span>바톤 운영</span>
            <span>/</span>
            <b>{current}</b>
          </div>
          <div>
            <Link
              href="/admin#queue"
              className="svc-icon-btn"
              aria-label="업무 알림"
            >
              <Bell size={19} />
              <i />
            </Link>
            <span className="svc-top-user">김수민 운영자</span>
            <span className="svc-avatar small">김</span>
          </div>
        </header>
        <main className="svc-content admin-content">{children}</main>
      </div>
    </div>
  );
}
