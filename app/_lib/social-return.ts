import { returnPath } from "./access";
import { isSocialProvider, type SocialProvider } from "./api/social-redirect";

const key = "baton:social-return";

/** 외부 인증 중 현재 탭의 화면 선택만 기억한다. 인증 정보와 약관 동의는 저장하지 않는다. */
export function rememberSocialReturn(
  provider: SocialProvider,
  role: "owner" | "instructor",
  returnTo?: string,
) {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({
        provider,
        role,
        returnTo: returnPath(returnTo),
        savedAt: Date.now(),
      }),
    );
  } catch {
    // 저장소를 사용할 수 없어도 인증 후 서버가 확인한 역할의 홈으로 갈 수 있다.
  }
}

/** 제공자는 화면 표시용이다. 실제 계정과 권한은 서버의 쿠키와 세션으로만 확인한다. */
export function socialReturn(enabled?: readonly SocialProvider[]) {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (!Number.isFinite(value?.savedAt)) return;
    const provider: unknown = value.provider;
    if (!isSocialProvider(provider) || (enabled && !enabled.includes(provider))) return;
    const elapsed = Date.now() - value.savedAt;
    if (elapsed < 0 || elapsed >= 10 * 60 * 1000) return;
    return {
      provider,
      role: value.role === "instructor" ? "instructor" : "owner",
      returnTo: returnPath(value.returnTo),
    } as const;
  } catch {
    return;
  }
}

/** 다음 로그인에 이전 화면이 섞이지 않도록 복귀 처리가 시작되면 정리한다. */
export function clearSocialReturn() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // 브라우저의 저장소 제한은 로그인 결과에 영향을 주지 않는다.
  }
}
