"use client";
/** 추천을 읽지 못했을 때 빈 목록과 구별하고 같은 주소에서 다시 조회한다. */
export default function RecommendationError({ reset }: { reset: () => void }) {
  return (
    <main className="missing-page">
      <h1>추천을 불러오지 못했어요</h1>
      <p>잠시 후 다시 시도해 주세요.</p>
      <button type="button" className="svc-btn primary" onClick={reset}>
        다시 시도
      </button>
    </main>
  );
}
