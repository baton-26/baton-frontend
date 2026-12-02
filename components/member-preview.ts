import type { MemberRole } from "./member-home";

const roleKey = "baton:preview-member-role";

/** 현재 탭에서 미리 보고 있는 예시 회원의 역할을 읽는다. */
export function readPreviewRole(): MemberRole | undefined {
  try {
    const saved = sessionStorage.getItem(roleKey);
    return saved === "owner" || saved === "instructor" ? saved : undefined;
  } catch {
    return undefined;
  }
}

/** 화면 전환에 쓰는 예시 역할만 기억하고 로그아웃하면 지운다. */
export function storePreviewRole(role: MemberRole | null) {
  try {
    if (role) sessionStorage.setItem(roleKey, role);
    else sessionStorage.removeItem(roleKey);
  } catch {
    // 저장소 접근이 제한된 브라우저도 URL의 역할로 화면을 열 수 있다.
  }
}
