import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import { Suspense } from "react";
import Link from "next/link";
import Loading from "@/app/loading";
import { AcademyProvider } from "@/components/owner/academy-context";
import { AcademyValidation, recruitmentAccess } from "./_lib/academy-store";
import { ownerRecruitments } from "./_lib/owner-recruitments";
import "@/components/owner/academies.css";
import "@/components/owner/recruitment.css";

/** 원장과 개인 시연 공간만 해당 학원 정보를 받는다. 강사 세션에는 상세 값을 전송하지 않는다. */
async function OwnerWorkspace({ children }: { children: React.ReactNode }) {
  const access = await recruitmentAccess().catch((error: unknown) => {
    if (error instanceof AcademyValidation) return null;
    throw error;
  });
  if (!access) {
    return (
      <main className="missing-page">
        <h1>원장 계정에서 이용해 주세요.</h1>
        <Link href="/auth?role=owner">원장 로그인</Link>
      </main>
    );
  }
  const [{ jobs, now }, { validUntil }] = await Promise.all([
    ownerRecruitments(access),
    currentBoardSession(),
  ]);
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
