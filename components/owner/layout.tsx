"use client";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  House,
  Settings,
} from "lucide-react";
import { NotificationBell } from "../member/notification-bell";
import { AcademySwitcher } from "./academy-switcher";
import { MobileMenuDrawer } from "../mobile-menu-drawer";
import Link from "next/link";
import Image from "next/image";

/** 서비스 내부 경로를 링크로 연결한다. */
export const ServiceLink = ({
  href,
  children,
  className = "",
  ...props
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  "aria-label"?: string;
}) => (
  <Link className={className} href={href} {...props}>
    {children}
  </Link>
);
/** 이동과 실행 동작을 일관된 버튼 스타일로 표시한다. */
export const ActionButton = ({
  children,
  href,
  kind = "primary",
  onClick,
}: {
  children: React.ReactNode;
  href?: string;
  kind?: "primary" | "quiet" | "outline";
  onClick?: () => void;
}) =>
  href ? (
    <Link className={`svc-btn ${kind}`} href={href}>
      {children}
    </Link>
  ) : (
    <button className={`svc-btn ${kind}`} onClick={onClick} type="button">
      {children}
    </button>
  );
/** 홈으로 돌아가는 브랜드 마크를 표시한다. */
const Brand = () => (
  <Link href="/" className="svc-brand">
    <span className="svc-brand-icon">
      <Image
        src="/brand/baton-approved-icon.jpeg"
        alt=""
        width={32}
        height={32}
      />
    </span>
    <b>바톤</b>
  </Link>
);
const ownerNav = [
  { name: "홈 · 내 구인", href: "/owner", icon: House },
  { name: "추천함", href: "/proposals?role=owner", icon: ClipboardCheck },
  { name: "학원 정보", href: "/owner/academy", icon: House },
  { name: "내 계정", href: "/account?role=owner", icon: Settings },
];
const ownerMobileNav = [
  ...ownerNav.map(({ name, href, icon }) => ({ label: name, href, icon })),
  { label: "알림함", href: "/notifications?role=owner", icon: Bell },
];
/** 원장 화면에서 현재 활성화할 메뉴를 결정한다. */
function ownerMenuPath(path: string) {
  if (path === "/account") return "/account?role=owner";
  if (path === "/notifications") return undefined;
  if (path === "/owner/academy") return path;
  if (
    path === "/proposals" ||
    path.includes("/candidates") ||
    path.startsWith("/matches/")
  )
    return "/proposals?role=owner";
  return "/owner";
}
/** 원장 메뉴에서 현재 위치를 표시한다. */
function Sidebar({ path }: { path: string }) {
  const activePath = ownerMenuPath(path);
  return (
    <aside className="svc-sidebar">
      <Brand />
      <div className="svc-side-label">원장님 메뉴</div>
      <nav aria-label="원장 메뉴">
        {ownerNav.map(({ name, href, icon: Icon }) => (
          <ServiceLink
            key={href}
            href={href}
            aria-current={href === activePath ? "page" : undefined}
            className={href === activePath ? "is-active" : ""}
          >
            <Icon size={18} />
            {name}
          </ServiceLink>
        ))}
      </nav>
      <div className="svc-side-help">
        <CircleHelp size={18} />
        <b>도움이 필요하신가요?</b>
        <small>바톤 이용 방법과 자주 묻는 질문</small>
        <ServiceLink href="/guide?role=owner">
          이용 안내 보기 <ArrowRight size={14} />
        </ServiceLink>
      </div>
      <div className="svc-side-user">
        <span className="svc-avatar">한</span>
        <span>
          <b>내 학원</b>
          <small>원장 계정</small>
        </span>
        <ChevronDown size={16} />
      </div>
    </aside>
  );
}
/** 데스크톱 사이드바와 모바일 메뉴를 감싸는 원장 영역 레이아웃이다. */
export function AppFrame({
  children,
  path,
  state,
  screenTitle,
}: {
  children: React.ReactNode;
  path: string;
  state?: string;
  screenTitle?: string;
}) {
  const activePath = ownerMenuPath(path);
  const current =
    ownerNav.find((item) => item.href === activePath)?.name ??
    screenTitle ??
    "홈 · 내 구인";
  return (
    <div className="svc-app">
      <Sidebar path={path} />
      <div className="svc-main">
        <header className="svc-topbar oa-topbar">
          <MobileMenuDrawer
            items={ownerMobileNav}
            current={current}
            title="원장 메뉴"
          >
            {(close) => <AcademySwitcher onNavigate={close} />}
          </MobileMenuDrawer>
          {screenTitle && <b className="notice-mobile-title">{screenTitle}</b>}
          <div className="oa-switch-wrap">
            <span className="oa-crumb">원장 서비스　 /</span>
            <AcademySwitcher key={path + (state || "")} state={state} />
          </div>
          <div>
            <NotificationBell
              role="owner"
              current={path === "/notifications"}
            />
            <span className="svc-top-user">원장님</span>
            <span className="svc-avatar small">한</span>
          </div>
        </header>
        <main className="svc-content">{children}</main>
      </div>
    </div>
  );
}
/** 화면 제목 위에 현재 업무를 표시한다. */
export function Label({ children }: { children: React.ReactNode }) {
  return <div className="svc-label">{children}</div>;
}
/** 업무 진행 상태를 색상과 텍스트로 전달한다. */
export function Status({
  children,
  tone = "blue",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <span className={`svc-status ${tone}`}>
      <span /> {children}
    </span>
  );
}
/** 페이지 제목과 설명, 대표 동작을 묶는다. */
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="svc-page-heading">
      <div>
        {eyebrow && <Label>{eyebrow}</Label>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
