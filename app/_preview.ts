/** 디자인 미리보기에서 전달할 수 있는 URL 매개변수다. */
type PreviewQuery = Record<string, string | string[] | undefined>;
/** 화면 역할과 예시 상태를 읽는다. 인증과 권한 검사는 추후 서버가 담당한다. */
export async function previewOptions(
  query: Promise<PreviewQuery>,
  defaultRole: "owner" | "instructor" = "instructor",
) {
  const { role, state, mode, tab } = await query;
  return {
    role:
      role === "owner"
        ? ("owner" as const)
        : role === "instructor"
          ? ("instructor" as const)
          : defaultRole,
    state: typeof state === "string" ? state : undefined,
    mode: typeof mode === "string" ? mode : undefined,
    tab: typeof tab === "string" ? tab : undefined,
  };
}
