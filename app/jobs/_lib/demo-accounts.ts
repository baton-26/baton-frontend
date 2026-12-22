/** 개발용 계정 화면에서만 표시하는 가상 이메일이다. */
export const boardDemoAccounts = {
  owner: "owner@baton.example",
  instructor: "instructor@baton.example",
} as const;
export const conditionDemoAccounts = {
  time: "time@baton.example",
  duties: "duties@baton.example",
} as const;

/** 공개 게시판의 역할과 운영자 미리보기를 구분한다. */
export const previewAccounts = {
  owner: { role: "owner", accountId: "owner-main" },
  instructor: { role: "instructor", accountId: "instructor-main" },
  operator: { role: "operator", accountId: "operator-main" },
  time: { role: "instructor", accountId: "instructor-time" },
  history: { role: "instructor", accountId: "instructor-history" },
  duties: { role: "instructor", accountId: "instructor-duties" },
} as const;
/** 개발용 화면에서 선택할 수 있는 예시 계정 식별자다. */
export type PreviewAccount = keyof typeof previewAccounts;
/** 실제 회원 정보와 분리한 미리보기 역할이다. */
export type PreviewRole = (typeof previewAccounts)[PreviewAccount]["role"];
