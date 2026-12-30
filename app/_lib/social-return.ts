import { returnPath } from "./access";
import { isSocialProvider, type SocialProvider } from "./api/social-redirect";

const key = "baton:social-return";

/** 탈퇴 재인증에는 시작 화면만 필요하며 회원 정보나 인증 결과를 저장하지 않는다. */
type SocialStart =
  | { mode: "withdrawal" }
  | {
      mode: "login" | "signup";
      provider: SocialProvider;
      role: "owner" | "instructor";
      returnTo?: string;
    };

/** 외부 인증 중 현재 탭의 화면 선택만 기억한다. 인증 정보와 약관 동의는 저장하지 않는다. */
export function rememberSocialReturn(start: SocialStart) {
  try {
    const context = start.mode === "withdrawal"
      ? { mode: start.mode }
      : {
          mode: start.mode,
          provider: start.provider,
          role: start.role,
          returnTo: returnPath(start.returnTo),
        };
    sessionStorage.setItem(
      key,
      JSON.stringify({ ...context, savedAt: Date.now() }),
    );
  } catch {
    // 저장소를 사용할 수 없어도 인증 후 서버가 확인한 역할의 홈으로 갈 수 있다.
  }
}

/** 브라우저 저장값은 신뢰하지 않고 유효 시간과 내부 이동 경로를 다시 확인한다. */
function readSocialStart(): SocialStart | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (!Number.isFinite(value?.savedAt)) return;
    const elapsed = Date.now() - value.savedAt;
    if (elapsed < 0 || elapsed >= 10 * 60 * 1000) return;
    if (value.mode === "withdrawal") return { mode: "withdrawal" };
    const provider: unknown = value.provider;
    if (!isSocialProvider(provider)) return;
    return {
      mode: value.mode === "signup" ? "signup" : "login",
      provider,
      role: value.role === "instructor" ? "instructor" : "owner",
      returnTo: returnPath(value.returnTo),
    };
  } catch {
    return;
  }
}

/** 로그인·가입 성공 화면에서는 활성화된 제공자의 선택만 복원한다. */
export function socialReturn(enabled?: readonly SocialProvider[]) {
  const start = readSocialStart();
  if (!start || start.mode === "withdrawal") return;
  if (enabled && !enabled.includes(start.provider)) return;
  return start;
}

/** 소셜 오류는 안내만 표시한다. 중복되거나 알 수 없는 값은 일반 실패로 처리한다. */
export function consumeSocialError(params: URLSearchParams) {
  if (!params.getAll("action").includes("social-error")) return;
  const start = readSocialStart();
  clearSocialReturn();
  const cancelled = params.size === 2 && params.get("reason") === "cancelled";
  if (start?.mode === "withdrawal")
    return { cancelled, href: "/account/protection", label: "회원 보호로 돌아가기" };

  const mode = start?.mode ?? "login";
  const query = new URLSearchParams({ mode });
  if (start) query.set("role", start.role);
  if (start?.returnTo) query.set("returnTo", start.returnTo);
  return {
    cancelled,
    href: "/auth?" + query.toString(),
    label: mode === "signup" ? "회원가입으로 돌아가기" : "로그인으로 돌아가기",
  };
}

/** 다음 로그인에 이전 화면이 섞이지 않도록 복귀 처리가 시작되면 정리한다. */
export function clearSocialReturn() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // 브라우저의 저장소 제한은 로그인 결과에 영향을 주지 않는다.
  }
}
