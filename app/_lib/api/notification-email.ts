import type { MailChallenge } from "./auth-input";
import { notificationEmailPath } from "./social-account";
import { memberRequest, type WebMember } from "./session";

/** 입력값은 주소 하나만 사용하고 회원과 현재 주소는 서버가 결정한다. */
export function requestNotificationEmail(
  user: WebMember,
  email: string,
  signal: AbortSignal,
) {
  return memberRequest(user, notificationEmailPath + "/verifications", {
    method: "POST",
    body: { email: email.trim() },
    expectedStatus: 204,
    signal,
  });
}

/** 가입 인증과 비밀번호 재설정 링크가 알림 주소 변경에 쓰이지 않도록 구분한다. */
export async function confirmNotificationEmail(
  user: WebMember,
  { action, challengeId, token }: MailChallenge,
  signal: AbortSignal,
) {
  if (action !== "verify-notification-email")
    throw new TypeError("알림 이메일 인증 링크를 확인해 주세요.");
  await memberRequest(user, notificationEmailPath + "/confirm", {
    method: "POST",
    body: { challengeId, token },
    expectedStatus: 204,
    signal,
  });
}
