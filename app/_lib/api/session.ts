import { apiRequest, type ApiRequest } from "./client";
import { ApiError, invalidResponse } from "./problem";
import { registration, type Registration } from "./signup";

/** 로그인, 재발급, 현재 회원 조회에서 공통으로 받는 공개 필드다. */
export type WebMember = {
  id: string;
  role: "OWNER" | "INSTRUCTOR" | "OPERATOR";
};

/** 웹 로그인에는 가입 역할이나 앱용 토큰을 보내지 않는다. */
export type LoginInput = {
  email: string;
  password: string;
  rememberMe: boolean;
};

/** 서버에서 확인한 회원 번호와 역할만 화면으로 전달한다. */
function member(value: unknown, status = 200): WebMember {
  if (
    !value ||
    typeof value !== "object" ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value.id) ||
    !("role" in value) ||
    (value.role !== "OWNER" &&
      value.role !== "INSTRUCTOR" &&
      value.role !== "OPERATOR")
  )
    throw invalidResponse(status);
  return { id: value.id, role: value.role };
}

/** 쿠키를 교체하는 요청은 같은 출처의 다른 탭과도 순서를 맞춘다. */
async function changeSession<T>(action: () => Promise<T>): Promise<T> {
  if (typeof window === "undefined")
    throw new Error("브라우저에서만 로그인할 수 있습니다.");
  return navigator.locks
    ? navigator.locks.request("baton:web-session", action)
    : action();
}

/** 발급 응답과 실제 쿠키로 확인한 계정이 일치해야 회원 화면을 연다. */
async function confirmSession(user: WebMember) {
  const current = await readMember();
  checkMember(user, current);
  return current;
}

/** 이메일과 비밀번호로 로그인한 뒤 현재 계정을 확인한다. */
export function login({ email, password, rememberMe }: LoginInput) {
  return changeSession(async () => {
    const user = member(
      await apiRequest("/auth/login", {
        method: "POST",
        body: { email: email.trim(), password, rememberMe },
      }),
    );
    return confirmSession(user);
  });
}

const authorizationEndpoints = {
  google: "https://accounts.google.com/o/oauth2/v2/auth",
  naver: "https://nid.naver.com/oauth2/authorize",
};

/** 시작 경로와 인증 주소를 확인할 수 있는 웹 로그인 제공자다. */
export type SocialProvider = keyof typeof authorizationEndpoints;

/** 사용자가 선택한 제공자의 인증 주소만 허용하고 서버가 만든 쿼리를 그대로 전달한다. */
export async function startSocialLogin(
  provider: SocialProvider,
  rememberMe: boolean,
  signal?: AbortSignal,
) {
  if (!Object.hasOwn(authorizationEndpoints, provider))
    throw new TypeError("지원하지 않는 로그인 방법입니다.");
  const result = await apiRequest(`/auth/social/${provider}/start`, {
    method: "POST",
    body: { rememberMe },
    expectedStatus: 200,
    signal,
  });
  if (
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
  if (
    target.origin + target.pathname !== authorizationEndpoints[provider] ||
    target.username ||
    target.password ||
    target.hash ||
    target.searchParams.getAll("state").length !== 1 ||
    !target.searchParams.get("state")?.trim()
  )
    throw invalidResponse(200);
  return result.authorizationUrl;
}

/** 본인 확인은 임시 쿠키로만 한다. 한 번 소비한 가입 요청은 재전송하지 않는다. */
export function completeSocialSignup(input: Registration) {
  return changeSession(async () => {
    const body = registration(input);
    const user = member(
      await apiRequest("/accounts/social", {
        method: "POST",
        body,
        expectedStatus: 201,
      }),
      201,
    );
    if (user.role !== body.role) throw invalidResponse(201);
    return confirmSession(user);
  });
}

/** 만료된 접근 쿠키로도 로그아웃할 수 있다. 실패한 요청은 재발급하거나 반복하지 않는다. */
export function logout() {
  return changeSession(async () => {
    const result = await apiRequest("/auth/logout", { method: "POST" });
    if (result !== undefined) throw invalidResponse(200);
  });
}

/** 쿠키의 유효성만 확인한다. 재발급 중 이 함수가 다시 재발급을 시작하지 않게 한다. */
async function readMember() {
  return member(await apiRequest("/auth/me"));
}

/** 401 중 백엔드가 서명과 세션을 검증하고 만료를 알린 경우만 갱신한다. */
function expired(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    error.code === "AUTH_ACCESS_EXPIRED"
  );
}

/** 다른 계정으로 바뀌었다면 이전 화면의 입력을 새 계정으로 제출하지 않는다. */
function checkMember(expected: WebMember, actual: WebMember) {
  if (expected.id !== actual.id || expected.role !== actual.role) {
    throw new ApiError(
      401,
      "AUTH_LOGIN_REQUIRED",
      "계정이 변경됐어요. 다시 로그인해 주세요.",
    );
  }
}

let checking: Promise<WebMember> | undefined;

/** 탭 안에서 조회를 공유한다. 다른 탭이 갱신했을 수 있어 잠금을 받은 뒤 현재 쿠키로 만료를 확인한다. */
export function currentSession() {
  checking ??= changeSession(async () => {
    try {
      return await readMember();
    } catch (error) {
      if (!expired(error)) throw error;
    }
    const renewed = member(
      await apiRequest("/auth/refresh", { method: "POST" }),
    );
    // 재시도는 이 catch 밖에서 한 번만 한다. 갱신 실패나 다시 만료된 경우에는 반복하지 않는다.
    const current = await readMember();
    checkMember(renewed, current);
    return current;
  }).finally(() => {
    checking = undefined;
  });
  return checking;
}

/** 회원 전용 업무 API의 재시도에만 적용한다. 로그인, 로그아웃, 재발급은 이 경로를 거치지 않는다. */
export async function memberRequest(
  user: WebMember,
  path: string,
  options: ApiRequest = {},
) {
  if (/^\/auth(?:[/?]|$)/.test(path))
    throw new TypeError("전용 인증 함수를 사용해 주세요.");
  try {
    return await apiRequest(path, options);
  } catch (error) {
    if (!expired(error)) throw error;
    options.signal?.throwIfAborted();
    // 다른 요청이 기다리는 재발급은 취소하지 않고 내 요청만 다시 보낼지 판단한다.
    checkMember(user, await currentSession());
    return apiRequest(path, options);
  }
}
