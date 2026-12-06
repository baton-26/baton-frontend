"use client";

import { useSyncExternalStore } from "react";

export const ownerWorkspaceChangeKey = "baton:academy-updated";
const previewChange = "baton-preview-storage-change";

/** 브라우저 안에서 저장한 변경과 다른 탭에서 저장한 변경을 모두 구독한다. */
export function subscribePreview(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("pageshow", onChange);
  document.addEventListener("visibilitychange", onChange);
  window.addEventListener(previewChange, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("pageshow", onChange);
    document.removeEventListener("visibilitychange", onChange);
    window.removeEventListener(previewChange, onChange);
  };
}

/** 아직 읽지 못했으면 undefined, 읽었지만 저장 이력이 없으면 null을 반환한다. */
export function useBrowserPreviewValue(key: string) {
  return useSyncExternalStore<string | null | undefined>(
    subscribePreview,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return undefined;
      }
    },
    () => undefined,
  );
}

/** 저장소를 읽기 전에도 기본 시안을 표시하는 화면에 기존 반환 형식을 제공한다. */
export function usePreviewValue(key: string) {
  return useBrowserPreviewValue(key) ?? null;
}

/** 로컬 시안의 값을 저장하거나 지운 뒤 현재 탭의 구독자에게 알린다. */
export function writePreviewValue(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  window.dispatchEvent(new Event(previewChange));
}
