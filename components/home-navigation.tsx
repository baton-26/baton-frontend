"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  House,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import { memberLinks, type MemberRole } from "./member-home";
import { signOutBoardExample } from "@/app/jobs/_lib/actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { NotificationBell } from "./member/notification-bell";
import { BatonBrand } from "./site-footer";
import { useWebMember } from "./web-session";

/** Expose account destinations in a keyboard-accessible disclosure, including local preview logout. */
function MemberHeaderActions({
  role,
  name,
}: {
  role: MemberRole;
  name?: string;
}) {
  const member = memberLinks(role, name);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    /** 계정 메뉴 밖을 누르면 메뉴를 닫는다. */
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    /** Escape를 누르면 계정 메뉴를 닫고 버튼으로 돌아간다. */
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  /** 게시판 예시 세션과 이 기기의 미리보기 역할을 함께 지우고 홈으로 이동한다. */
  async function logout() {
    await signOutBoardExample();
    announceBoardSessionChange();
    setOpen(false);
    window.location.replace("/");
  }

  return (
    <div className="member-header-actions">
      <Link className="member-home-shortcut" href={member.home}>
        내 홈 <ArrowRight size={14} />
      </Link>
      <NotificationBell role={role} home />
      <div
        className="member-account"
        ref={root}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node))
            setOpen(false);
        }}
      >
        <button
          type="button"
          className="member-account-trigger"
          ref={trigger}
          aria-label={`${member.name} 계정 메뉴`}
          aria-expanded={open}
          aria-controls={open ? "member-account-panel" : undefined}
          onClick={() => setOpen(!open)}
        >
          <span className="member-avatar">{member.name[0]}</span>
          <span className="member-account-name">
            {member.name}
            <small>{member.roleName}</small>
          </span>
          <ChevronDown size={15} />
        </button>
        {open && (
          <div id="member-account-panel" className="member-account-panel">
            <div className="member-account-intro">
              <b>{member.greeting}</b>
              <span>{member.roleName}으로 이용 중</span>
            </div>
            <Link href={member.home}>
              <House size={16} /> 내 홈
            </Link>
            <Link href={member.profile}>
              <Users size={16} /> {member.profileLabel}
            </Link>
            <Link href={`/account?role=${role}`}>
              <Settings size={16} /> 내 계정
            </Link>
            <button type="button" onClick={logout}>
              <LogOut size={16} /> 로그아웃
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Keep public navigation available while showing role-specific account actions after login. */
export function HomeNavigation({
  memberRole,
  name,
}: {
  memberRole?: MemberRole;
  name?: string;
}) {
  const webMember = useWebMember();
  const guideRole =
    webMember?.role === "INSTRUCTOR" ? "instructor" : (memberRole ?? "owner");
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // 메뉴가 열기 버튼보다 앞에 있어 첫 링크부터 키보드로 이동할 수 있게 한다.
    menu.current?.querySelector("a")?.focus();
    const mobile = window.matchMedia("(max-width: 680px)");
    /** 가로 화면에서 닫은 메뉴가 모바일로 돌아올 때 다시 열리지 않게 한다. */
    function close() {
      setOpen(false);
    }
    mobile.addEventListener("change", close);
    return () => mobile.removeEventListener("change", close);
  }, [open]);

  return (
    <header
      className="site-header"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <div className="header-inner">
        <BatonBrand href="#top" />
        <nav
          ref={menu}
          className={open ? "main-nav is-open" : "main-nav"}
          id="home-navigation"
          aria-label="주요 메뉴"
          onClick={() => setOpen(false)}
        >
          <Link href="/jobs" prefetch={false}>
            공고 둘러보기
          </Link>
          <Link href={"/guide?role=" + guideRole}>이용 방법</Link>
          <a href="#academy">학원 원장님</a>
          <a href="#teacher">강사님</a>
          <a href="#trust">안전한 연결</a>
          {!memberRole && !webMember && (
            <Link className="member-mobile-links" href="/auth" prefetch={false}>
              로그인 <ArrowRight size={15} />
            </Link>
          )}
          {memberRole && (
            <Link
              className="member-mobile-links"
              href={memberLinks(memberRole).home}
            >
              내 홈으로 이동 <ArrowRight size={15} />
            </Link>
          )}
        </nav>
        {webMember ? (
          <div className="header-actions">
            <Link
              className="button button-small button-primary"
              href="/account"
              prefetch={false}
            >
              내 계정
            </Link>
          </div>
        ) : memberRole ? (
          <MemberHeaderActions role={memberRole} name={name} />
        ) : (
          <div className="header-actions">
            <Link className="login-link" href="/auth">
              로그인
            </Link>
            <Link
              className="button button-small button-primary"
              href="/auth?mode=signup"
            >
              바톤 시작하기 <ArrowRight size={16} />
            </Link>
          </div>
        )}
        <button
          ref={trigger}
          className="menu-toggle"
          type="button"
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
          aria-expanded={open}
          aria-controls="home-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
