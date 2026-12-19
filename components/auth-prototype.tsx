"use client";

import Link from "next/link";
import { MailFlow, isMailStep } from "./mail-flow";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { login } from "@/app/_lib/api/session";
import { ApiError, type FieldError } from "@/app/_lib/api/problem";
import { sessionMessage } from "./session-message";
import {
  signInBoardExample,
  signOutBoardExample,
} from "@/app/jobs/_lib/actions";
import {
  boardDemoAccounts,
  boardDemoPassword,
  demoAccountRole,
} from "@/app/jobs/_lib/demo-accounts";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { storePreviewRole } from "./member-preview";
import { BatonBrand } from "./site-footer";
import { useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Check,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

const socialProviders = [
  { name: "Google", src: "/brand/google.svg" },
  { name: "카카오", src: "/brand/kakao.svg" },
  { name: "네이버", src: "/brand/naver.svg" },
];

/** 이메일 로그인을 기본으로 표시하고 회원가입에서는 역할 선택과 동의를 제공한다. */
export function AuthPrototype({
  initialRole = "owner",
  initialMode = "login",
  previewActive = false,
  returnTo,
}: {
  initialRole?: string;
  initialMode?: string;
  previewActive?: boolean;
  returnTo?: string;
}) {
  return (
    <AuthForm
      key={`${initialRole}:${initialMode}`}
      initialRole={initialRole}
      initialMode={initialMode}
      previewActive={previewActive}
      returnTo={returnTo}
    />
  );
}

/** 화면을 전환하면 입력을 초기화하고 역할별 검증 절차를 시작한다. */
function AuthForm({
  initialRole,
  initialMode,
  previewActive,
  returnTo,
}: {
  initialRole: string;
  initialMode: string;
  previewActive: boolean;
  returnTo?: string;
}) {
  const router = useRouter();
  const [role, setRole] = useState<"owner" | "instructor">(
    initialRole === "instructor" ? "instructor" : "owner",
  );
  const mode = initialMode === "signup" ? "signup" : "login";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [requiredConsent, setRequiredConsent] = useState(false);
  const [updatesConsent, setUpdatesConsent] = useState(false);
  const [remember, setRemember] = useState(false);
  const [unverified, setUnverified] = useState(
    process.env.NODE_ENV === "development" && initialMode === "unverified",
  );
  const [resend, setResend] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [notice, setNotice] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const submitting = useRef(false);
  const [errors, setErrors] = useState<readonly FieldError[]>([]);
  const returnQuery = returnTo
    ? "&returnTo=" + encodeURIComponent(returnTo)
    : "";

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const emailError = errors.find((error) => error.field === "email");
  const passwordError = errors.find((error) => error.field === "password");
  const emailInvalid = (attempted && !emailValid) || Boolean(emailError);
  const passwordValid =
    mode === "signup" ? password.length >= 8 : password.length > 0;
  const passwordInvalid =
    (attempted && !passwordValid) || Boolean(passwordError);
  const consentInvalid = attempted && mode === "signup" && !requiredConsent;
  const isValid =
    emailValid && passwordValid && (mode === "login" || requiredConsent);

  /** 회원가입 미리보기와 개발용 계정은 실제 이메일 로그인과 분리한다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setAttempted(true);
    setNotice("");
    setErrors([]);
    if (!isValid) return;
    if (mode === "signup") {
      setPassword("");
      router.push("/auth?mode=verify&role=" + role + returnQuery);
      return;
    }
    if (unverified) {
      setPassword("");
      setResend(true);
      setNotice("이메일 인증을 완료해 주세요.");
      return;
    }
    submitting.current = true;
    setSigningIn(true);
    try {
      if (process.env.NODE_ENV === "development" && demoAccountRole(email)) {
        const verified = await signInBoardExample(email, password, remember);
        if (!verified) {
          setNotice("예시 계정의 비밀번호를 확인해 주세요.");
          submitting.current = false;
          setSigningIn(false);
          return;
        }
        storePreviewRole(verified);
        announceBoardSessionChange();
        window.location.replace(
          returnTo ?? "/?state=logged-in&role=" + verified,
        );
      } else {
        if (previewActive) await signOutBoardExample();
        await login({ email, password, rememberMe: remember });
        storePreviewRole(null);
        announceBoardSessionChange();
        // 예시 회원 전용 알림함과 추천함으로 되돌아가면 로그인 화면으로 다시 보내진다.
        const destination =
          returnTo?.startsWith("/jobs") || returnTo?.startsWith("/account")
            ? returnTo
            : "/";
        window.location.replace(destination);
      }
    } catch (error) {
      const fields = error instanceof ApiError ? error.errors : [];
      setErrors(fields);
      if (
        !fields.some(({ field }) => field === "email" || field === "password")
      )
        setNotice(sessionMessage(error));
      submitting.current = false;
      setSigningIn(false);
    }
  }

  /** 테스트 전용 계정을 채우고 명시적인 로그인 버튼 입력을 기다린다. */
  function fillExample(value: "owner" | "instructor") {
    if (submitting.current) return;
    setErrors([]);
    setUnverified(false);
    setResend(false);
    setEmail(boardDemoAccounts[value]);
    setPassword(boardDemoPassword);
    setNotice("");
  }

  return (
    <div className="auth-prototype">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
        <nav aria-label="로그인 안내">
          <Link href={`/guide?role=${role}`}>이용 방법</Link>
          <Link href="/legal/privacy">개인정보 안내</Link>
        </nav>
        <a className="auth-help-link" href="mailto:help@baton.example">
          도움이 필요하신가요?
        </a>
      </header>
      {isMailStep(initialMode) ? (
        <MailFlow step={initialMode} query={"&role=" + role + returnQuery} />
      ) : (
        <main className="auth-layout">
          <aside className="auth-aside">
            <span className="auth-aside-mark">
              <LockKeyhole size={22} />
            </span>
            <span className="svc-label">비공개 조건 매칭</span>
            <h1>
              필요한 조건부터
              <br />
              차근차근 연결해요.
            </h1>
            <p>
              면접 일정이 확정되고 양쪽이 각각 동의하기 전까지 상대의 이름과
              연락처는 공개되지 않습니다.
            </p>
            <div className="auth-aside-points">
              <span>
                <ShieldCheck size={17} /> 신원은 동의 전까지 비공개
              </span>
              <span>
                <Check size={17} /> 면접 의사와 정보 공개는 별도 동의
              </span>
            </div>
          </aside>
          <section className="auth-card" aria-labelledby="auth-title">
            <div className="auth-card-heading">
              <span className="svc-label">바톤 계정</span>
              <h1 id="auth-title">
                {mode === "signup" ? "바톤 시작하기" : "바톤에 로그인"}
              </h1>
              <p>
                {mode === "signup"
                  ? "어떤 역할로 이용할지 선택해 주세요."
                  : "가입할 때 사용한 계정으로 로그인해 주세요."}
              </p>
            </div>
            <nav className="auth-mode-tabs" aria-label="로그인과 회원가입">
              <Link
                href={`/auth?mode=login&role=${role}${returnQuery}`}
                aria-current={mode === "login" ? "page" : undefined}
                className={mode === "login" ? "selected" : ""}
              >
                로그인
              </Link>
              <Link
                href={`/auth?mode=signup&role=${role}${returnQuery}`}
                aria-current={mode === "signup" ? "page" : undefined}
                className={mode === "signup" ? "selected" : ""}
              >
                회원가입
              </Link>
            </nav>
            {mode === "login" && process.env.NODE_ENV === "development" && (
              <div
                className="board-demo-logins"
                role="group"
                aria-label="공고 미리보기 계정"
              >
                <span>공고 미리보기</span>
                <button type="button" onClick={() => fillExample("instructor")}>
                  강사 예시 계정
                </button>
                <button type="button" onClick={() => fillExample("owner")}>
                  원장 예시 계정
                </button>
              </div>
            )}
            {mode === "signup" && (
              <div
                className="auth-role-cards"
                role="group"
                aria-label="가입 역할"
              >
                <button
                  type="button"
                  className={role === "owner" ? "selected" : ""}
                  aria-pressed={role === "owner"}
                  onClick={() => setRole("owner")}
                >
                  <Building2 size={20} />
                  <span>
                    <b>학원 원장님</b>
                    <small>구인 조건에 맞는 강사 추천</small>
                  </span>
                  {role === "owner" && <Check size={17} />}
                </button>
                <button
                  type="button"
                  className={role === "instructor" ? "selected" : ""}
                  aria-pressed={role === "instructor"}
                  onClick={() => setRole("instructor")}
                >
                  <BriefcaseBusiness size={20} />
                  <span>
                    <b>강사님</b>
                    <small>희망 조건에 맞는 공고 추천</small>
                  </span>
                  {role === "instructor" && <Check size={17} />}
                </button>
              </div>
            )}
            <div className="auth-social-grid" aria-label="간편 로그인">
              <div className="auth-social-label">
                {mode === "login" ? "간편 로그인" : "간편하게 시작"}
              </div>
              {socialProviders.map((provider) => (
                <button
                  type="button"
                  key={provider.name}
                  aria-label={provider.name + "로 계속하기"}
                  onClick={() =>
                    setNotice(
                      `${provider.name} 연결은 이 화면의 시안이며 실제 인증은 진행되지 않습니다.`,
                    )
                  }
                >
                  <Image src={provider.src} alt="" width={22} height={22} />
                  <span>{provider.name}</span>
                </button>
              ))}
            </div>
            <div className="auth-divider">
              <span>
                {mode === "login"
                  ? "또는 이메일로 로그인"
                  : "또는 이메일로 가입하기"}
              </span>
            </div>
            <form onSubmit={submit} noValidate aria-busy={signingIn}>
              <label className="auth-field">
                <span id="auth-email-label">이메일</span>
                <input
                  aria-labelledby="auth-email-label"
                  autoComplete="email"
                  type="email"
                  value={email}
                  readOnly={signingIn}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setErrors([]);
                    setNotice("");
                    setResend(false);
                  }}
                  placeholder="name@example.com"
                  aria-invalid={emailInvalid}
                  aria-describedby={
                    emailInvalid ? "auth-email-error" : undefined
                  }
                />
                {emailInvalid && (
                  <small id="auth-email-error" className="auth-error">
                    {emailError?.message ?? "이메일 주소를 확인해 주세요."}
                  </small>
                )}
              </label>
              <label className="auth-field">
                <span id="auth-password-label">비밀번호</span>
                <input
                  aria-labelledby="auth-password-label"
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  type="password"
                  value={password}
                  readOnly={signingIn}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setErrors([]);
                    setNotice("");
                  }}
                  placeholder={
                    mode === "signup"
                      ? "8자 이상 입력"
                      : "비밀번호를 입력해 주세요"
                  }
                  aria-invalid={passwordInvalid}
                  aria-describedby={
                    passwordInvalid ? "auth-password-error" : undefined
                  }
                />
                {passwordInvalid && (
                  <small id="auth-password-error" className="auth-error">
                    {passwordError?.message ??
                      (mode === "signup"
                        ? "비밀번호는 8자 이상 입력해 주세요."
                        : "비밀번호를 입력해 주세요.")}
                  </small>
                )}
              </label>
              {mode === "signup" && (
                <div className="auth-consents">
                  <label>
                    <input
                      type="checkbox"
                      checked={requiredConsent}
                      onChange={(event) =>
                        setRequiredConsent(event.target.checked)
                      }
                      aria-invalid={consentInvalid}
                      aria-describedby={
                        consentInvalid ? "auth-consent-error" : undefined
                      }
                    />
                    <span>
                      <b>필수</b> 서비스 이용약관 및 개인정보 처리방침에
                      동의합니다.
                    </span>
                  </label>
                  <div className="auth-consent-links">
                    <Link href="/legal/privacy?tab=terms">이용약관 보기</Link>
                    <Link href="/legal/privacy?tab=privacy">
                      개인정보 처리방침 보기
                    </Link>
                  </div>
                  {consentInvalid && (
                    <small id="auth-consent-error" className="auth-error">
                      가입을 계속하려면 필수 약관에 동의해 주세요.
                    </small>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={updatesConsent}
                      onChange={(event) =>
                        setUpdatesConsent(event.target.checked)
                      }
                    />
                    <span>
                      선택 · 바톤 소식과 추천 알림을 이메일로 받습니다.
                    </span>
                  </label>
                  <p>
                    가입 약관 동의와 개별 매칭의 정보 공개 동의는 별개입니다.
                    상대 정보는 일정 확정 후 양쪽이 각각 동의한 경우에만
                    공개됩니다.
                  </p>
                </div>
              )}
              {mode === "login" && (
                <div className="auth-options">
                  <label>
                    <input
                      type="checkbox"
                      checked={remember}
                      disabled={signingIn}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    로그인 상태 유지
                  </label>
                  <Link
                    className="auth-forgot"
                    href={"/auth?mode=reset&role=" + role + returnQuery}
                  >
                    비밀번호를 잊으셨나요?
                  </Link>
                </div>
              )}
              {resend && (
                <Link
                  className="auth-text-button"
                  href={"/auth?mode=resent&role=" + role + returnQuery}
                >
                  인증 메일 다시 보내기
                </Link>
              )}
              {notice && (
                <p className="auth-notice" role="status">
                  {notice}
                </p>
              )}
              <button
                className="auth-submit"
                type="submit"
                disabled={signingIn}
              >
                {mode === "signup"
                  ? "이메일로 가입하기"
                  : signingIn
                    ? "로그인 중…"
                    : "로그인"}{" "}
                <ArrowRight size={17} />
              </button>
            </form>
          </section>
        </main>
      )}
    </div>
  );
}
