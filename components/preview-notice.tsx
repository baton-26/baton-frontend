"use client";

import { useState } from "react";
import { signOutBoardExample } from "@/app/jobs/_lib/actions";
import { announceBoardSessionChange } from "@/app/jobs/_lib/session-refresh";
import type { PreviewRole } from "@/app/jobs/_lib/demo-accounts";

/** 개발용 화면을 실제 계정과 구별하고 어느 화면에서든 예시 세션을 종료한다. */
export function PreviewNotice({ role }: { role: PreviewRole }) {
  const [state, setState] = useState<"idle" | "pending" | "error">("idle");
  /** 서버가 예시 세션을 제거한 뒤 캐시된 화면을 비운다. */
  async function exit() {
    if (state === "pending") return;
    setState("pending");
    try {
      await signOutBoardExample();
      announceBoardSessionChange();
      window.location.replace("/auth");
    } catch {
      setState("error");
    }
  }
  return (
    <aside className="board-demo-logins justify-center">
      <strong>
        개발용 미리보기 ·{" "}
        {{ owner: "원장", instructor: "강사", operator: "운영자" }[role]}
      </strong>
      <button type="button" disabled={state === "pending"} onClick={exit}>
        미리보기 종료
      </button>
      {state === "error" && <span role="alert">다시 시도해 주세요.</span>}
    </aside>
  );
}
