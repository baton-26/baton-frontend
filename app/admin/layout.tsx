import { Suspense, type ReactNode } from "react";
import { currentPreview } from "@/app/jobs/_lib/preview-store";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";
import Loading from "@/app/loading";
import { AdminFrame } from "@/components/admin/frame";
import "@/components/admin/admin.css";

/** 운영 예시 메뉴와 검수 대상은 개발용 운영자만 받는다. */
async function Workspace({ children }: { children: ReactNode }) {
  const preview = await currentPreview();
  if (preview.role !== "operator") return children;
  return (
    <div className="rec-private">
      <BoardSessionRefresh area="matches" validUntil={preview.validUntil} />
      <AdminFrame>{children}</AdminFrame>
    </div>
  );
}

/** 예시 세션 확인 전에는 운영자 레이아웃을 표시하지 않는다. */
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <Workspace>{children}</Workspace>
    </Suspense>
  );
}
