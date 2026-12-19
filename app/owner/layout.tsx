import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { AcademyProvider } from "@/components/owner/academy-context";
import { recruitmentAccess } from "./_lib/academy-store";
import { ownerRecruitments } from "./_lib/owner-recruitments";
import "@/components/owner/academies.css";
import "@/components/owner/recruitment.css";

/** 원장 미리보기를 확인한 요청에만 학원과 구인 예시를 전달한다. */
async function OwnerWorkspace({ children }: { children: React.ReactNode }) {
  const { role, validUntil } = await currentBoardSession();
  if (role !== "owner") return children;
  const access = await recruitmentAccess();
  const { jobs, now } = await ownerRecruitments(access);
  return (
    <AcademyProvider workspace={access.workspace} jobs={jobs} now={now}>
      <div className="rec-private">
        <BoardSessionRefresh area="matches" validUntil={validUntil} />
        {children}
      </div>
    </AcademyProvider>
  );
}

/** 요청별 학원 정보를 읽는 동안 공통 로딩 상태를 표시한다. */
export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <OwnerWorkspace>{children}</OwnerWorkspace>
    </Suspense>
  );
}
