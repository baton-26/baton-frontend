"use client";
import { usePreviewValue } from "../preview-storage";

import Image from "next/image";
import { MobileMenuDrawer } from "../mobile-menu-drawer";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CircleHelp,
  FileText,
  House,
  Settings,
  UserRound,
} from "lucide-react";

/** 역할을 유지하는 회원 화면 링크를 만든다. */
export const roleUrl = (path: string, role: string, query = "") =>
  `${path}?role=${role}${query}`;
/** 화면 이동과 폼 동작에 같은 버튼 스타일을 적용한다. */
export const Action = ({
  children,
  href,
  variant = "primary",
  onClick,
  disabled = false,
  className = "",
  ...props
}: React.ComponentProps<"button"> & {
  children: React.ReactNode;
  href?: string;
  variant?: "primary" | "outline" | "quiet";
}) =>
  href ? (
    <Link
      className={`svc-btn ${variant} ${className}`}
      aria-disabled={disabled || undefined}
      href={href}
      tabIndex={disabled ? -1 : undefined}
      onClick={disabled ? (event) => event.preventDefault() : undefined}
    >
      {children}
    </Link>
  ) : (
    <button
      type="button"
      className={`svc-btn ${variant} ${className}`}
      onClick={onClick}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
/** 사이드바에 바톤 홈 링크를 표시한다. */
const BrandMark = () => (
  <Link href="/" className="svc-brand">
    <span className="svc-brand-icon">
      <Image
        src="/brand/baton-approved-icon.jpeg"
        width={40}
        height={40}
        alt=""
      />
    </span>
    <b>바톤</b>
  </Link>
);
const navItems = [
  { label: "홈", href: "/instructor", icon: House },
  { label: "공고 둘러보기", href: "/jobs", icon: FileText },
  { label: "추천 공고함", href: "/proposals?role=instructor", icon: FileText },
  { label: "내 프로필", href: "/instructor/profile", icon: UserRound },
  { label: "내 계정", href: "/account?role=instructor", icon: Settings },
];
/** 회원 역할에 맞는 메뉴와 알림 바로가기를 감싼다. */
export function InstructorFrame({
  children,
  current,
  role,
  screenTitle,
}: {
  children: React.ReactNode;
  current: string;
  role: string;
  screenTitle?: string;
}) {
  const owner = role === "owner";
  const items = owner
    ? [
        { label: "홈 · 내 구인", href: "/owner", icon: House },
        { label: "추천함", href: "/proposals?role=owner", icon: FileText },
        { label: "학원 정보", href: "/owner/academy", icon: House },
        { label: "내 계정", href: "/account?role=owner", icon: Settings },
      ]
    : navItems;
  const read = (
    usePreviewValue("baton:preview:notifications:" + role) ?? "n3,n4"
  ).split(",");
  const unread = ["n1", "n2", "n3", "n4"].some((id) => !read.includes(id));
  const accountName = owner ? "원장" : "강사";
  return (
    <div className="svc-app svc2-app">
      <aside className="svc-sidebar svc2-sidebar">
        <BrandMark />
        <div className="svc-side-label">
          {owner ? "원장님 메뉴" : "강사님 메뉴"}
        </div>
        <nav aria-label={owner ? "원장 메뉴" : "강사 메뉴"}>
          {items.map(({ label, href, icon: Icon }) => (
            <Link
              key={label}
              href={href}
              aria-current={current === label ? "page" : undefined}
              className={current === label ? "is-active" : ""}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="svc-side-help">
          <CircleHelp size={18} />
          <b>도움이 필요하신가요?</b>
          <small>추천 응답부터 면접까지 차근차근 안내해 드려요.</small>
          <Link href={`/guide?role=${role}`}>
            이용 안내 보기 <ArrowRight size={14} />
          </Link>
        </div>
        <div className="svc-side-user">
          <span className="svc-avatar">{owner ? "한" : "이"}</span>
          <span>
            <b>{accountName}</b>
            <small>{owner ? "원장 계정" : "강사 계정"}</small>
          </span>
        </div>
      </aside>
      <div className="svc-main">
        <header className="svc-topbar">
          <MobileMenuDrawer
            items={items}
            current={current}
            title={owner ? "원장 메뉴" : "강사 메뉴"}
          />
          <div
            className={screenTitle ? "svc-crumb interview-crumb" : "svc-crumb"}
          >
            <span>{owner ? "원장 서비스" : "강사 서비스"}</span>
            <span>/</span>
            <b>{screenTitle ?? accountName + (owner ? "" : "님")}</b>
          </div>
          <div>
            <Link
              href={`/notifications?role=${role}`}
              className="svc-icon-btn"
              aria-label="알림"
              aria-current={current === "알림" ? "page" : undefined}
            >
              <Bell size={19} />
              {unread && <i />}
            </Link>
            <span className="svc-top-user">
              {accountName}
              {owner ? " 원장님" : "님"}
            </span>
            <span className="svc-avatar small">{owner ? "한" : "이"}</span>
          </div>
        </header>
        <main className="svc-content">{children}</main>
      </div>
    </div>
  );
}
/** 각 업무 화면의 제목과 현재 상태를 표시한다. */
export function Heading({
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
        {eyebrow && <div className="svc-label">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
/** 상태를 색과 텍스트로 함께 표시한다. */
export function Pill({
  children,
  tone = "blue",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <span className={`svc-status ${tone}`}>
      <span />
      {children}
    </span>
  );
}
