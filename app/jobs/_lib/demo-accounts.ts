/** 실제 회원 정보와 구분된 게시판 시연용 계정이다. 비밀번호는 공개된 예시 값이다. */
export const boardDemoAccounts = {
  owner: "owner@baton.example",
  instructor: "instructor@baton.example",
} as const;
export const boardDemoPassword = "baton-preview";

/** 가입 때 정한 예시 계정의 역할을 찾는다. URL의 역할은 권한으로 사용하지 않는다. */
export function demoAccountRole(email: string) {
  const account = email.trim().toLowerCase();
  if (account === boardDemoAccounts.instructor) return "instructor";
  if (account === boardDemoAccounts.owner) return "owner";
  return undefined;
}
