"use client";
import { useEffect } from "react";
const changeKey = "baton:board-session-change";

/** 다른 탭도 인증 변경을 알 수 있게 역할이나 토큰을 포함하지 않는 이벤트를 보낸다. */
export function announceBoardSessionChange() {
  try {
    localStorage.setItem(
      changeKey,
      crypto.getRandomValues(new Uint32Array(2)).join("-"),
    );
  } catch {
    /* 현재 탭은 로그인·로그아웃 이동으로 새 응답을 받는다. */
  }
}

/** 뒤로 가기 캐시 복원 또는 다른 탭의 로그아웃 시 서버가 허용한 화면으로 교체한다. */
export function BoardSessionRefresh({ validUntil }: { validUntil?: number }) {
  useEffect(() => {
    /** 이전 역할 화면을 즉시 가리고 현재 권한으로 새 문서를 받는다. */
    function refresh() {
      const board = document.querySelector<HTMLElement>(".jb");
      if (board) board.hidden = true;
      window.location.reload();
    }
    /** 다른 탭에서 일어난 인증 변경을 반영한다. */
    function onStorage(event: StorageEvent) {
      if (event.key === changeKey) refresh();
    }
    /** 뒤로 가기로 복원된 문서도 동일한 권한 검사를 거친다. */
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) refresh();
    }
    const expiry = validUntil
      ? window.setTimeout(refresh, Math.max(0, validUntil - Date.now()))
      : undefined;
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.clearTimeout(expiry);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [validUntil]);
  return null;
}
