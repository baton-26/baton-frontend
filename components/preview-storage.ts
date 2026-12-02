"use client";

import { useSyncExternalStore } from "react";

const previewChange = "baton-preview-storage-change";

/** 브라우저 안에서 저장한 변경과 다른 탭에서 저장한 변경을 모두 구독한다. */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(previewChange, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(previewChange, onChange);
  };
}

/** 서버에서 예시 화면을 먼저 그리고, 브라우저에서 저장한 값이 있으면 동기화한다. */
export function usePreviewValue(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
}

/** 로컬 시안의 값을 저장하거나 지운 뒤 현재 탭의 구독자에게 알린다. */
export function writePreviewValue(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  window.dispatchEvent(new Event(previewChange));
}
