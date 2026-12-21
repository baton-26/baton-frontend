"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import {
  canVisit,
  pageLabel,
  roleHome,
  type PrivatePath,
  type Role,
} from "@/app/_lib/access";
import { BatonBrand } from "./site-footer";
import { BackButton } from "./page-recovery";
import { useWebMember, WebMemberCard } from "./web-session";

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
export function RoleArea({ path }: { path: PrivatePath }) {
  const user = useWebMember();
  if (!user) return null;
  const { role } = user;
  if (!canVisit(role, path)) return <AccessDenied role={role} />;
  const home = roleHome[role];
  const menu: PrivatePath[] = [
    "/owner/academy",
    "/owner/jobs/new",
    "/instructor/profile",
    "/proposals",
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
          <WebMemberCard showPasswordReset />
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
            {path !== home || role === "OPERATOR" ? (
              <p>
                {role === "OPERATOR"
                  ? "학원 인증 검수와 운영 업무는 준비 중이에요."
                  : "이 기능은 준비 중이에요. 내 계정에서 로그인 상태를 확인할 수 있어요."}
              </p>
            ) : null}
            {path === home ? (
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
                    공고 둘러보기 <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                )}
              </nav>
            ) : (
              <>
                <Link href={home} className="auth-submit">
                  {pageLabel(role, home)}으로 이동
                </Link>
                <Link href="/account">내 계정</Link>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
