"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MatchRole } from "./recommendations";

/** 연락처 원문 대신 현재 화면의 버전과 공개 가능 여부만 비교한 결과다. */
type CheckResult = "checking" | "private" | "public" | "changed" | "error";
/** 자동 조회와 버튼 재확인은 같은 읽기 전용 요청을 공유한다. */
type InterviewStatus = {
  status: CheckResult;
  check: () => Promise<CheckResult>;
};
const Status = createContext<InterviewStatus | null>(null);

/** 버전이 다르거나 확인하지 못한 동안에는 이전 화면의 정보를 열지 않는다. */
export function useInterviewStatus() {
  const value = useContext(Status);
  if (!value) throw new Error("면접 상태 확인 영역이 필요합니다.");
  return value;
}

/** 재확인 버튼과 정기 조회가 겹쳐도 같은 응답을 쓰고, 숨긴 탭의 늦은 응답은 폐기한다. */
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
  const [status, setStatus] = useState<CheckResult>("checking");
  const verify = useRef<InterviewStatus["check"] | null>(null);

  useEffect(() => {
    let controller: AbortController | undefined;
    let pending: Promise<CheckResult> | undefined;
    let lastRefresh: string | undefined;
    /** 같은 참여자·회차에 대한 명시적인 허용 응답만 유효하다. */
    async function read(signal: AbortSignal): Promise<CheckResult> {
      try {
        const response = await fetch(
          "/matches/" + number + "/interview-status",
          {
            cache: "no-store",
            signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
          },
        );
        if (!response.ok && response.status !== 404)
          throw new Error("권한 조회 실패");
        const data = response.ok ? await response.json() : null;
        if (signal.aborted || document.hidden) return "checking";
        if (data === null || data.role !== role || data.revision !== revision) {
          setStatus("changed");
          const key = data ? data.role + ":" + data.revision : "gone";
          if (lastRefresh !== key) {
            lastRefresh = key;
            router.refresh();
          }
          return "changed";
        }
        const next = data.contact === true ? "public" : "private";
        setStatus(next);
        return next;
      } catch {
        if (!signal.aborted) setStatus("error");
        return "error";
      } finally {
        if (!signal.aborted) pending = undefined;
      }
    }
    /** 현재 탭에서 진행 중인 확인이 있으면 새 요청을 만들지 않는다. */
    function check() {
      if (document.hidden) return Promise.resolve<CheckResult>("checking");
      if (!pending) {
        controller = new AbortController();
        pending = read(controller.signal);
      }
      return pending;
    }
    /** 화면을 벗어나는 순간 공개를 중단하고 복귀 시 새로 검사한다. */
    function hide() {
      controller?.abort();
      pending = undefined;
      setStatus("checking");
    }
    /** 연결이 끊기면 자동 갱신 전에도 수동 재시도를 제공한다. */
    function offline() {
      hide();
      setStatus("error");
    }
    /** 백그라운드에서 돌아온 탭만 최신 상태를 조회한다. */
    function visibilityChanged() {
      if (document.hidden) hide();
      else void check();
    }
    verify.current = check;
    void check();
    const timer = window.setInterval(check, 3000);
    document.addEventListener("visibilitychange", visibilityChanged);
    window.addEventListener("pagehide", hide);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    window.addEventListener("offline", offline);
    return () => {
      controller?.abort();
      verify.current = null;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", offline);
    };
  }, [number, revision, role, router]);

  /** 사용자가 누른 재확인은 동의를 제출하거나 상대의 상태를 변경하지 않는다. */
  async function check(): Promise<CheckResult> {
    return verify.current ? verify.current() : "checking";
  }
  return (
    <Status.Provider value={{ status, check }}>{children}</Status.Provider>
  );
}
