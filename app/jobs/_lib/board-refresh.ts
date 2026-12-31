/** 비회원은 직접, 회원은 세션 확인 후 갱신하고 지역 선택지는 필요할 때만 읽는다. */
export type BoardRefresh = "visible" | "session" | "manual";

/** 탭을 떠날 때 타이머를 멈추고 화면 복귀와 정기 갱신이 겹치지 않게 한다. */
export function observeBoard(mode: BoardRefresh, load: () => void) {
  let timer: number | undefined;
  /** 회원은 복귀 시 WebSession이 인증을 마치면 새 요청과 타이머를 함께 시작한다. */
  function visibilityChanged() {
    window.clearInterval(timer);
    if (document.hidden || mode === "session") return;
    load();
    timer = window.setInterval(load, 60000);
  }
  if (mode !== "manual") {
    if (!document.hidden) timer = window.setInterval(load, 60000);
    document.addEventListener("visibilitychange", visibilityChanged);
  }
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", visibilityChanged);
  };
}
