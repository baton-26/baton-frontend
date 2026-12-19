"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Mail, CircleAlert, KeyRound } from "lucide-react";

const steps = {
  verify: [
    "회원가입 · 이메일 인증",
    "인증 메일을 보냈어요.",
    "메일의 링크를 눌러 가입을 완료해 주세요.",
  ],
  resent: [
    "회원가입 · 이메일 인증",
    "인증 메일을 다시 보냈어요.",
    "가장 최근에 받은 메일의 링크를 눌러 가입을 완료해 주세요.",
  ],
  inbox: [
    "받은 메일 예시",
    "이메일을 인증해 주세요",
    "아래 링크를 눌러 가입을 완료해 주세요.",
  ],
  verified: [
    "이메일 인증",
    "이메일 인증이 완료됐어요.",
    "가입한 계정으로 로그인해 주세요.",
  ],
  expired: [
    "이메일 인증",
    "이메일을 인증할 수 없어요",
    "링크가 만료됐거나 이미 사용한 링크예요. 새 인증 메일을 요청한 뒤 가장 최근에 받은 링크를 눌러 주세요.",
  ],
  reset: [
    "비밀번호 재설정",
    "비밀번호를 잊으셨나요?",
    "가입할 때 사용한 이메일 주소를 입력해 주세요.",
  ],
  sent: [
    "비밀번호 재설정",
    "가입된 이메일이라면 재설정 메일을 보냈어요.",
    "메일에 있는 링크에서 새 비밀번호를 입력해 주세요.",
  ],
  recovery: [
    "받은 메일 예시",
    "비밀번호를 다시 설정해 주세요",
    "아래 링크를 눌러 새 비밀번호를 입력해 주세요.",
  ],
  password: [
    "비밀번호 재설정",
    "새 비밀번호를 입력해 주세요",
    "실제 비밀번호 대신 예시 값을 입력해 주세요.",
  ],
  changed: [
    "비밀번호 재설정",
    "비밀번호를 변경했어요.",
    "다른 기기에서는 모두 로그아웃돼요. 새 비밀번호로 로그인해 주세요.",
  ],
  invalid: [
    "비밀번호 재설정",
    "비밀번호를 재설정할 수 없어요",
    "링크가 만료됐거나 이미 사용한 링크예요.",
  ],
};
type Step = keyof typeof steps;
/** 허용한 화면 이름만 URL로 연다. URL은 실제 인증에 쓰지 않는다. */
export function isMailStep(value: string): value is Step {
  return Object.hasOwn(steps, value);
}

/** 메일 발송부터 만료·재요청까지 체험한다. 이메일과 비밀번호는 브라우저 밖으로 전송하지 않는다. */
export function MailFlow({ step, query }: { step: Step; query: string }) {
  const router = useRouter();
  const [label, title, description] = steps[step];
  const expired = step === "expired" || step === "invalid";
  const complete = step === "verified" || step === "changed";
  const verify = step === "verify" || step === "resent";
  const inbox = step === "inbox" || step === "recovery";
  const password = step === "password";
  const Icon = expired
    ? CircleAlert
    : complete
      ? CheckCircle2
      : password
        ? KeyRound
        : Mail;
  /** 실제 입력 정보 없이 역할과 허용된 복귀 주소만 유지한다. */
  function to(target: Step | "login" | "unverified") {
    return "/auth?mode=" + target + query;
  }
  return (
    <main className="mail-stage">
      <section aria-labelledby="mail-title" className="mail-card">
        <p>개발용 미리보기예요. 이메일 발송과 계정 변경은 진행되지 않아요.</p>
        <div className="mail-label">
          <Icon size={21} aria-hidden="true" />
          {label}
        </div>
        <h1 id="mail-title">{title}</h1>
        <p>{description}</p>
        {(verify || step === "sent" || inbox) && (
          <p>일정 시간이 지나면 링크가 만료돼요.</p>
        )}
        {(step === "reset" || password) && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              event.currentTarget.reset();
              router.push(to(password ? "changed" : "sent"));
            }}
          >
            <label className="auth-field">
              {password ? "새 비밀번호" : "이메일"}
              <input
                type={password ? "password" : "email"}
                required
                minLength={password ? 8 : undefined}
                autoComplete={password ? "new-password" : "email"}
                placeholder={password ? "새 비밀번호 입력" : "name@example.com"}
              />
              {password && <small>8자 이상 입력해 주세요.</small>}
            </label>
            <button className="auth-submit" type="submit">
              {password ? "완료" : "보내기"}
            </button>
          </form>
        )}
        {inbox && (
          <>
            <Link
              className="auth-submit"
              href={to(step === "inbox" ? "verified" : "password")}
            >
              {step === "inbox" ? "이메일 인증하기" : "새 비밀번호 입력"}
            </Link>
            <Link href={to(step === "inbox" ? "expired" : "invalid")}>
              만료되거나 사용한 링크 예시 보기
            </Link>
          </>
        )}
        {(verify || step === "expired") && (
          <Link
            className="auth-submit"
            href={to(step === "resent" ? "verify" : "resent")}
          >
            인증 메일 다시 보내기
          </Link>
        )}
        {(step === "sent" || step === "invalid") && (
          <Link className="auth-submit" href={to("reset")}>
            재설정 다시 요청하기
          </Link>
        )}
        {(complete || verify || step === "sent" || step === "reset") && (
          <Link
            className={complete ? "auth-submit" : ""}
            href={to(verify ? "unverified" : "login")}
          >
            {complete
              ? "로그인하러 가기"
              : step === "verify"
                ? "로그인 화면으로"
                : "로그인으로 돌아가기"}
          </Link>
        )}
        <aside>
          프로토타입 전용 · 실제 메일 발송과 계정 변경은 이루어지지 않아요.
          {(verify || step === "sent") && (
            <Link href={to(verify ? "inbox" : "recovery")}>
              받은 메일 예시 보기
            </Link>
          )}
        </aside>
      </section>
    </main>
  );
}
