"use client";

import Link from "next/link";
import { support } from "@/app/_lib/business";
import { passwordHint } from "@/app/_lib/api/auth-input";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signUp, termsVersion } from "@/app/_lib/api/signup";
import {
  VerificationPending,
  type VerificationReason,
} from "./email-verification";
import {
  completeSocialSignup,
  login,
  startSocialLogin,
  type SocialProvider,
  type WebMember,
} from "@/app/_lib/api/session";
import {
  clearSocialReturn,
  socialReturn,
  rememberSocialReturn,
} from "@/app/_lib/social-return";
import { useWebMember, WebSession } from "./web-session";
import Loading from "@/app/loading";
import { ApiError, type FieldError } from "@/app/_lib/api/problem";
import { sessionMessage, socialSignupMessage } from "./session-message";
import {
  signInBoardExample,
  signOutBoardExample,
} from "@/app/jobs/_lib/actions";
import type { PreviewAccount } from "@/app/jobs/_lib/demo-accounts";
import { boardReturnPath } from "@/app/jobs/_lib/board-types";
import { previewRoles, roleHome, returnPath } from "@/app/_lib/access";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import { BatonBrand } from "./site-footer";
import { BulkActions } from "./condition-controls";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Check,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

const previewChoices = [
  { account: "owner", label: "원장" },
  { account: "instructor", label: "강사" },
  { account: "operator", label: "운영자" },
  { account: "time", label: "강사 · 시간 변경" },
  { account: "history", label: "강사 · 채용 확인" },
  { account: "duties", label: "강사 · 업무 변경" },
] as const;

const socialProviders = ["google", "kakao", "naver"] as const;
const providerName = { google: "Google", kakao: "카카오", naver: "네이버" };

/** 서버가 확인한 회원의 권한으로 이전 화면을 다시 검사한다. */
function enterAccount(user: WebMember, returnTo?: string) {
  announceBoardSessionChange();
  window.location.replace(
    returnPath(returnTo, user.role) ?? roleHome[user.role],
  );
}

/** 소셜 로그인 복귀 후 WebSession이 현재 회원 조회를 마친 경우에만 이동한다. */
function ContinueLogin({ returnTo }: { returnTo?: string }) {
  const user = useWebMember();
  const leaving = useRef(false);
  useEffect(() => {
    if (!user || leaving.current) return;
    leaving.current = true;
    enterAccount(user, returnTo);
  }, [user, returnTo]);
  return <Loading />;
}

/** 서버의 고정 복귀 주소에서 세션 확인과 신규 회원의 명시적 가입을 분리한다. */
export function SocialReturn({
  action,
  providers,
  signupEnabled,
}: {
  action: "login" | "signup";
  providers: readonly SocialProvider[];
  signupEnabled: boolean;
}) {
  const [context] = useState(() => socialReturn(providers));
  useEffect(() => {
    clearSocialReturn();
  }, []);
  if (action === "login") {
    return (
      <WebSession returnTo={context?.returnTo}>
        <ContinueLogin returnTo={context?.returnTo} />
      </WebSession>
    );
  }
  return (
    <AuthForm
      initialMode="signup"
      initialRole={context?.role ?? "owner"}
      previewActive={false}
      signupEnabled={signupEnabled}
      providers={[]}
      socialSignup={context?.provider ?? "unknown"}
      returnTo={context?.returnTo}
    />
  );
}

/** 이메일과 소셜 로그인을 제공하고 회원가입에서는 역할 선택과 동의를 제공한다. */
export function AuthPrototype({
  initialRole = "owner",
  initialMode = "login",
  previewActive = false,
  signupEnabled,
  providers,
  returnTo,
}: {
  initialRole?: string;
  initialMode?: string;
  previewActive?: boolean;
  signupEnabled: boolean;
  providers: readonly SocialProvider[];
  returnTo?: string;
}) {
  return (
    <AuthForm
      key={`${initialRole}:${initialMode}`}
      initialRole={initialRole}
      initialMode={initialMode}
      previewActive={previewActive}
      signupEnabled={signupEnabled}
      providers={providers}
      returnTo={returnTo}
    />
  );
}

