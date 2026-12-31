"use client";

import { useLayoutEffect, useRef, type KeyboardEvent } from "react";

/** 대화상자가 DOM에서 사라지기 전에 닫아 브라우저가 열었던 요소로 초점을 복원하게 한다. */
export function useModalDialog(open = true) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    // 높이가 짧으면 브라우저가 스크롤 영역을 먼저 선택하므로 닫기부터 시작한다.
    dialog.querySelector<HTMLButtonElement>("button:enabled")?.focus();
    return () => dialog.close();
  }, [open]);
  return ref;
}

/** 닫기 버튼과 마지막 조작 요소 사이를 순환한다. 중간의 입력과 선택은 브라우저에 맡긴다. */
export function cycleDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "button, a[href], input, select, textarea, summary, [tabindex]",
    ),
  ).filter((control) =>
    control.tabIndex >= 0 &&
    !control.matches(":disabled, [inert] *") &&
    control.getClientRects().length > 0 &&
    getComputedStyle(control).visibility === "visible",
  );
  const first = controls[0];
  const last = controls.at(-1);
  if (first && last && event.target === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}
