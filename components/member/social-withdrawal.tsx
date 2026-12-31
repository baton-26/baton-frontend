"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { WebMember } from "@/app/_lib/api/session";
import { socialNames, type SocialAccount } from "@/app/_lib/api/social-account";
import { rememberSocialReturn } from "@/app/_lib/social-return";
import {
  confirmWithdrawal,
  startWithdrawal,
  type WithdrawalResult,
} from "@/app/_lib/api/social-withdrawal";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { BatonBrand } from "../site-footer";
import { useWebMember, WebSession } from "../web-session";
import { AccountMethod } from "./account-method";
import { useMemberAction } from "./workspace";

/** 비밀번호 확인과 소셜 재인증에서 같은 탈퇴 영향을 안내한다. */
export function WithdrawalNotice() {
  return (
    <>
      <p>
        모집과 구직을 중지하고 대기 중인 추천과 시작 전 면접을 종료해요.
        정보 공개 동의가 종료되고 모든 기기에서 로그아웃돼요.
      </p>
      <p>
        로그인 정보와 연락처, 공고·프로필에 입력한 내용을 삭제해요.
        면접·채용 결과 확인, 신고 조사와 제재에 필요한 기록은 별도로 보관해요.
      </p>
      <p>
        <strong>같은 이메일이나 소셜 계정으로 다시 가입해도 새 계정이 만들어져요.</strong>{" "}
        이전 계정의 정보와 매칭 내역은 복구되지 않아요.
      </p>
    </>
  );
}

/** 소셜 계정은 바톤 비밀번호를 입력받지 않고 본인 확인부터 시작한다. */
export function SocialWithdrawalStart({ user, account }: {
  user: WebMember;
  account: SocialAccount;
}) {
  const [checked, setChecked] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const action = useMemberAction();
  const name = socialNames[account.provider];

  /** 사용자가 안내를 확인한 경우에만 외부 인증을 시작한다. */
  function start() {
    if (!checked || leaving) return;
    action.run(
      (signal) => startWithdrawal(user, account.provider, signal),
      (url) => {
        rememberSocialReturn({ mode: "withdrawal" });
        window.location.assign(url);
        setLeaving(true);
      },
    );
  }
  return (
    <details className="cf-card">
      <summary>회원 탈퇴</summary>
      <fieldset className="member-stack" disabled={action.busy || leaving}>
        <WithdrawalNotice />
        <p>가입한 {name} 계정으로 본인을 확인한 뒤 바톤에서 탈퇴를 최종 결정해요.</p>
        <label className="member-check">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          탈퇴에 따른 변경 사항을 확인했습니다.
        </label>
        <button type="button" className="svc-btn outline" disabled={!checked} onClick={start}>
          {action.busy || leaving ? "연결 중…" : name + "로 본인 확인"}
        </button>
        {action.error && (
          <p className="cf-error" role="alert">
            {action.error.code === "AUTH_SOCIAL_CANCELLED"
              ? "본인 확인을 취소했어요. 계정은 그대로 유지돼요."
              : "본인 확인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요."}
          </p>
        )}
      </fieldset>
    </details>
  );
}

/** 인증에서 복귀한 뒤 완료 안내를 로그인 세션과 분리해 유지한다. */
export function SocialWithdrawalReturn() {
  const [result, setResult] = useState<WithdrawalResult>();
  /** 실제 성공 응답을 확인한 뒤에만 다른 탭의 회원 화면을 무효화한다. */
  function finish(value: WithdrawalResult) {
    announceBoardSessionChange();
    setResult(value);
  }
  const screen = (
    <div className="auth-prototype">
      <header className="auth-topbar"><BatonBrand href="/" service /></header>
      <main className="mail-stage">
        <section className="mail-card" aria-labelledby="withdraw-title">
          <h1 id="withdraw-title">{result ? "바톤 탈퇴가 완료됐어요." : "회원 탈퇴 최종 확인"}</h1>
          {result ? (
            <>
              <p role="status">
                {result.disconnected
                  ? socialNames[result.provider] + " 계정과 바톤의 연결도 해제했어요."
                  : socialNames[result.provider] + " 계정의 연결된 서비스에서 바톤 연결을 직접 확인해 주세요."}
              </p>
              <Link href="/" replace prefetch={false}>홈으로</Link>
            </>
          ) : (
            <WithdrawalReview onComplete={finish} />
          )}
        </section>
      </main>
    </div>
  );
  // 만료 안내와 탈퇴 확인은 각각 한 화면으로 표시하고, 탈퇴 성공 후에는 세션을 재조회하지 않는다.
  return result ? screen : <WebSession returnTo="/account/protection">{screen}</WebSession>;
}

/** 복귀 표시는 인증 증명이 아니다. 현재 세션과 소셜 계정을 확인한 뒤 직접 결정을 받는다. */
function WithdrawalReview({ onComplete }: {
  onComplete: (result: WithdrawalResult) => void;
}) {
  const user = useWebMember();
  const action = useMemberAction();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    // 실제 유효성은 서버가 판단한다. 오래 열린 화면도 다시 인증하도록 안내한다.
    const timer = window.setTimeout(() => setExpired(true), 60_000);
    return () => window.clearTimeout(timer);
  }, []);
  const unavailable = (
    <>
      <p role="alert">가입한 소셜 계정에서 본인 확인을 다시 진행해 주세요.</p>
      <a href="/account">내 계정으로</a>
    </>
  );
  if (!user || user.role === "OPERATOR") return unavailable;
  if (action.error || (expired && !action.busy)) {
    const invalid = !action.error || action.error.code === "AUTH_SOCIAL_INVALID";
    return (
      <>
        <p role="alert">
          {invalid
            ? "본인 확인 시간이 지났거나 가입한 계정과 일치하지 않아요. 회원 보호에서 본인 확인을 다시 진행해 주세요."
            : "탈퇴 결과를 확인할 수 없어요. 다시 요청하기 전에 계정 상태를 확인해 주세요."}
        </p>
        <a href={invalid ? "/account/protection" : "/account"}>
          {invalid ? "회원 보호로" : "내 계정으로"}
        </a>
      </>
    );
  }
  return (
    <AccountMethod user={user}>
      {(account) => account ? (
        <>
          <WithdrawalNotice />
          <p>같은 기기에서 60초 안에 최종 확인해 주세요. 탈퇴하면 현재 계정으로 다시 로그인할 수 없어요.</p>
          {!action.busy && <a href="/account/protection">취소하고 계정 유지</a>}
          <button
            type="button"
            className="svc-btn danger"
            disabled={action.busy || expired}
            onClick={() => action.run(
              (signal) => confirmWithdrawal(user, account.provider, signal),
              onComplete,
            )}
          >
            {action.busy ? "처리 중…" : "바톤 회원 탈퇴 확정"}
          </button>
        </>
      ) : unavailable}
    </AccountMethod>
  );
}
