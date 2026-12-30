import { useState, type FormEvent } from "react";
import { requestNotificationEmail } from "@/app/_lib/api/notification-email";
import type { SocialAccount } from "@/app/_lib/api/social-account";
import type { WebMember } from "@/app/_lib/api/session";
import { useMemberAction } from "./workspace";

/** 수신 설정 저장과 주소 인증 요청을 분리하고 인증 전에는 현재 주소를 유지한다. */
export function NotificationAddress({
  user,
  account,
}: {
  user: WebMember;
  account: SocialAccount;
}) {
  const [input, setInput] = useState(account.verified ? "" : account.email ?? "");
  const [requested, setRequested] = useState("");
  const [attempted, setAttempted] = useState(false);
  const action = useMemberAction();
  const email = input.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
  const invalid = (attempted && !valid) || action.error?.status === 400;

  /** 이전 요청의 접수는 주소 변경 완료를 의미하지 않는다. */
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    if (!valid || action.busy) return;
    action.run(
      (signal) => requestNotificationEmail(user, email, signal),
      () => setRequested(email),
      "인증 메일 요청을 접수했어요. 24시간 안에 같은 계정으로 메일의 링크를 열어 주세요. 메일이 오지 않으면 스팸함을 확인하고 1분 후 다시 요청해 주세요.",
    );
  }

  return (
    <section className="member-stack" aria-labelledby="address-heading">
      <div className="member-row">
        <h3 id="address-heading">알림 이메일 주소</h3>
        <span className="member-badge">
          {account.verified ? "인증 완료" : account.email ? "인증 필요" : "미등록"}
        </span>
      </div>
      {account.email && <strong>{account.email}</strong>}
      <p className="cf-hint">
        {account.verified
          ? "새 주소를 인증하기 전까지 기존 주소로 알림을 받아요."
          : "이메일 알림을 받으려면 주소를 인증해 주세요."} 로그인 방법과 알림 수신 설정은 그대로 유지돼요.
      </p>
      <form className="member-stack" onSubmit={send} noValidate>
        <label className="cf-field">
          {account.verified ? "새 이메일 주소" : "인증할 이메일 주소"}
          <input
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="name@example.com"
            value={input}
            disabled={action.busy}
            aria-invalid={invalid}
            aria-describedby={invalid ? "address-error" : undefined}
            onChange={(event) => {
              action.clear();
              setAttempted(false);
              setInput(event.target.value);
            }}
          />
        </label>
        {invalid && (
          <p id="address-error" className="cf-error" role="alert">
            이메일 주소를 확인해 주세요.
          </p>
        )}
        <div className="member-actions">
          <button type="submit" className="svc-btn outline" disabled={action.busy}>
            {action.busy ? "요청 중…" : requested && requested === email
              ? "인증 메일 다시 받기" : "인증 메일 받기"}
          </button>
        </div>
        {action.error && !invalid && (
          <p role="alert" className="cf-error">
            인증 메일 요청을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.
          </p>
        )}
        {action.notice && <p className="member-response" role="status">{action.notice}</p>}
      </form>
    </section>
  );
}
