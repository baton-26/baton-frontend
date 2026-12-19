/** 디자인 미리보기에서 전달할 수 있는 URL 매개변수다. */
type PreviewQuery = Record<string, string | string[] | undefined>;
/** 가입·안내의 기본 탭과 디자인 상태만 읽는다. 로그인 역할이나 권한으로 사용하지 않는다. */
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
