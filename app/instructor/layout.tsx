import { Suspense, type ReactNode } from "react";
import Loading from "@/app/loading";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";

/** 로그아웃·계정 전환·세션 만료 때 이전 회원의 편집 화면이 계속 보이지 않도록 한다. */
async function Session({ children }: { children: ReactNode }) {
  const { role, validUntil } = await currentBoardSession();
  if (role !== "instructor") return children;
  return (
    <div className="ip-private">
      <BoardSessionRefresh area="instructor" validUntil={validUntil} />
      {children}
    </div>
  );
}

/** 개인 프로필과 요약에 동일한 세션 갱신을 적용한다. */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <Session>{children}</Session>
    </Suspense>
  );
}
