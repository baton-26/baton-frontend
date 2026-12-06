"use client";

/** 조회가 실패하면 요약 정보만 있는 오류 화면에서 다시 요청한다. */
export default function JobsError({ reset }: { reset: () => void }) {
  return (
    <main className="jb-inner jb-missing">
      <h1>공고를 불러오지 못했어요.</h1>
      <button className="svc-btn outline" onClick={reset}>
        다시 시도
      </button>
    </main>
  );
}
