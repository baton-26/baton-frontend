import { useState } from "react";
import type { MailChallenge } from "@/app/_lib/api/auth-input";
import { confirmNotificationEmail } from "@/app/_lib/api/notification-email";
import { getSettings } from "@/app/_lib/api/notification-settings";
import { socialAccount, socialNames } from "@/app/_lib/api/social-account";
import type { WebMember } from "@/app/_lib/api/session";
import { AccountMethod } from "./member/account-method";
import { useMemberAction } from "./member/workspace";
import { WebSession, useWebMember } from "./web-session";
import { BatonBrand } from "./site-footer";

const settingsPath = "/account?state=alerts";

/** 로그인 화면으로 이동할 때 링크의 일회용 값은 전달하지 않는다. */
export function NotificationEmailLink({ challenge }: { challenge: MailChallenge | null }) {
  return (
    <div className="auth-prototype">
      <header className="auth-topbar"><BatonBrand href="/" service /></header>
      <main className="mail-stage">
        <section className="mail-card" aria-labelledby="notification-title">
          <h1 id="notification-title">알림 이메일 인증</h1>
          {!challenge ? (
            <>
              <p role="alert">링크가 올바르지 않아요. 알림 설정에서 새 메일을 요청해 주세요.</p>
              <a href={settingsPath}>알림 설정으로</a>
            </>
          ) : (
            <WebSession guest={
              <>
                <p>인증 메일을 요청한 계정으로 로그인한 뒤 메일의 링크를 다시 열어 주세요.</p>
                <a href="/auth?mode=login">로그인하기</a>
              </>
            }>
              <CheckOwner challenge={challenge} />
            </WebSession>
          )}
        </section>
      </main>
    </div>
  );
}

/** 운영자와 이메일 회원은 소셜 주소 인증을 제출할 수 없다. 최종 소유권은 서버가 검증한다. */
function CheckOwner({ challenge }: { challenge: MailChallenge }) {
  const user = useWebMember();
  const unavailable = (
    <>
      <p role="alert">인증 메일을 요청한 소셜 계정으로 로그인한 뒤 링크를 다시 열어 주세요.</p>
      <a href="/account">내 계정으로</a>
    </>
  );
  if (!user || user.role === "OPERATOR") return unavailable;
  return (
    <AccountMethod user={user}>
      {(account) => account ? (
        <ConfirmAddress user={user} challenge={challenge} provider={socialNames[account.provider]} />
      ) : unavailable}
    </AccountMethod>
  );
}

/** 명시적으로 확인한 경우에만 인증하며 성공 후 조회 실패로 인증을 재전송하지 않는다. */
function ConfirmAddress({ user, challenge, provider }: {
  user: WebMember;
  challenge: MailChallenge;
  provider: string;
}) {
  const action = useMemberAction();
  const [confirmed, setConfirmed] = useState(false);
  const [summary, setSummary] = useState("");

  /** 변경된 회원 버전과 알림 주소를 서버에서 다시 읽는다. */
  async function submit(signal: AbortSignal) {
    await confirmNotificationEmail(user, challenge, signal);
    if (signal.aborted) return "";
    setConfirmed(true);
    const [account, settings] = await Promise.all([
      socialAccount(user, signal),
      getSettings(user, signal),
    ]);
    if (!account?.verified) return "알림 설정에서 현재 주소를 확인해 주세요.";
    return settings.email
      ? "인증한 주소로 선택한 소식을 받아요."
      : "현재 이메일 알림은 꺼져 있어요. 알림 설정에서 켤 수 있어요.";
  }

  if (confirmed)
    return (
      <>
        <p role="status">알림 이메일을 인증했어요.</p>
        <p>{action.error ? "알림 설정에서 최신 상태를 확인해 주세요." : summary}</p>
        <a href={settingsPath}>알림 설정으로</a>
      </>
    );
  if (action.error)
    return (
      <>
        <p role="alert">
          {action.error.code === "ACCOUNT_EMAIL_VERIFICATION_INVALID"
            ? "만료되었거나 이 계정의 인증 링크가 아니에요. 요청한 계정과 최신 메일을 확인해 주세요."
            : "인증 결과를 확인할 수 없어요. 알림 설정에서 주소를 확인해 주세요."}
        </p>
        <a href={settingsPath}>알림 설정으로</a>
      </>
    );
  return (
    <>
      <p>{provider} 계정으로 로그인했어요. 직접 요청한 메일이라면 이 주소를 알림 이메일로 인증해 주세요.</p>
      <button
        className="auth-submit"
        disabled={action.busy}
        onClick={() => action.run(submit, setSummary)}
      >
        {action.busy ? "인증 중…" : "알림 이메일 인증하기"}
      </button>
      {!action.busy && <a href={settingsPath}>취소</a>}
    </>
  );
}
