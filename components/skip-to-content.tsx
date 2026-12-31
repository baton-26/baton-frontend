"use client";

/** 이전 경로가 숨겨진 채 남아 있어도 현재 화면의 본문으로만 초점을 옮긴다. */
function focusMain() {
  for (const main of document.querySelectorAll("main")) {
    if (!main.getClientRects().length) continue;
    // 주소의 해시나 뒤로 가기 이력을 바꾸지 않고 다음 Tab을 본문부터 시작한다.
    main.tabIndex = -1;
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: "start", behavior: "instant" });
    return;
  }
}

/** 키보드 사용자가 상단 메뉴와 역할별 사이드바를 한 번에 건너뛸 수 있게 한다. */
export function SkipToContent() {
  return (
    <button type="button" className="skip-to-content" onClick={focusMain}>
      본문 바로가기
    </button>
  );
}
