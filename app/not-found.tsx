import Link from "next/link";
import { BackButton } from "@/components/page-recovery";

/** 없는 경로와 비공개 매칭에 동일한 안내와 복귀 동작을 제공한다. */
export default function NotFound() {
  return (
    <main className="missing-page">
      <h1>페이지를 찾을 수 없어요</h1>
      <div className="recovery-actions">
        <BackButton />
        <Link href="/">바톤 홈으로 이동</Link>
      </div>
    </main>
  );
}
