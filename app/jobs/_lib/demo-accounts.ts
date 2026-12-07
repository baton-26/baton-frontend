/** 로그인 폼에 채울 수 있는 공개 예시 계정과 비밀번호다. */
export const boardDemoAccounts = {
  owner: "owner@baton.example",
  instructor: "instructor@baton.example",
} as const;
export const boardDemoPassword = "baton-preview";
export const conditionDemoAccounts = {
  time: "time@baton.example",
  duties: "duties@baton.example",
} as const;
/** 로그인 폼이 예시 비밀번호 검증을 요청할 계정의 종류를 찾는다. 회원 식별자는 서버에서만 다룬다. */
export function demoAccountRole(email: string) {
  const value = email.trim().toLowerCase();
  if (value === boardDemoAccounts.owner) return "owner";
  if (
    value === boardDemoAccounts.instructor ||
    value === conditionDemoAccounts.time ||
    value === conditionDemoAccounts.duties
  )
    return "instructor";
  return undefined;
}
