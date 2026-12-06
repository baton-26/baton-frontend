"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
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
import { useState, type FormEvent } from "react";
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

/** Show login by default; the signup URL exposes role selection and consent. */
export function AuthPrototype({
  initialRole = "owner",
  initialMode = "login",
  returnTo,
}: {
  initialRole?: string;
  initialMode?: string;
  returnTo?: string;
}) {
  return (
    <AuthForm
      key={`${initialRole}:${initialMode}`}
      initialRole={initialRole}
      initialMode={initialMode}
      returnTo={returnTo}
    />
  );
}

/** 화면을 전환하면 입력을 초기화하고 역할별 검증 절차를 시작한다. */
function AuthForm({
  initialRole,
  initialMode,
  returnTo,
}: {
  initialRole: string;
  initialMode: string;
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
  const [submitted, setSubmitted] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [notice, setNotice] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const returnQuery = returnTo
    ? "&returnTo=" + encodeURIComponent(returnTo)
    : "";

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const emailInvalid = attempted && !emailValid;
  const passwordValid =
    mode === "signup" ? password.length >= 8 : password.length > 0;
  const passwordInvalid = attempted && !passwordValid;
  const consentInvalid = attempted && mode === "signup" && !requiredConsent;
  const isValid =
    emailValid && passwordValid && (mode === "login" || requiredConsent);

  /** 예시 계정의 권한은 서버에서 확인하고, 일반 미리보기에는 실제 자격 증명을 보내지 않는다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signingIn) return;
    setAttempted(true);
    setNotice("");
    if (!isValid) return;
    if (mode === "signup") {
      storePreviewRole(role);
      setPassword("");
      setSubmitted(true);
      return;
    }
    setSigningIn(true);
    try {
      const demoRole = demoAccountRole(email);
      if (demoRole) {
        const verified = await signInBoardExample(email, password);
        if (!verified) {
          setNotice("예시 계정의 비밀번호를 확인해 주세요.");
          return;
        }
        storePreviewRole(verified);
        announceBoardSessionChange();
        window.location.replace(
          returnTo ?? "/?state=logged-in&role=" + verified,
        );
      } else if (returnTo) {
        setNotice("공고를 미리 보려면 아래의 예시 계정을 선택해 주세요.");
      } else {
        await signOutBoardExample();
        storePreviewRole(role);
        announceBoardSessionChange();
        router.push("/?state=logged-in&role=" + role);
      }
    } catch {
      setNotice("로그인하지 못했어요. 다시 시도해 주세요.");
    } finally {
      setSigningIn(false);
    }
  }

  /** 테스트 전용 계정을 채우고 명시적인 로그인 버튼 입력을 기다린다. */
  function fillExample(value: "owner" | "instructor") {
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
          {submitted ? (
            <div className="auth-success">
              <span className="auth-success-icon">
                <Check size={24} />
              </span>
              <span className="svc-label">가입 안내</span>
              <h1 id="auth-title">이메일을 확인해 주세요</h1>
              <p>
                <b>{email}</b> 주소로 확인 안내를 보냈다는 데모 화면입니다. 실제
                이메일은 전송되지 않았습니다.
              </p>
              <div className="auth-success-next">
                <span>다음 단계</span>
                <b>
                  {role === "owner"
                    ? "학원 정보와 인증 서류 등록"
                    : "희망 과목·지역·일정 등록"}
                </b>
              </div>
              <Link
                className="svc-btn primary"
                href={
                  returnTo
                    ? "/auth?role=" + role + returnQuery
                    : role === "owner"
                      ? "/owner/academy"
                      : "/instructor/profile"
                }
              >
                계속하기 <ArrowRight size={16} />
              </Link>
              <button
                className="auth-text-button"
                onClick={() => setSubmitted(false)}
              >
                가입 정보로 돌아가기
              </button>
            </div>
          ) : (
            <>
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
              {mode === "login" && (
                <div
                  className="board-demo-logins"
                  role="group"
                  aria-label="공고 미리보기 계정"
                >
                  <span>공고 미리보기</span>
                  <button
                    type="button"
                    onClick={() => fillExample("instructor")}
                  >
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
                      <small>구인 조건을 등록하고 제안</small>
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
                      <small>희망 조건을 등록하고 제안 확인</small>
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
              <form onSubmit={submit} noValidate>
                <label className="auth-field">
                  <span id="auth-email-label">이메일</span>
                  <input
                    aria-labelledby="auth-email-label"
                    autoComplete="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@example.com"
                    aria-invalid={emailInvalid}
                    aria-describedby={
                      emailInvalid ? "auth-email-error" : undefined
                    }
                  />
                  {emailInvalid && (
                    <small id="auth-email-error" className="auth-error">
                      이메일 주소를 확인해 주세요.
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
                    onChange={(event) => setPassword(event.target.value)}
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
                      {mode === "signup"
                        ? "비밀번호는 8자 이상 입력해 주세요."
                        : "비밀번호를 입력해 주세요."}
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
                        선택 · 바톤 소식과 제안 알림을 이메일로 받습니다.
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
                  <button
                    type="button"
                    className="auth-forgot"
                    onClick={() =>
                      setNotice(
                        "비밀번호 재설정 안내를 이메일로 보내는 데모입니다.",
                      )
                    }
                  >
                    비밀번호를 잊으셨나요?
                  </button>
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
                  {mode === "signup" ? "이메일로 가입하기" : "로그인"}{" "}
                  <ArrowRight size={17} />
                </button>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
