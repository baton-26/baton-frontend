import { Account } from "./account";
import { Notifications } from "./notifications";
import { InstructorFrame } from "./ui";

/** 계정과 알림의 기존 화면을 각 메뉴에 연결한다. 개인 매칭은 별도의 서버 라우트에서 조회한다. */
export function MemberPages({
  path,
  role,
}: {
  path: "/account" | "/notifications";
  role: "owner" | "instructor";
  state?: string;
}) {
  const account = path === "/account";
  return (
    <InstructorFrame current={account ? "내 계정" : "알림"} role={role}>
      {account ? <Account role={role} /> : <Notifications role={role} />}
    </InstructorFrame>
  );
}
