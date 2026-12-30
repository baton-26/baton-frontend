"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, CircleX, ShieldAlert, Mail } from "lucide-react";
import { SocialWithdrawalReturn } from "./member/social-withdrawal";
import { clearSocialReturn, consumeSocialError } from "@/app/_lib/social-return";
import { confirmEmail } from "@/app/_lib/api/signup";
import { parseMailLink, type MailChallenge } from "@/app/_lib/api/auth-input";
import { confirmPasswordReset } from "@/app/_lib/api/password-reset";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import {
  EmailRequestForm,
  PasswordResetLink,
  type ResetStep,
} from "./mail-flow";
import { ApiError } from "@/app/_lib/api/problem";
import { sessionMessage } from "./session-message";
import { NotificationEmailLink } from "./notification-email-link";
import { BatonBrand } from "./site-footer";

const pendingTitles = {
  registered: "인증 메일을 확인해 주세요.",
  unverified: "이메일 인증을 먼저 완료해 주세요.",
  resend: "인증 메일을 다시 받아 보세요.",
};

/** 가입 직후와 로그인 화면에서 제공하는 메일 안내의 진입 경로다. */
export type VerificationReason = keyof typeof pendingTitles;

/** 가입과 미인증 로그인, 직접 재요청에서 공통 인증 안내와 재발송을 제공한다. */
export function VerificationPending({
  email,
  reason,
  onLogin,
}: {
  email: string;
  reason: VerificationReason;
  onLogin: () => void;
}) {
  return (
    <main className="mail-stage">
      <section className="mail-card" aria-labelledby="pending-title">
        <div className="mail-label">
          <Mail size={21} aria-hidden="true" />
          회원가입 · 이메일 인증
        </div>
        <h1 id="pending-title">{pendingTitles[reason]}</h1>
        <p>
          가입한 이메일로 받은 링크를 열고 인증을 완료하면 로그인할 수 있어요.
          일정 시간이 지나면 링크가 만료돼요.
        </p>
        <EmailRequestForm purpose="verify-email" initialEmail={email} />
        <button className="auth-text-button" type="button" onClick={onLogin}>
          로그인 화면으로
        </button>
      </section>
    </main>
  );
}

/** 서버가 성공을 반환한 경우에만 완료 상태를 표시한다. */
type LinkState =
  | "auth"
  | "social-withdrawal"
  | "social-login"
  | "social-signup"
  | "confirm"
  | "invalid"
  | "resend"
  | "verified"
  | { socialError: NonNullable<ReturnType<typeof consumeSocialError>> }
  | { notification: MailChallenge | null }
  | ResetStep;