/** 화면을 전환하면 입력을 초기화하고 역할별 검증 절차를 시작한다. */
function AuthForm({
  initialRole,
  initialMode,
  previewActive,
  signupEnabled,
  providers,
  socialSignup,
  returnTo,
}: {
  initialRole: string;
  initialMode: string;
  previewActive: boolean;
  signupEnabled: boolean;
  providers: readonly SocialProvider[];
  socialSignup?: SocialProvider | "unknown";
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
  const [verification, setVerification] = useState<VerificationReason | null>(
    null,
  );
  const [attempted, setAttempted] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [startingProvider, setStartingProvider] = useState<SocialProvider | null>(null);
  const [socialNotice, setSocialNotice] = useState("");
  const [restart, setRestart] = useState("");
  const socialRequest = useRef<AbortController | null>(null);
  const submitting = useRef(false);
  const card = useRef<HTMLElement>(null);
  const focusError = useRef(false);

  useEffect(() => {
    /** 뒤로 가기로 기존 로그인 화면을 복원하면 세션 재확인 전 이전 제공자 선택을 지운다. */
    function restore(event: PageTransitionEvent) {
      if (event.persisted && socialRequest.current) clearSocialReturn();
    }
    window.addEventListener("pageshow", restore);
    return () => {
      socialRequest.current?.abort();
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  const [errors, setErrors] = useState<readonly FieldError[]>([]);
  const returnQuery = returnTo
    ? "&returnTo=" + encodeURIComponent(returnTo)
    : "";

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const emailError = errors.find((error) => error.field === "email");
  const passwordError = errors.find((error) => error.field === "password");
  const emailInvalid = (attempted && !emailValid) || Boolean(emailError);
  const passwordMessage =
    mode === "signup"
      ? passwordHint(password)
      : password
        ? undefined
        : "비밀번호를 입력해 주세요.";
  const passwordInvalid =
    (attempted && !!passwordMessage) || Boolean(passwordError);
  const roleError = errors.find(({ field }) => field === "role");
  const termsError = errors.find(({ field }) =>
    field.startsWith("agreedTerms"),
  );
  const consentInvalid =
    mode === "signup" &&
    ((attempted && !requiredConsent) || Boolean(termsError));
  useEffect(() => {
    // 오류 문구가 연결되고 입력이 다시 활성화된 뒤 제출 한 번에 한 곳만 안내한다.
    if (pending || !focusError.current) return;
    focusError.current = false;
    const target = card.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]:enabled, .auth-role-cards[aria-describedby] button[aria-pressed="true"], [role="alert"][tabindex="-1"]',
    );
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [pending, attempted, errors, notice, restart]);
  const signupClosed = mode === "signup" && !signupEnabled;
  const canStartSocial = providers.length > 0 && !signupClosed && !socialSignup;
  // 복귀 주소에는 제공자가 없다. 저장소를 쓸 수 없으면 특정 계정으로 단정하지 않는다.
  const signupName =
    socialSignup && socialSignup !== "unknown" ? providerName[socialSignup] : "소셜";
  const loginHref = "/auth?mode=login&role=" + role + returnQuery;
  const submitLabel = socialSignup
    ? "가입 완료하기"
    : mode === "signup"
      ? "이메일로 가입하기"
      : "로그인";
  const pendingLabel = mode === "signup" ? "가입 중…" : "로그인 중…";
  const socialButtons = (
    <div
      className="auth-social-grid"
      role="group"
      data-active={canStartSocial}
      aria-label={canStartSocial ? "간편 로그인" : "간편 로그인 준비 중"}
    >
      <div className="auth-social-label">
        {mode === "signup" && canStartSocial ? "간편하게 시작" : "간편 로그인"}
        {!canStartSocial && <span>준비 중</span>}
      </div>
      {socialProviders.map((provider) => {
        const available =
          provider !== "kakao" && canStartSocial && providers.includes(provider);
        const name = providerName[provider];
        return (
          <button
            type="button"
            key={provider}
            disabled={!available || pending}
            onClick={available ? () => beginSocial(provider) : undefined}
            aria-label={available ? undefined : name + " 준비 중"}
            aria-busy={startingProvider === provider}
          >
            <Image src={`/brand/${provider}.svg`} alt="" width={22} height={22} />
            {startingProvider === provider
              ? "연결 중…"
              : available
                ? `${name}로 계속하기`
                : name}
            {!available && <small>준비 중</small>}
          </button>
        );
      })}
    </div>
  );

  /** 실제 계정 인증을 시작하기 전에 개발용 역할과 세션을 정리한다. */
  async function leavePreview() {
    if (!previewActive) return;
    await signOutBoardExample();
    announceBoardSessionChange();
  }

  /** 한 번에 한 제공자만 인증을 시작하고 화면 전환 후에 도착한 응답은 버린다. */
  async function beginSocial(provider: SocialProvider) {
    if (submitting.current || !canStartSocial || !providers.includes(provider))
      return;
    submitting.current = true;
    clearSocialReturn();
    setStartingProvider(provider);
    setSocialNotice("");
    setPending(true);
    setNotice("");
    const controller = new AbortController();
    socialRequest.current = controller;
    try {
      await leavePreview();
      const url = await startSocialLogin(provider, remember, controller.signal);
      if (controller.signal.aborted) return;
      rememberSocialReturn({ mode, provider, role, returnTo });
      window.location.assign(url);
    } catch (error) {
      if (controller.signal.aborted) return;
      clearSocialReturn();
      socialRequest.current = null;
      setSocialNotice(sessionMessage(error, providerName[provider]));
      setStartingProvider(null);
      submitting.current = false;
      setPending(false);
    }
  }

  /** 다른 입력란에 남은 서버 오류는 수정할 때까지 유지한다. */
  function clearField(field: "email" | "password" | "role" | "agreedTerms") {
    setErrors((current) =>
      current.filter((item) =>
        field === "agreedTerms"
          ? !item.field.startsWith(field)
          : item.field !== field,
      ),
    );
    setNotice("");
  }

  /** 두 동의를 명시적으로 일괄 변경한 뒤 개별 항목도 다시 선택할 수 있다. */
  function setAllConsents(checked: boolean) {
    setRequiredConsent(checked);
    setUpdatesConsent(checked);
    clearField("agreedTerms");
  }

  /** 소셜 가입은 역할과 약관만 제출하고 이메일 가입은 별도 메일 확인을 안내한다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || signupClosed || restart) return;
    setAttempted(true);
    setSocialNotice("");
    setNotice("");
    setErrors([]);
    if (
      (!socialSignup && (!emailValid || passwordMessage)) ||
      (mode === "signup" && !requiredConsent)
    ) {
      focusError.current = true;
      return;
    }
    // 화면 전환 또는 서버 응답까지 Enter와 버튼 클릭이 겹쳐도 한 번만 전송한다.
    submitting.current = true;
    setPending(true);
    try {
      await leavePreview();
      if (socialSignup) {
        const user = await completeSocialSignup({
          role,
          requiredConsent,
          updatesConsent,
        });
        enterAccount(user, returnTo);
        return;
      }
      if (mode === "signup") {
        await signUp({
          role,
          email,
          password,
          requiredConsent,
          updatesConsent,
        });
        setPassword("");
        setVerification("registered");
        submitting.current = false;
        setPending(false);
        return;
      }
      const user = await login({ email, password, rememberMe: remember });
      enterAccount(user, returnTo);
    } catch (error) {
      focusError.current = true;
      if (
        socialSignup &&
        (!(error instanceof ApiError) || error.code !== "REQUEST_INVALID")
      ) {
        // 가입이 저장되고 로그인만 실패했을 수도 있다. 같은 임시 정보로 다시 제출하지 않는다.
        setRestart(socialSignupMessage(error, signupName));
      } else if (
        error instanceof ApiError &&
        error.code === "AUTH_EMAIL_UNVERIFIED" &&
        mode === "login"
      ) {
        setPassword("");
        setVerification("unverified");
      } else if (
        error instanceof ApiError &&
        error.code === "ACCOUNT_EMAIL_ALREADY_REGISTERED"
      ) {
        setErrors([
          {
            field: "email",
            code: error.code,
            message: "이미 가입된 이메일입니다. 로그인해 주세요.",
          },
        ]);
      } else {
        const fields = error instanceof ApiError ? error.errors : [];
        setErrors(fields);
        if (
          !fields.some(
            ({ field }) =>
              (!socialSignup && (field === "email" || field === "password")) ||
              (mode === "signup" &&
                (field === "role" || field.startsWith("agreedTerms"))),
          )
        )
          setNotice(sessionMessage(error));
      }
      submitting.current = false;
      setPending(false);
    }
  }

  /** 실제 로그인 폼과 독립된 개발용 계정으로만 미리보기를 연다. */
  async function openPreview(account: PreviewAccount) {
    if (process.env.NODE_ENV !== "development" || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setNotice("");
    try {
      const preview = await signInBoardExample(account);
      if (!preview) throw new Error();
      const role = previewRoles[preview];
      announceBoardSessionChange();
      window.location.replace(returnPath(returnTo, role) ?? roleHome[role]);
    } catch {
      submitting.current = false;
      setPending(false);
      setNotice("미리보기를 열지 못했어요. 로그인 상태를 확인해 주세요.");
    }
  }

  return (
    <div className="auth-prototype">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
        <nav aria-label="로그인 안내">
          <Link href={`/guide?role=${role}`}>이용 방법</Link>
          <Link href="/legal/privacy">개인정보 안내</Link>
          <Link href="/jobs">공고 둘러보기</Link>
        </nav>
        <a className="auth-help-link" href={support.emailHref}>
          <span>도움이 필요하신가요?</span>
          <span>고객센터</span>
        </a>
      </header>
      {verification ? (
        <VerificationPending
          email={email.trim()}
          reason={verification}
          onLogin={() => {
            if (mode === "signup")
              router.replace("/auth?mode=login&role=" + role + returnQuery);
            else {
              setAttempted(false);
              setVerification(null);
            }
          }}
        />
      ) : (
        <main className="auth-layout">
          <aside className="auth-aside">
            <span className="auth-aside-mark">
              <LockKeyhole size={22} />
            </span>
            <span className="svc-label">비공개 조건 매칭</span>
            <h2>
              필요한 조건부터
              <br />
              차근차근 연결해요.
            </h2>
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
          <section ref={card} className="auth-card" aria-labelledby="auth-title">
            <div className="auth-card-heading">
              <span className="svc-label">바톤 계정</span>
              <h1 id="auth-title">
                {socialSignup && !signupClosed
                  ? `${signupName} 계정으로 가입하기`
                  : mode === "signup"
                    ? "바톤 시작하기"
                    : "바톤에 로그인"}
              </h1>
              {!signupClosed && !restart && (
                <p>
                  {socialSignup
                    ? "역할을 선택하고 약관을 확인해 주세요. 이메일이 같아도 로그인 방법이 다르면 별도 계정이 만들어져요."
                    : mode === "signup"
                      ? "어떤 역할로 이용할지 선택해 주세요."
                      : returnTo && !boardReturnPath(returnTo)
                        ? "로그인이 필요한 화면이에요. 로그인 후 이용 권한이 있으면 원래 화면으로 돌아가요."
                        : "가입할 때 사용한 계정으로 로그인해 주세요."}
                </p>
              )}
            </div>
            {!socialSignup && (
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
            )}
            {mode === "login" && process.env.NODE_ENV === "development" && (
              <div
                className="board-demo-logins"
                role="group"
                aria-label="개발용 미리보기"
              >
                <span>개발용 미리보기</span>
                {previewChoices.map(({ account, label }) => (
                  <button
                    key={account}
                    type="button"
                    disabled={pending}
                    onClick={() => openPreview(account)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {restart ? (
              <div className="auth-waiting">
                <p role="alert" tabIndex={-1}>{restart}</p>
                <a className="auth-submit" href={loginHref}>
                  로그인 화면으로
                </a>
              </div>
            ) : signupClosed ? (
              <div className="auth-waiting">
                <p role="status">
                  <strong>회원가입은 준비 중이에요.</strong>
                  기존 계정으로 로그인해 주세요.
                </p>
                <a className="auth-submit" href={loginHref}>
                  기존 계정으로 로그인
                </a>
                <button type="submit" disabled>
                  이메일로 가입하기
                </button>
              </div>
            ) : (
              <>
                {mode === "signup" && (
                  <div
                    className="auth-role-cards"
                    role="group"
                    aria-label="가입 역할"
                    aria-describedby={roleError ? "auth-role-error" : undefined}
                  >
                    <button
                      type="button"
                      className={role === "owner" ? "selected" : ""}
                      aria-pressed={role === "owner"}
                      disabled={pending}
                      onClick={() => {
                        setRole("owner");
                        clearField("role");
                      }}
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
                      disabled={pending}
                      onClick={() => {
                        setRole("instructor");
                        clearField("role");
                      }}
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
                {roleError && (
                  <small id="auth-role-error" className="auth-error" role="alert">
                    {roleError.message}
                  </small>
                )}
                {canStartSocial && (
                  <>
                    {socialButtons}
                    {!signupEnabled && !socialNotice && (
                      <p className="auth-notice">
                        지금은 기존 회원만 로그인할 수 있어요.
                      </p>
                    )}
                    {socialNotice && (
                      <p role="alert" className="auth-notice">
                        {socialNotice}
                      </p>
                    )}
                    <div className="auth-divider">
                      {mode === "signup"
                        ? "또는 이메일로 가입하기"
                        : "또는 이메일로 로그인"}
                    </div>
                  </>
                )}
                <form onSubmit={submit} noValidate aria-busy={pending}>
                  {!socialSignup && (
                    <>
                      <label className="auth-field">
                        <span id="auth-email-label">이메일</span>
                        <input
                          aria-labelledby="auth-email-label"
                          required
                          autoComplete="email"
                          type="email"
                          value={email}
                          readOnly={pending}
                          onChange={(event) => {
                            setEmail(event.target.value);
                            clearField("email");
                          }}
                          placeholder="name@example.com"
                          aria-invalid={emailInvalid}
                          aria-describedby={
                            emailInvalid ? "auth-email-error" : undefined
                          }
                        />
                        {emailInvalid && (
                          <small id="auth-email-error" className="auth-error">
                            {emailError?.message ??
                              "이메일 주소를 확인해 주세요."}
                          </small>
                        )}
                      </label>
                      <label className="auth-field">
                        <span id="auth-password-label">비밀번호</span>
                        <input
                          aria-labelledby="auth-password-label"
                          required
                          autoComplete={
                            mode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          type="password"
                          value={password}
                          readOnly={pending}
                          onChange={(event) => {
                            setPassword(event.target.value);
                            clearField("password");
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
                          <small
                            id="auth-password-error"
                            className="auth-error"
                          >
                            {passwordError?.message ?? passwordMessage}
                          </small>
                        )}
                      </label>
                    </>
                  )}
                  {mode === "signup" && (
                    <fieldset className="auth-consents" disabled={pending}>
                      <legend className="sr-only">약관 동의</legend>
                      <BulkActions
                        label="필수 약관과 선택 마케팅 수신"
                        onSelect={() => setAllConsents(true)}
                        onClear={() => setAllConsents(false)}
                      />
                      <label>
                        <input
                          type="checkbox"
                          checked={requiredConsent}
                          required
                          onChange={(event) => {
                            setRequiredConsent(event.target.checked);
                            clearField("agreedTerms");
                          }}
                          aria-invalid={consentInvalid}
                          aria-describedby={
                            consentInvalid ? "auth-consent-error" : undefined
                          }
                        />
                        <span>
                          <b>필수</b> 서비스 이용약관 및 개인정보 처리방침에
                          동의합니다. (v{termsVersion})
                        </span>
                      </label>
                      <div className="auth-consent-links">
                        <Link
                          target="_blank"
                          rel="noopener noreferrer"
                          href="/legal/privacy?tab=terms"
                        >
                          이용약관 보기
                        </Link>
                        <Link
                          target="_blank"
                          rel="noopener noreferrer"
                          href="/legal/privacy?tab=privacy"
                        >
                          개인정보 처리방침 보기
                        </Link>
                      </div>
                      {consentInvalid && (
                        <small id="auth-consent-error" className="auth-error">
                          {termsError?.message ??
                            "가입을 계속하려면 필수 약관에 동의해 주세요."}
                        </small>
                      )}
                      <label>
                        <input
                          type="checkbox"
                          checked={updatesConsent}
                          onChange={(event) => {
                            setUpdatesConsent(event.target.checked);
                            clearField("agreedTerms");
                          }}
                        />
                        <span>
                          선택 · 바톤 소식과 제안(마케팅)을 이메일로 받습니다.
                          (v
                          {termsVersion})
                        </span>
                      </label>
                      <p>
                        가입 약관 동의와 개별 매칭의 정보 공개 동의는
                        별개입니다. 상대 정보는 일정 확정 후 양쪽이 각각 동의한
                        경우에만 공개됩니다.
                      </p>
                    </fieldset>
                  )}
                  {mode === "login" && (
                    <div className="auth-options">
                      <label>
                        <input
                          type="checkbox"
                          checked={remember}
                          disabled={pending}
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
                  {notice && (
                    <p className="auth-notice" role="alert" tabIndex={-1}>
                      {notice}
                    </p>
                  )}
                  <button
                    className="auth-submit"
                    type="submit"
                    disabled={pending}
                  >
                    {pending && !startingProvider ? pendingLabel : submitLabel}{" "}
                    <ArrowRight size={17} />
                  </button>
                  {socialSignup && !pending && (
                    <a className="auth-text-button" href={loginHref}>
                      가입하지 않고 로그인 화면으로
                    </a>
                  )}
                  {mode === "login" && (
                    <button
                      type="button"
                      className="auth-text-button"
                      disabled={pending}
                      onClick={() => {
                        setPassword("");
                        setErrors([]);
                        setNotice("");
                        setVerification("resend");
                      }}
                    >
                      인증 메일을 받지 못하셨나요?
                    </button>
                  )}
                </form>
              </>
            )}
            {!canStartSocial && !socialSignup && socialButtons}
          </section>
        </main>
      )}
    </div>
  );
}
