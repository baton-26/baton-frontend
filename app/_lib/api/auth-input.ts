/** 링크를 연 탭의 메모리에서만 사용하며 가입·알림 주소 인증과 재설정 목적을 구분한다. */
export type MailChallenge = {
  action: "verify-email" | "reset-password" | "verify-notification-email";
  challengeId: string;
  token: string;
};

export const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

/** 가입과 재설정에 동일한 PasswordPolicy를 적용한다. 비밀번호 공백도 입력값의 일부다. */
export function passwordHint(value: string) {
  if (value.length < 8) return "비밀번호는 8자 이상 입력해 주세요.";
  if (new TextEncoder().encode(value).length > 72)
    return "비밀번호는 72바이트 이내로 입력해 주세요. 한글은 한 글자에 보통 3바이트예요.";
}

/** 백엔드가 발급한 목적, UUID, 일회용 토큰만 받는다. 누락·중복된 값은 전송하지 않는다. */
export function parseMailLink(hash: string): MailChallenge | null {
  if (!hash.startsWith("#")) return null;
  const values = new URLSearchParams(hash.slice(1));
  const action = values.get("action");
  const challengeId = values.get("challengeId");
  const token = values.get("token");
  if (
    values.size !== 3 ||
    (action !== "verify-email" &&
      action !== "reset-password" &&
      action !== "verify-notification-email") ||
    !challengeId ||
    !uuid.test(challengeId) ||
    !token ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
  )
    return null;
  return { action, challengeId, token };
}
