"use client";

/** 알림 조회가 실패하면 개인 정보 없이 재시도할 수 있게 한다. */
export default function NotificationError({ reset }: { reset: () => void }) {
  return (
    <main className="jb-inner jb-missing">
      <h1>알림을 불러오지 못했어요.</h1>
      <button className="svc-btn outline" onClick={reset}>
        다시 시도
      </button>
    </main>
  );
}
