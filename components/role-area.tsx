"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MemberAlertSettings } from "./member/member-alert-settings";
import { ArrowRight, ChevronRight, Clock3 } from "lucide-react";
import {
  canVisit,
  pageLabel,
  roleHome,
  type PrivatePath,
  type Role,
} from "@/app/_lib/access";
import { BatonBrand } from "./site-footer";
import { ServiceNotice } from "./service-notice";
import { BackButton } from "./page-recovery";
import { useWebMember, WebMemberCard } from "./web-session";
import { socialNames } from "@/app/_lib/api/social-account";
import type { WebMember } from "@/app/_lib/api/session";
import { AccountMethod } from "./member/account-method";
import { AccountContact } from "./member/account-contact";
import { MemberRegionPage } from "./member/region-page";

/** 운영자와 이메일 회원의 재설정 경로를 유지하고 소셜 회원은 가입한 제공자를 안내한다. */
function LoginMethod({ user }: { user: WebMember }) {
  const reset = (
    <Link href="/auth?mode=reset" prefetch={false}>
      이메일 계정 비밀번호 재설정
    </Link>
  );
  if (user.role === "OPERATOR") return reset;
  return (
    <AccountMethod user={user}>
      {(account) => (
        <div>
          <p>
            로그인 방법 · <strong>{account ? socialNames[account.provider] : "이메일"}</strong>
          </p>
          {account ? (
            <p>비밀번호는 {socialNames[account.provider]} 계정에서 관리해 주세요.</p>
          ) : (
            reset
          )}
        </div>
      )}
    </AccountMethod>
  );
}

/** 권한 밖의 URL로 이동했을 때 현재 계정으로 이용 가능한 홈을 안내한다. */
export function AccessDenied({ role }: { role: Role }) {
  const home = roleHome[role];
  return (
    <main className="mail-stage">
      <section className="mail-card">
        <h1>접근 권한이 없어요</h1>
        <p>현재 계정으로는 이 화면을 이용할 수 없어요.</p>
        <Link className="auth-submit" href={home}>
          {pageLabel(role, home)}으로 이동
        </Link>
        <div className="recovery-actions">
          <BackButton />
          <Link href="/">메인으로 이동</Link>
        </div>
      </section>
    </main>
  );
}

/** 예시 데이터 없이 실제 세션의 역할로 열 수 있는 메뉴만 표시한다. */
export function RoleArea({
  path,
  children,
}: {
  path: PrivatePath;
  children?: React.ReactNode;
}) {
  const user = useWebMember();
  const params = useSearchParams();
  if (!user) return null;
  const { role } = user;
  if (!canVisit(role, path)) return <AccessDenied role={role} />;
  if (
    path === "/account" &&
    role !== "OPERATOR" &&
    params.getAll("state").length === 1 &&
    params.get("state") === "alerts"
  )
    return <MemberAlertSettings />;
  if (children) return children;
  // 실제 업무 화면은 권한 확인 뒤에만 마운트한다. 미연동 경로는 준비 중 안내를 유지한다.
  if (
    path === "/owner/academy" ||
    path === "/owner/jobs/new" ||
    path === "/instructor/profile"
  )
    return <MemberRegionPage key={path} path={path} user={user} />;
  const home = roleHome[role];
  if (path === "/owner/jobs/[jobId]/candidates") {
    return (
      <ServiceNotice
        section={pageLabel(role, path)}
        title="공고별 추천 목록을 준비하고 있어요"
        icon={<Clock3 size={32} />}
        destination="/proposals"
        action={role === "OWNER" ? "전체 추천 강사 보기" : "추천 공고 보기"}
        extra={
          <Link className="svc-btn outline" href={home} prefetch={false}>
            내 구인 공고 보기
          </Link>
        }
      >
        지금은 모든 공고에 추천된 강사를 한곳에서 확인할 수 있어요.
      </ServiceNotice>
    );
  }
  if (path !== home && path !== "/account") {
    const title = pageLabel(role, path);
    return (
      <ServiceNotice
        section="서비스 안내"
        eyebrow={
          role === "OPERATOR"
            ? "운영 관리"
            : role === "OWNER"
              ? "원장 서비스"
              : "강사 서비스"
        }
        title={title}
        icon={<Clock3 size={32} />}
        destination={home}
        action={pageLabel(role, home) + "으로"}
        extra={
          <Link className="svc-btn outline" href="/account">
            내 계정
          </Link>
        }
      >
        {title} 기능을 준비하고 있어요.
      </ServiceNotice>
    );
  }
  const menu: PrivatePath[] = [
    "/owner/academy",
    "/owner/jobs/new",
    "/instructor/profile",
    "/proposals",
    "/interviews",
    "/notifications",
    "/account",
  ];
  return (
    <div className="auth-prototype">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
      </header>
      <main className="mail-stage">
        {path === "/account" ? (
          <>
            {role === "INSTRUCTOR" && <AccountContact user={user} />}
            <WebMemberCard accountSettings={<LoginMethod user={user} />} />
          </>
        ) : (
          <section className="mail-card">
            <span className="mail-label">
              {role === "OPERATOR"
                ? "운영 관리"
                : role === "INSTRUCTOR"
                  ? "강사 서비스"
                  : "원장 서비스"}
            </span>
            <h1>{pageLabel(role, path)}</h1>
            <nav aria-label="회원 메뉴" className="role-menu">
              {menu
                .filter((item) => canVisit(role, item))
                .map((item) => (
                  <Link key={item} href={item} prefetch={false}>
                    {pageLabel(role, item)}
                    <ChevronRight size={17} aria-hidden="true" />
                  </Link>
                ))}
              {role !== "OPERATOR" && (
                <Link href="/jobs">
                  공고 둘러보기 (준비 중)
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
            </nav>
          </section>
        )}
      </main>
    </div>
  );
}
