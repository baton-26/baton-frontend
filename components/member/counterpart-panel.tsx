import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  consentStatus,
  counterpart,
  type ReadAccess,
} from "@/app/_lib/api/disclosure";
import { moment } from "@/app/_lib/api/interviews";
import type { WebMember } from "@/app/_lib/api/session";
import { useSessionError } from "../web-session";
import { Facts } from "./work-controls";

/** 원문은 열람 중인 상태에만 보관한다. 닫거나 상태가 달라지면 비교 값만 남긴다. */
type View =
  | { phase: "checking" | "closed" | "failed" | "unavailable" | "expired" }
  | { phase: "ready"; access: ReadAccess; changed?: "venue" | "disclosure" }
  | { phase: "opening"; access: ReadAccess }
  | {
      phase: "open";
      access: ReadAccess;
      rows: Awaited<ReturnType<typeof counterpart>>["rows"];
    };

/** 열람 버튼에서 시작한 요청만 원문을 읽을 수 있다. */
type Request =
  | { kind: "status" }
  | { kind: "reveal" | "watch"; expected: ReadAccess };

/** 확정 전에는 만료 시각이 없으며 확정 이후의 기한도 서버가 결정한다. */
function expired(access: ReadAccess) {
  return (
    access.viewableUntil !== null &&
    Date.parse(access.viewableUntil) <= Date.now()
  );
}

