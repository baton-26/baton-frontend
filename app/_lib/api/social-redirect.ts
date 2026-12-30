import { invalidResponse } from "./problem";

const authorizationEndpoints = {
  google: "https://accounts.google.com/o/oauth2/v2/auth",
  naver: "https://nid.naver.com/oauth2/authorize",
};

/** 웹에서 인증 주소를 확인할 수 있는 제공자다. */
export type SocialProvider = keyof typeof authorizationEndpoints;

/** 요청 전과 브라우저 복귀 시 모두 같은 제공자 목록을 사용한다. */
export function isSocialProvider(value: unknown): value is SocialProvider {
  return typeof value === "string" && Object.hasOwn(authorizationEndpoints, value);
}

/** 로그인과 재인증에서 발급받은 주소를 검증하되 서버의 인코딩은 그대로 유지한다. */
export function authorizationUrl(provider: SocialProvider, result: unknown) {
  if (
    !isSocialProvider(provider) ||
    !result ||
    typeof result !== "object" ||
    !("authorizationUrl" in result) ||
    typeof result.authorizationUrl !== "string"
  )
    throw invalidResponse(200);

  let target: URL;
  try {
    target = new URL(result.authorizationUrl);
  } catch {
    throw invalidResponse(200);
  }
  const states = target.searchParams.getAll("state");
  const callbacks = target.searchParams.getAll("redirect_uri");
  if (
    target.origin + target.pathname !== authorizationEndpoints[provider] ||
    target.username ||
    target.password ||
    target.hash ||
    states.length !== 1 ||
    !states[0].trim() ||
    callbacks.length > 1 ||
    (callbacks.length === 1 &&
      callbacks[0] !== window.location.origin + "/api/v1/auth/social/" + provider + "/callback")
  )
    throw invalidResponse(200);
  return result.authorizationUrl;
}
