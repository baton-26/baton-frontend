import { apiRequest } from "./client";
import { record } from "./member-data";
import { ApiError, invalidResponse } from "./problem";
import { currentSession, memberRequest, type WebMember } from "./session";
import type { SocialAccount } from "./social-account";
import { authorizationUrl } from "./social-redirect";

const path = "/accounts/me/withdraw/social";

/** 서버가 고른 제공자가 본인 계정과 일치할 때만 재인증 화면으로 이동한다. */
export async function startWithdrawal(
  user: WebMember,
  provider: SocialAccount["provider"],
  signal: AbortSignal,
) {
  const result = await memberRequest(user, path + "/start", {
    method: "POST",
    body: {},
    expectedStatus: 200,
    signal,
  });
  return authorizationUrl(provider === "GOOGLE" ? "google" : "naver", result);
}

/** 바톤 탈퇴 성공과 외부 연결 해제 여부를 분리한다. */
export type WithdrawalResult = {
  provider: SocialAccount["provider"];
  disconnected: boolean;
};

/** 최종 요청 전 같은 회원인지 확인하고 응답 유실이나 만료 시 최종 POST를 반복하지 않는다. */
export async function confirmWithdrawal(
  user: WebMember,
  provider: SocialAccount["provider"],
  signal: AbortSignal,
): Promise<WithdrawalResult> {
  const current = await currentSession();
  if (current.id !== user.id || current.role !== user.role)
    throw new ApiError(401, "AUTH_LOGIN_REQUIRED", "로그인한 계정이 변경됐어요.");
  const result = record(await apiRequest(path + "/confirm", {
    method: "POST",
    body: { confirmed: true },
    expectedStatus: 200,
    signal,
  }));
  if (result.provider !== provider || typeof result.disconnected !== "boolean")
    throw invalidResponse(200);
  return { provider, disconnected: result.disconnected };
}