/** 면접과 채용 결과에서 같은 매칭의 권한과 버전을 확인하고 열람 중에만 상태를 감시한다. */
export function CounterpartPanel({
  user,
  id,
}: {
  user: WebMember;
  id: string;
}) {
  const [view, setView] = useState<View>({ phase: "checking" });
  const pending = useRef<AbortController | null>(null);
  const handleError = useSessionError();
  const until = "access" in view ? view.access.viewableUntil : null;
  const watching = view.phase === "open" ? view.access : null;

  /** 진행 중인 원문이나 상태 응답이 닫힌 화면을 다시 열지 못하게 한다. */
  const hide = useCallback((phase: "closed" | "expired" | "failed") => {
    pending.current?.abort();
    pending.current = null;
    setView({ phase });
  }, []);

  /** 원문을 그리기 전에 요청 전후의 권한과 원문 자체의 버전을 대조한다. */
  const check = useCallback(
    async (request: Request) => {
      if (pending.current || document.hidden) return;
      const controller = new AbortController();
      pending.current = controller;
      const { signal } = controller;
      // 응답이 멈춰도 직전에 본 개인정보를 계속 노출하지 않는다.
      const timeout = window.setTimeout(() => hide("failed"), 8000);
      signal.addEventListener("abort", () => window.clearTimeout(timeout), {
        once: true,
      });
      try {
        const original =
          request.kind === "reveal"
            ? await counterpart(user, id, signal)
            : null;
        if (signal.aborted) return;
        const access = await consentStatus(user, id, signal);
        if (signal.aborted || document.hidden) return;
        if (!access.canViewCounterpart)
          return setView({ phase: "unavailable" });
        if (expired(access)) return hide("expired");
        if (request.kind === "status")
          return setView({ phase: "ready", access });

        const previous = request.expected;
        const source = original ?? previous;
        if (expired(previous)) return hide("expired");
        if (
          previous.venueRevision !== source.venueRevision ||
          source.venueRevision !== access.venueRevision
        )
          return setView({ phase: "ready", access, changed: "venue" });
        if (
          previous.disclosureVersion !== source.disclosureVersion ||
          source.disclosureVersion !== access.disclosureVersion
        )
          return setView({ phase: "ready", access, changed: "disclosure" });

        if (original) {
          setView({ phase: "open", rows: original.rows, access });
        } else {
          // 열람 중 채용이 확정되면 새로 생긴 만료 시각도 반영한다.
          setView((current) =>
            current.phase === "open" ? { ...current, access } : current,
          );
        }
      } catch (error) {
        if (signal.aborted) return;
        hide("failed");
        handleError(error);
      } finally {
        window.clearTimeout(timeout);
        if (pending.current === controller) pending.current = null;
      }
    },
    [user, id, handleError, hide],
  );

  useLayoutEffect(() => {
    /** 탭을 떠나거나 뒤로 가기 캐시에 들어갈 때 열람을 종료한다. */
    function close() {
      hide("closed");
    }
    window.addEventListener("pagehide", close);
    window.addEventListener("offline", close);
    document.addEventListener("visibilitychange", close);
    return () => {
      window.removeEventListener("pagehide", close);
      window.removeEventListener("offline", close);
      document.removeEventListener("visibilitychange", close);
      pending.current?.abort();
      pending.current = null;
      // Next.js가 이전 경로를 숨겨 보존하더라도 복귀할 때 원문이 살아나지 않게 한다.
      setView({ phase: "checking" });
    };
  }, [hide]);

  useEffect(() => {
    if (view.phase !== "checking" && !watching) return;
    const timer = window.setTimeout(
      () => {
        void check(
          watching ? { kind: "watch", expected: watching } : { kind: "status" },
        );
      },
      watching ? 4000 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [check, view.phase, watching]);

  useEffect(() => {
    if (!until) return;
    // 다음 상태 조회가 늦더라도 서버가 정한 시각부터는 원문을 지운다.
    const deadline = Date.parse(until);
    let timer: number;
    /** 브라우저가 지원하는 최대 지연보다 긴 기한도 앞당기지 않는다. */
    function schedule() {
      const remaining = deadline - Date.now();
      timer = window.setTimeout(
        () => {
          if (Date.now() >= deadline) hide("expired");
          else schedule();
        },
        Math.min(remaining, 2147483647),
      );
    }
    schedule();
    return () => window.clearTimeout(timer);
  }, [until, hide]);

  /** 이미 만료된 화면에서는 열람 요청 자체를 보내지 않는다. */
  function reveal(access: ReadAccess) {
    if (expired(access)) return hide("expired");
    setView({ phase: "opening", access });
    void check({ kind: "reveal", expected: access });
  }

  if (view.phase === "checking") return <p role="status">열람 권한 확인 중…</p>;
  if (!("access" in view)) {
    return (
      <div className="member-stack">
        <p role="status">
          {view.phase === "failed"
            ? "상대 정보를 확인하지 못했어요. 공개 상태를 다시 확인해 주세요."
            : view.phase === "expired"
              ? "상대 정보 열람 기한이 지났어요."
              : view.phase === "closed"
                ? "상대 정보를 닫았어요."
                : "지금은 상대 정보를 열람할 수 없어요."}
        </p>
        <button
          className="svc-btn outline"
          onClick={() => setView({ phase: "checking" })}
        >
          열람 권한 다시 확인
        </button>
      </div>
    );
  }
  return (
    <div className="member-stack">
      <p className="member-response">
        상대 정보를 열람하면 기록이 남아요.
        {until && (
          <>
            {" "}
            열람 기한 · <time dateTime={until}>{moment(until)}까지</time>
          </>
        )}
      </p>
      {view.phase === "ready" ? (
        <>
          {view.changed && (
            <p role="status">
              {view.changed === "venue"
                ? "면접 장소가 변경됐어요."
                : "공개 정보가 변경됐어요."}{" "}
              최신 정보를 다시 확인해 주세요.
            </p>
          )}
          <button
            className="svc-btn primary"
            onClick={() => reveal(view.access)}
          >
            {view.changed ? "상대 정보 다시 확인" : "상대 정보 열람"}
          </button>
        </>
      ) : (
        <>
          {view.phase === "open" ? (
            <Facts rows={view.rows} />
          ) : (
            <p role="status">상대 정보 확인 중…</p>
          )}
          <button className="svc-btn outline" onClick={() => hide("closed")}>
            상대 정보 닫기
          </button>
        </>
      )}
    </div>
  );
}