/** 인증 링크를 한 곳에서 소비한다. 소셜 복귀 표시는 화면만 고르며 인증은 서버가 확인한다. */
export function VerificationEntry({
  children,
  socialLogin,
  socialSignup,
}: {
  children: ReactNode;
  socialLogin?: ReactNode;
  socialSignup?: ReactNode;
}) {
  const [state, setState] = useState<LinkState>("auth");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const challenge = useRef<MailChallenge | null>(null);
  const [linkVersion, setLinkVersion] = useState(0);
  const submitting = useRef(false);

  useEffect(() => {
    /** 주소에서 복귀 표시를 지운다. 메일 인증과 소셜 가입 제출은 사용자가 직접 진행한다. */
    function receive() {
      const hash = window.location.hash;
      if (!hash) return;
      const params = new URLSearchParams(hash.slice(1));
      if (
        !params.has("action") &&
        !params.has("token") &&
        !params.has("challengeId")
      )
        return;
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
      challenge.current = null;
      // 같은 탭에서 다른 링크를 열면 이전 폼에 작성한 비밀번호까지 폐기한다.
      setLinkVersion((previous) => previous + 1);
      submitting.current = false;
      setPending(false);
      setError("");
      // 소셜 복귀에는 이메일 인증값이 없다. 이전 메일 링크도 재사용하지 않는다.
      const socialError = consumeSocialError(params);
      if (socialError) {
        setState({ socialError });
        return;
      }
      if (hash === "#action=social-withdrawal") {
        clearSocialReturn();
        setState("social-withdrawal");
        return;
      }
      if (hash === "#action=social-login" || hash === "#action=social-signup") {
        setState(
          hash === "#action=social-login" ? "social-login" : "social-signup",
        );
        return;
      }
      challenge.current = parseMailLink(hash);
      if (params.getAll("action").includes("verify-notification-email")) {
        setState({ notification: challenge.current });
        challenge.current = null;
      } else if (params.get("action") === "reset-password") {
        setState(challenge.current ? "reset" : "reset-invalid");
      } else {
        setState(challenge.current ? "confirm" : "invalid");
      }
    }
    /** 뒤로 가기 캐시에서 이전 인증 요청을 다시 사용할 수 없게 한다. */
    function discard() {
      challenge.current = null;
      setState("auth");
    }
    receive();
    window.addEventListener("hashchange", receive);
    window.addEventListener("pagehide", discard);
    return () => {
      window.removeEventListener("hashchange", receive);
      window.removeEventListener("pagehide", discard);
    };
  }, []);

  /** 명시적 확인 한 번에 한 요청만 전송한다. 일시 장애일 때만 사용자가 다시 시도할 수 있다. */
  async function verify() {
    const active = challenge.current;
    if (active?.action !== "verify-email" || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      await confirmEmail(active);
      if (challenge.current !== active) return;
      challenge.current = null;
      setState("verified");
    } catch (failure) {
      if (challenge.current !== active) return;
      if (
        failure instanceof ApiError &&
        (failure.code === "ACCOUNT_EMAIL_VERIFICATION_INVALID" ||
          failure.code === "REQUEST_INVALID")
      ) {
        challenge.current = null;
        setState("invalid");
      } else setError(sessionMessage(failure));
    } finally {
      if (!challenge.current || challenge.current === active) {
        submitting.current = false;
        setPending(false);
      }
    }
  }

  /** 새 비밀번호를 제출했을 때만 링크를 소비한다. 다른 링크로 바뀌면 이전 응답을 무시한다. */
  async function resetPassword(password: string) {
    const active = challenge.current;
    if (active?.action !== "reset-password") return;
    try {
      await confirmPasswordReset(active, password);
    } catch (failure) {
      if (challenge.current !== active) return;
      if (
        failure instanceof ApiError &&
        (failure.code === "AUTH_RESET_INVALID" ||
          (failure.code === "REQUEST_INVALID" &&
            !failure.errors.some(({ field }) => field === "password")))
      ) {
        challenge.current = null;
        setState("reset-invalid");
        return;
      }
      throw failure;
    }
    // 백엔드가 기존 세션을 무효화했다. 다른 탭은 현재 로그인 정보를 다시 확인한다.
    announceBoardSessionChange();
    if (challenge.current !== active) return;
    challenge.current = null;
    setState("changed");
  }

  if (typeof state === "object" && "notification" in state)
    return <NotificationEmailLink key={linkVersion} challenge={state.notification} />;
  if (state === "auth") return children;
  if (state === "social-login" || state === "social-signup") {
    const screen = state === "social-login" ? socialLogin : socialSignup;
    return screen ? <Fragment key={linkVersion}>{screen}</Fragment> : children;
  }
  if (state === "social-withdrawal")
    return <SocialWithdrawalReturn key={linkVersion} />;
  if (state === "reset" || state === "reset-invalid" || state === "changed")
    return (
      <PasswordResetLink
        key={linkVersion}
        step={state}
        onConfirm={resetPassword}
      />
    );
  const socialError = typeof state === "object" ? state.socialError : undefined;
  const invalid = state === "invalid" || Boolean(socialError && !socialError.cancelled);
  const Icon = socialError?.cancelled
    ? CircleX
    : invalid
      ? ShieldAlert
      : state === "verified"
        ? CheckCircle2
        : Mail;
  return (
    <div className="auth-prototype">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
      </header>
      <main className="mail-stage">
        <section
          className="mail-card"
          data-invalid={invalid}
          aria-labelledby="link-title"
        >
          <div className="mail-label">
            <Icon size={21} aria-hidden="true" />
            {socialError ? "소셜 인증" : "이메일 인증"}
          </div>
          {socialError && (
            <>
              <h1 id="link-title">
                {socialError.cancelled
                  ? "소셜 인증을 취소했습니다."
                  : "소셜 인증을 완료하지 못했습니다."}
              </h1>
              <p role="status">
                {socialError.cancelled
                  ? "이전 화면에서 다시 인증할 수 있어요."
                  : "다시 시도해 주세요."}
              </p>
            </>
          )}
          {state === "confirm" && (
            <>
              <h1 id="link-title">직접 가입을 신청하셨나요?</h1>
              <p>
                본인이 바톤에 가입한 경우에만 이메일을 인증해 주세요. 직접
                신청하지 않았다면 이 창을 닫아 주세요.
              </p>
              {error && <p role="alert">{error}</p>}
              <button
                type="button"
                className="auth-submit"
                onClick={verify}
                disabled={pending}
              >
                {pending ? "인증 중…" : error ? "다시 시도" : "이메일 인증하기"}
              </button>
            </>
          )}
          {state === "invalid" && (
            <>
              <h1 id="link-title">이메일을 인증할 수 없어요</h1>
              <p>
                링크가 만료됐거나 이미 사용되었을 수 있어요. 가입한 이메일로 새
                링크를 요청해 주세요.
              </p>
              <button
                type="button"
                className="auth-submit"
                onClick={() => setState("resend")}
              >
                인증 메일 다시 보내기
              </button>
            </>
          )}
          {state === "resend" && (
            <>
              <h1 id="link-title">인증 메일을 다시 받아 보세요.</h1>
              <EmailRequestForm key={linkVersion} purpose="verify-email" />
            </>
          )}
          {state === "verified" && (
            <>
              <h1 id="link-title">이메일 인증이 완료됐어요.</h1>
              <p>가입한 계정으로 로그인해 주세요.</p>
            </>
          )}
          <a
            href={socialError?.href ?? "/auth?mode=login"}
            className={
              socialError || state === "verified" ? "auth-submit" : "auth-text-button"
            }
          >
            {socialError?.label ?? (state === "verified" ? "로그인하러 가기" : "로그인으로 돌아가기")}
          </a>
        </section>
      </main>
    </div>
  );
}
