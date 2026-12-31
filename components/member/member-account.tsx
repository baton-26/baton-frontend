"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { pageLabel } from "@/app/_lib/access";
import { socialNames } from "@/app/_lib/api/social-account";
import type { WebMember } from "@/app/_lib/api/session";
import { useWebMember, WebMemberCard } from "../web-session";
import { AccountContact } from "./account-contact";
import { AccountMethod } from "./account-method";
import { MemberAlertSettings } from "./member-alert-settings";
import { MemberFrame } from "./member-frame";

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

/** 공통 권한 확인이 끝난 내 계정 경로에서만 연락처와 알림 설정을 불러온다. */
export function MemberAccount() {
  const user = useWebMember();
  const params = useSearchParams();
  if (!user) return null;
  if (
    user.role !== "OPERATOR" &&
    params.getAll("state").length === 1 &&
    params.get("state") === "alerts"
  )
    return <MemberAlertSettings />;

  return (
    <MemberFrame user={user} title={pageLabel(user.role, "/account")}>
      {user.role === "INSTRUCTOR" && <AccountContact user={user} />}
      <WebMemberCard accountSettings={<LoginMethod user={user} />} />
    </MemberFrame>
  );
}
