import type { MailChallenge } from "./auth-input";
import { apiRequest } from "./client";
import { invalidResponse } from "./problem";

/** 발송 대상이나 제한 여부와 관계없이 본문 없는 202만 접수로 처리한다. */
export async function requestPasswordReset(email: string) {
  const result = await apiRequest("/password-resets", {
    method: "POST",
    expectedStatus: 202,
    body: { email: email.trim() },
  });
  if (result !== undefined) throw invalidResponse(202);
}

/** 재설정 링크와 새 비밀번호만 보낸다. 새 세션은 직접 다시 로그인할 때 생성된다. */
export async function confirmPasswordReset(
  { action, challengeId, token }: MailChallenge,
  password: string,
) {
  if (action !== "reset-password")
    throw new TypeError("비밀번호 재설정 링크를 확인해 주세요.");
  await apiRequest("/password-resets/confirm", {
    method: "POST",
    expectedStatus: 204,
    body: { challengeId, token, password },
  });
}
