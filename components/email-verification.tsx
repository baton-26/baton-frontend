"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { CheckCircle2, CircleAlert, Mail } from "lucide-react";
import {
  confirmEmail,
  parseVerificationHash,
  resendVerification,
  type EmailChallenge,
} from "@/app/_lib/api/signup";
import { ApiError } from "@/app/_lib/api/problem";
import { sessionMessage } from "./session-message";
import { BatonBrand } from "./site-footer";

/** 이메일 형식 오류만 입력란에 연결하고 서버 장애는 다시 요청할 수 있게 안내한다. */
type ResendStatus =
  | { state: "idle" | "pending" | "accepted" }
  | { state: "error"; message: string; emailInvalid: boolean };

/** 링크가 없거나 유효하지 않을 때에도 이메일을 직접 입력해 다시 요청할 수 있다. */
function ResendForm({ initialEmail = "" }: { initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [status, setStatus] = useState<ResendStatus>({ state: "idle" });
  const pending = status.state === "pending";
  const invalid = status.state === "error" && status.emailInvalid;
  const submitting = useRef(false);

  /** 요청 접수와 실제 메일 도착을 구분한다. 가입 여부와 발송 제한은 안내에 노출하지 않는다. */
  async function resend(event: FormEvent<HTMLFormElement>) {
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
      await resendVerification(email);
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

  return (
    <form onSubmit={resend} aria-busy={pending} noValidate>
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
          aria-describedby={invalid ? "resend-error" : undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            setStatus({ state: "idle" });
          }}
        />
      </label>
      {status.state === "error" && (
        <small id="resend-error" className="auth-error" role="alert">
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
        {pending ? "요청 중…" : "인증 메일 다시 보내기"}
      </button>
    </form>
  );
}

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
        <ResendForm initialEmail={email} />
        <button className="auth-text-button" type="button" onClick={onLogin}>
          로그인 화면으로
        </button>
      </section>
    </main>
  );
}

/** 서버가 성공을 반환한 경우에만 완료 상태를 표시한다. */
type LinkState = "auth" | "confirm" | "invalid" | "verified" | "reset";

/** 로그인 여부와 무관하게 메일 링크를 먼저 처리한다. 비밀값은 DOM, URL 쿼리, 저장소에 복사하지 않는다. */
export function VerificationEntry({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LinkState>("auth");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const challenge = useRef<EmailChallenge | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    /** 링크를 연 것만으로는 서버에 보내지 않는다. 같은 탭에서 다른 메일을 열어도 새 링크로 교체한다. */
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
      challenge.current = parseVerificationHash(hash);
      submitting.current = false;
      setPending(false);
      setError("");
      setState(
        params.get("action") === "reset-password"
          ? "reset"
          : challenge.current
            ? "confirm"
            : "invalid",
      );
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
    if (!active || submitting.current) return;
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

  if (state === "auth") return children;
  const Icon =
    state === "verified"
      ? CheckCircle2
      : state === "invalid"
        ? CircleAlert
        : Mail;
  return (
    <div className="auth-prototype">
      <header className="auth-topbar">
        <BatonBrand href="/" service />
      </header>
      <main className="mail-stage">
        <section className="mail-card" aria-labelledby="link-title">
          <div className="mail-label">
            <Icon size={21} aria-hidden="true" />
            {state === "reset" ? "비밀번호 재설정" : "이메일 인증"}
          </div>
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
              <ResendForm />
            </>
          )}
          {state === "verified" && (
            <>
              <h1 id="link-title">이메일 인증이 완료됐어요.</h1>
              <p>가입한 계정으로 로그인해 주세요.</p>
            </>
          )}
          {state === "reset" && (
            <h1 id="link-title">비밀번호 재설정은 준비 중이에요</h1>
          )}
          <a
            href="/auth?mode=login"
            className={
              state === "verified" ? "auth-submit" : "auth-text-button"
            }
          >
            {state === "verified" ? "로그인하러 가기" : "로그인으로 돌아가기"}
          </a>
        </section>
      </main>
    </div>
  );
}
