import { returnPath } from "./access";

const key = "baton:google-return";

/** 외부 인증 중 현재 탭의 화면 선택만 기억한다. 인증 정보와 약관 동의는 저장하지 않는다. */
export function rememberGoogleReturn(
  role: "owner" | "instructor",
  returnTo?: string,
) {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({
        role,
        returnTo: returnPath(returnTo),
        savedAt: Date.now(),
      }),
    );
  } catch {
    // 저장소를 사용할 수 없어도 인증 후 서버가 확인한 역할의 홈으로 갈 수 있다.
  }
}

/** 복귀 정보는 화면의 초깃값으로만 사용한다. 최종 이동 직전에는 회원 권한을 다시 검사한다. */
export function googleReturn() {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (typeof value?.savedAt !== "number") return;
    const elapsed = Date.now() - value.savedAt;
    if (elapsed < 0 || elapsed > 10 * 60 * 1000) return;
    return {
      role: value.role === "instructor" ? "instructor" : "owner",
      returnTo: returnPath(value.returnTo),
    };
  } catch {
    return;
  }
}

/** 다음 로그인에 이전 화면이 섞이지 않도록 복귀 처리가 시작되면 정리한다. */
export function clearGoogleReturn() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // 브라우저의 저장소 제한은 로그인 결과에 영향을 주지 않는다.
  }
}
