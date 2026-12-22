"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, ShieldAlert, KeyRound, Mail } from "lucide-react";
import { passwordHint, type MailChallenge } from "@/app/_lib/api/auth-input";
import { requestPasswordReset } from "@/app/_lib/api/password-reset";
import { resendVerification } from "@/app/_lib/api/signup";
import { ApiError } from "@/app/_lib/api/problem";
import { sessionMessage } from "./session-message";
import { BatonBrand } from "./site-footer";

/** 이메일 형식 오류만 입력란에 연결하고 서버 장애는 다시 요청할 수 있게 안내한다. */
type MailRequestStatus =
  | { state: "idle" | "pending" | "accepted" }
  | { state: "error"; message: string; emailInvalid: boolean };

/** 가입 인증과 비밀번호 재설정에 같은 이메일 입력과 오류 처리를 사용한다. */
export function EmailRequestForm({
  initialEmail = "",
  purpose,
}: {
  initialEmail?: string;
  purpose: MailChallenge["action"];
}) {
  const reset = purpose === "reset-password";
  const send = reset ? requestPasswordReset : resendVerification;
  const [email, setEmail] = useState(initialEmail);
  const [status, setStatus] = useState<MailRequestStatus>({ state: "idle" });
  const pending = status.state === "pending";
  const invalid = status.state === "error" && status.emailInvalid;
  const submitting = useRef(false);

  /** 요청 접수와 실제 메일 도착을 구분한다. 가입 여부와 발송 제한은 안내에 노출하지 않는다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    if (!email.trim()) {
      setStatus({
        state: "error",
        message: "이메일을 입력해 주세요.",
        emailInvalid: true,
      });
      return;
    }
    submitting.current = true;
    setStatus({ state: "pending" });
    try {
      await send(email);
      setStatus({ state: "accepted" });
    } catch (failure) {
      const field =
        failure instanceof ApiError
          ? failure.errors.find((item) => item.field === "email")
          : undefined;
      setStatus({
        state: "error",
        message: field?.message ?? sessionMessage(failure),
        emailInvalid: !!field,
      });
    } finally {
      submitting.current = false;
    }
  }

  if (reset && status.state === "accepted") {
    return (
      <>
        <h1 id="reset-title">재설정 요청을 접수했어요.</h1>
        <p role="status">
          비밀번호를 재설정할 수 있는 계정이면 안내 메일을 받을 수 있어요.
          메일이 보이지 않으면 스팸함도 확인해 주세요.
        </p>
        <p>일정 시간이 지나면 링크가 만료돼요.</p>
        <button
          type="button"
          className="auth-submit"
          onClick={() => setStatus({ state: "idle" })}
        >
          재설정 다시 요청하기
        </button>
      </>
    );
  }

  return (
    <>
      {reset && (
        <>
          <h1 id="reset-title">비밀번호를 잊으셨나요?</h1>
          <p>가입할 때 사용한 이메일 주소를 입력해 주세요.</p>
        </>
      )}
      <form onSubmit={submit} aria-busy={pending} noValidate>
        <label className="auth-field">
          이메일
          <input
            value={email}
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            required
            readOnly={pending}
            aria-invalid={invalid}
            aria-describedby={invalid ? "request-email-error" : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              setStatus({ state: "idle" });
            }}
          />
        </label>
        {status.state === "error" && (
          <small id="request-email-error" className="auth-error" role="alert">
            {status.message}
          </small>
        )}
        {status.state === "accepted" && (
          <p role="status">
            요청을 접수했어요. 인증이 필요한 계정이면 메일을 받을 수 있어요.
            스팸함도 확인해 주세요.
          </p>
        )}
        <button type="submit" className="auth-submit" disabled={pending}>
          {pending
            ? "요청 중…"
            : reset
              ? "재설정 메일 보내기"
              : "인증 메일 다시 보내기"}
        </button>
      </form>
    </>
  );
}

/** 링크를 받은 뒤 사용자가 실제로 진행한 단계만 표시한다. */
export type ResetStep = "reset" | "reset-invalid" | "changed";

/** 재설정 과정에서 공통으로 쓰는 안내 카드와 로그인 복귀 링크다. */
function ResetCard({
  step,
  loginHref = "/auth?mode=login",
  children,
}: {
  step: ResetStep | "request";
  loginHref?: string;
  children: ReactNode;
}) {
  const Icon = {
    request: Mail,
    reset: KeyRound,
    "reset-invalid": ShieldAlert,
    changed: CheckCircle2,
  }[step];
  return (
    <div className="auth-prototype">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
      </header>
      <main className="mail-stage">
        <section
          className="mail-card"
          data-invalid={step === "reset-invalid"}
          aria-labelledby="reset-title"
        >
          <div className="mail-label">
            <Icon size={21} aria-hidden="true" />
            비밀번호 재설정
          </div>
          {children}
          {/* 전체 문서를 다시 열어 메모리의 링크를 지우고 현재 세션을 확인한다. */}
          <a
            className={step === "changed" ? "auth-submit" : "auth-text-button"}
            href={loginHref}
          >
            {step === "changed" ? "로그인하러 가기" : "로그인으로 돌아가기"}
          </a>
        </section>
      </main>
    </div>
  );
}

/** 로그인 여부에 관계없이 사용자가 직접 입력한 주소로만 메일을 요청한다. */
export function PasswordResetRequest({ loginHref }: { loginHref: string }) {
  return (
    <ResetCard step="request" loginHref={loginHref}>
      <EmailRequestForm purpose="reset-password" />
    </ResetCard>
  );
}

/** 링크에 해당하는 새 비밀번호 입력 또는 요청 결과를 표시한다. */
export function PasswordResetLink({
  step,
  onConfirm,
}: {
  step: ResetStep;
  onConfirm: (password: string) => Promise<void>;
}) {
  return (
    <ResetCard step={step}>
      {step === "reset" && <NewPasswordForm onConfirm={onConfirm} />}
      {step === "changed" && (
        <>
          <h1 id="reset-title">비밀번호를 변경했어요.</h1>
          <p role="status">
            다른 기기에서는 모두 로그아웃돼요. 새 비밀번호로 로그인해 주세요.
          </p>
        </>
      )}
      {step === "reset-invalid" && (
        <>
          <h1 id="reset-title">비밀번호를 재설정할 수 없어요</h1>
          <p>
            링크가 만료됐거나 이미 사용됐을 수 있어요. 새 링크를 요청해 주세요.
          </p>
          <a href="/auth?mode=reset" className="auth-submit">
            재설정 다시 요청하기
          </a>
        </>
      )}
    </ResetCard>
  );
}

/** 새 비밀번호는 폼 안에서만 보관한다. 제출이 실패한 경우에만 다시 시도할 수 있다. */
function NewPasswordForm({
  onConfirm,
}: {
  onConfirm: (password: string) => Promise<void>;
}) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [pending, setPending] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const hint = passwordHint(password);
  const invalid = fieldError || (attempted && hint);
  const mismatch = attempted && password !== confirmation;

  /** 같은 링크를 연속으로 전송하지 않도록 요청 직전부터 응답까지 잠근다. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setAttempted(true);
    setError("");
    if (hint || password !== confirmation) return;
    submitting.current = true;
    setPending(true);
    setFieldError("");
    try {
      await onConfirm(password);
    } catch (failure) {
      const field =
        failure instanceof ApiError
          ? failure.errors.find((item) => item.field === "password")
          : undefined;
      if (field) setFieldError(field.message);
      else setError(sessionMessage(failure));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <h1 id="reset-title">새 비밀번호를 입력해 주세요</h1>
      <form onSubmit={submit} aria-busy={pending} noValidate>
        <label className="auth-field">
          <span id="password-label">새 비밀번호</span>
          <input
            type="password"
            aria-labelledby="password-label"
            autoComplete="new-password"
            value={password}
            required
            readOnly={pending}
            placeholder="8자 이상 입력"
            aria-invalid={!!invalid}
            aria-describedby="password-info"
            onChange={(e) => {
              setPassword(e.target.value);
              setFieldError("");
              setError("");
            }}
          />
          <small
            id="password-info"
            className={invalid ? "auth-error" : undefined}
          >
            {invalid || "8자 이상, 72바이트 이내로 입력해 주세요."}
          </small>
        </label>
        <label className="auth-field">
          <span id="confirmation-label">새 비밀번호 확인</span>
          <input
            type="password"
            autoComplete="new-password"
            value={confirmation}
            aria-labelledby="confirmation-label"
            required
            readOnly={pending}
            placeholder="한 번 더 입력"
            aria-invalid={mismatch}
            aria-describedby={mismatch ? "confirmation-error" : undefined}
            onChange={(e) => {
              setConfirmation(e.target.value);
              setError("");
            }}
          />
          {mismatch && (
            <small id="confirmation-error" className="auth-error">
              새 비밀번호가 일치하지 않아요.
            </small>
          )}
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={pending}>
          {pending ? "변경 중…" : "비밀번호 변경하기"}
        </button>
      </form>
    </>
  );
}
