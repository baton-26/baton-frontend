"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import { ApiError } from "@/app/_lib/api/problem";
import type { WebMember } from "@/app/_lib/api/session";
import { useSessionError, useWebMember } from "../web-session";
import { MemberFrame } from "./member-frame";

/** 현재 화면에서 진행 중인 사용자 요청 하나를 관리한다. 취소된 요청은 다음 화면을 변경하지 않는다. */
export function useMemberAction(onConflict?: () => void) {
  const handleError = useSessionError();
  const pending = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => () => pending.current?.abort(), []);
  /** 재시도는 사용자에게 맡긴다. 특히 감사 기록을 남기는 조회와 변경은 자동으로 반복하지 않는다. */
  async function run<T>(
    request: (signal: AbortSignal) => Promise<T>,
    done: (value: T) => void,
    success = "",
  ) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const result = await request(controller.signal);
      if (!controller.signal.aborted) {
        done(result);
        setNotice(success);
      }
    } catch (cause) {
      if (
        !controller.signal.aborted &&
        cause instanceof ApiError &&
        cause.status === 409 &&
        onConflict
      ) {
        onConflict();
        return;
      }
      if (!controller.signal.aborted && !handleError(cause))
        setError(
          cause instanceof ApiError
            ? cause
            : new ApiError(
                null,
                "FAILED",
                "요청을 완료하지 못했어요. 다시 시도해 주세요.",
              ),
        );
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  /** 서버에서 반환한 중첩 필드 경로도 해당 입력란에 연결한다. */
  function field(name: string) {
    return error?.errors.find(
      (item) => item.field === name || item.field.endsWith("." + name),
    )?.message;
  }
  /** 기존 오류·안내를 지우고 새 입력을 받는다. */
  function clear() {
    setError(null);
    setNotice("");
  }
  return { busy, error, notice, run, field, clear };
}

/** 긴 구인·구직 폼에서 저장이 끝나면 화면 순서상 첫 오류를 보여 준다. */
export function useConditionErrorFocus(
  busy: boolean,
  errors: Record<string, string>,
  requestError: ApiError | null,
) {
  const form = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (busy || (!requestError && !Object.keys(errors).length)) return;
    const field = form.current?.querySelector<HTMLElement>(
      '.cf-invalid :is(input, textarea, select, button):enabled, [aria-invalid="true"]:enabled',
    );
    // 제출 버튼이 비활성화되어 초점을 잃은 경우에도 일반 서버 오류를 건너뛰지 않는다.
    const target = field ?? form.current?.querySelector<HTMLElement>('[role="alert"][tabindex="-1"]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [busy, errors, requestError]);
  return form;
}

/** 처리 중과 실패를 분리해 전달하고 버전 충돌 시 현재 입력은 자동으로 덮어쓰지 않는다. */
export function ActionMessage({
  action,
}: {
  action: ReturnType<typeof useMemberAction>;
}) {
  const { busy, error, notice } = action;
  if (error)
    return (
      <p className="cf-error" role="alert" tabIndex={-1}>
        {error.message}
      </p>
    );
  return busy || notice ? (
    <p className="member-response" role="status">
      {busy ? "처리 중…" : notice}
    </p>
  ) : null;
}

/** 로그인 확인 후 시작해도 되는 읽기 전용 조회만 사용한다. */
export function MemberWorkspace<T>({
  title,
  description,
  load,
  controls,
  showInbox = true,
  children,
}: {
  title: string;
  description: string;
  controls?: ReactNode;
  showInbox?: boolean;
  load: (user: WebMember, signal: AbortSignal) => Promise<T>;
  children: (user: WebMember, initial: T) => ReactNode;
}) {
  const user = useWebMember();
  const handleError = useSessionError();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ data: T } | { error: string }>();
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const { signal } = controller;
    load(user, signal).then(
      (data) => {
        if (!signal.aborted) setResult({ data });
      },
      (error) => {
        if (!signal.aborted && !handleError(error))
          setResult({
            error:
              error instanceof ApiError
                ? error.message
                : "내용을 불러오지 못했어요.",
          });
      },
    );
    return () => controller.abort();
  }, [user, handleError, load, attempt]);
  if (!user) return null;
  return (
    <MemberFrame
      user={user}
      title={title}
      description={description}
      showInbox={showInbox}
    >
      {controls}
      {!result ? (
        <p className="member-loading" role="status">불러오는 중…</p>
      ) : "error" in result ? (
        <section className="cf-card member-stack member-load-error">
          <p role="alert">{result.error}</p>
          <button
            type="button"
            className="svc-btn outline"
            onClick={() => {
              setResult(undefined);
              setAttempt((n) => n + 1);
            }}
          >
            다시 시도
          </button>
        </section>
      ) : (
        children(user, result.data)
      )}
    </MemberFrame>
  );
}
