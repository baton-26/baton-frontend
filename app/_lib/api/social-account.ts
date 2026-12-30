import { choice, nullable, record } from "./member-data";
import { ApiError, invalidResponse } from "./problem";
import { memberRequest, type WebMember } from "./session";

export const notificationEmailPath = "/accounts/me/notification-email";
export const socialNames = { GOOGLE: "Google", NAVER: "네이버" } as const;

/** 로그인 수단은 서버가 판단하며 알림 주소가 없어도 소셜 계정일 수 있다. */
export type SocialAccount = {
  provider: keyof typeof socialNames;
  email: string | null;
  verified: boolean;
};

/** 로그인한 일반 회원 전용 조회다. 이 GET에서 명세가 정한 403만 이메일 계정으로 구분한다. */
export async function socialAccount(
  user: WebMember,
  signal: AbortSignal,
): Promise<SocialAccount | null> {
  if (user.role === "OPERATOR") throw new TypeError("일반 회원 전용 조회입니다.");
  let value: unknown;
  try {
    value = await memberRequest(user, notificationEmailPath, {
      expectedStatus: 200,
      signal,
    });
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 403 &&
      error.code === "AUTH_FORBIDDEN"
    )
      return null;
    throw error;
  }
  const data = record(value);
  const provider = choice(data.provider, ["GOOGLE", "NAVER"] as const);
  const email = nullable(data.email);
  if (
    typeof data.verified !== "boolean" ||
    (email === null ? data.verified : !email.trim())
  )
    throw invalidResponse(200);
  return { provider, email, verified: data.verified };
}
