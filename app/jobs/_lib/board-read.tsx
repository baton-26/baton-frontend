"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/app/_lib/api/problem";

/** 조회 시작 시 받은 함수로 다른 필터의 응답과 현재 데이터를 구분한다. */
type Read<T> = (signal: AbortSignal) => Promise<T>;

/** 공개 여부나 권한이 바뀌면 이전 데이터를 유지하지 않는다. 요청 중에는 중복 갱신을 막는다. */
export function useBoardRead<T>(
  read: Read<T> | null,
  sessionError?: (error: unknown) => boolean,
  refresh = true,
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    read: Read<T>;
    attempt: number;
    data?: T;
    error?: "missing" | "failed";
  }>();

  useEffect(() => {
    if (!read) return;
    const controller = new AbortController();
    const { signal } = controller;
    let busy = false;
    /** 화면 복귀와 분 단위 갱신에서도 마감 여부는 서버가 판정한다. */
    async function load() {
      if (!read || busy || signal.aborted) return;
      busy = true;
      try {
        const data = await read(signal);
        if (!signal.aborted) setResult({ read, attempt, data });
      } catch (error) {
        if (signal.aborted || sessionError?.(error)) return;
        const missing =
          error instanceof ApiError &&
          error.status === 404 &&
          error.code === "RESOURCE_NOT_FOUND";
        setResult({ read, attempt, error: missing ? "missing" : "failed" });
      } finally {
        busy = false;
      }
    }
    /** 비활성 탭에서는 주기적으로 공고를 조회하지 않는다. */
    function reloadVisible() {
      if (!document.hidden) void load();
    }
    void load();
    const timer = refresh
      ? window.setInterval(reloadVisible, 60000)
      : undefined;
    if (refresh) document.addEventListener("visibilitychange", reloadVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", reloadVisible);
    };
  }, [read, attempt, refresh, sessionError]);

  const current =
    result?.read === read && result?.attempt === attempt ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    retry: () => setAttempt(attempt + 1),
  };
}

/** 조회 대기와 연결 실패를 빈 검색 결과와 구분하고 같은 조건의 재시도를 제공한다. */
export function BoardPending({
  failed,
  retry,
}: {
  failed: boolean;
  retry: () => void;
}) {
  return (
    <div className="jb-panel jb-state">
      <strong>바톤　/　공고 둘러보기</strong>
      <div role={failed ? "alert" : "status"}>
        <h2>{failed ? "공고를 불러오지 못했어요" : "공고를 불러오고 있어요"}</h2>
        <p>
          {failed
            ? "연결 상태를 확인한 뒤 다시 시도해 주세요."
            : "잠시만 기다려 주세요."}
        </p>
      </div>
      {failed && (
        <>
          <button className="svc-btn primary" type="button" onClick={retry}>
            다시 시도하기
          </button>
          <Link className="svc-btn outline" href="/jobs" prefetch={false}>
            공고 목록으로
          </Link>
        </>
      )}
    </div>
  );
}
