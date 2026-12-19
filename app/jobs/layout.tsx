import "@/components/public-job-board.css";
import { Suspense } from "react";
import { PublicSession } from "@/app/_lib/public-session";
import Loading from "@/app/loading";

/** 목록과 상세가 같은 게시판 스타일과 세션 전환 처리 방식을 사용한다. */
export default function JobsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="jb">
      <Suspense fallback={<Loading />}>
        <PublicSession>{children}</PublicSession>
      </Suspense>
    </div>
  );
}
