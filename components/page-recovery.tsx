"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/** 같은 사이트에서 온 경우만 이전 화면으로 이동하고 새 탭에서는 홈으로 돌아간다. */
export function BackButton() {
  const router = useRouter();

  /** Navigation API가 없는 브라우저에서는 같은 출처의 방문 기록이 확인될 때만 돌아간다. */
  function goBack() {
    const navigation = (
      window as Window & { navigation?: { canGoBack: boolean } }
    ).navigation;
    const hasPrevious =
      navigation?.canGoBack ??
      (window.history.length > 1 &&
        document.referrer.startsWith(window.location.origin + "/"));
    if (hasPrevious) router.back();
    else router.replace("/");
  }

  return (
    <button className="auth-text-button" type="button" onClick={goBack}>
      이전 화면으로
    </button>
  );
}

/** 조회 오류의 원문이나 회원 정보를 노출하지 않고 현재 경로만 다시 요청한다. */
export function LoadError({
  title,
  retry,
}: {
  title: string;
  retry: () => void;
}) {
  return (
    <main className="missing-page">
      <h1>{title}</h1>
      <p role="alert">잠시 후 다시 시도해 주세요.</p>
      <div className="recovery-actions">
        <button type="button" className="svc-btn primary" onClick={retry}>
          다시 시도
        </button>
        <Link href="/">바톤 홈으로 이동</Link>
      </div>
    </main>
  );
}
