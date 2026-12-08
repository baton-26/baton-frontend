"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { MatchRole } from "./recommendations";

const ContactVisible = createContext(true);

/** 다른 기기에서 동의를 철회하면 이미 열린 연락처도 다음 권한 확인에서 지운다. */
export function useContactVisibility() {
  return useContext(ContactVisible);
}

/** 화면이 보이는 동안 버전·권한만 조회하고 실제 변화가 있을 때만 화면을 갱신한다. */
export function InterviewSync({
  number,
  revision,
  role,
  children,
}: {
  number: string;
  revision: number;
  role: MatchRole;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    let lastRefresh: string | undefined;
    /** 다른 탭과 기기에서 바뀐 상태를 읽는다. 실패하거나 계정이 달라지면 연락처를 가린다. */
    async function check() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const result = await fetch("/matches/" + number + "/interview-status", {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(5000),
          ]),
        });
        if (!result.ok && result.status !== 404)
          throw new Error("권한 조회 실패");
        const status = result.ok ? await result.json() : null;
        if (controller.signal.aborted) return;
        const current = status?.role === role && status?.revision === revision;
        setVisible(!document.hidden && current && status.contact === true);
        const key = status ? status.role + ":" + status.revision : "gone";
        if (!current && lastRefresh !== key) {
          lastRefresh = key;
          router.refresh();
        }
      } catch {
        if (!controller.signal.aborted) setVisible(false);
      } finally {
        busy = false;
      }
    }
    /** 숨겨진 문서에서는 개인정보를 가린 후, 돌아올 때 현재 권한을 확인한다. */
    function visibilityChanged() {
      if (document.hidden) setVisible(false);
      else void check();
    }
    /** 연결이 끊긴 동안에는 전에 보았던 연락처를 재사용하지 않는다. */
    function offline() {
      setVisible(false);
    }
    void check();
    const timer = window.setInterval(check, 3000);
    document.addEventListener("visibilitychange", visibilityChanged);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    window.addEventListener("offline", offline);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", offline);
    };
  }, [number, revision, role, router]);
  return (
    <ContactVisible.Provider value={visible}>
      {children}
    </ContactVisible.Provider>
  );
}
