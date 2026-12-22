"use client";

import { useState } from "react";
import { usePreviewValue, writePreviewValue } from "../preview-storage";

/** 화면에 표시하는 예시 업무 구분. */
type CaseType =
  | "verification"
  | `match:${string}`
  | `recommendation:${string}`
  | "report"
  | "delivery"
  | "profileReport";
/** 운영자가 확인한 세 가지 인증 항목. */
export type VerificationChecks = {
  academy: boolean;
  business: boolean;
  authority: boolean;
};
/** 신고 검토 시 공개 안내와 별도로 보관하는 내부 처리 결과. */
export type ReportDecision = {
  action: string;
  duration: string;
  basis: string;
  result: string;
  internal: string;
};
/** 한 번의 운영자 조작에 대응하는 업무 기록. */
type HistoryEntry = {
  id: string;
  section: CaseType;
  title: string;
  detail: string;
  at: number;
};
/** 이 브라우저의 운영 시안에서 변경한 항목만 보관한다. */
type AdminState = {
  verification?: {
    decision: string;
    reason: string;
    note?: string;
    checks: VerificationChecks;
  };
  sentPairs?: string[];
  operatorResult?: string;
  report?: ReportDecision;
  profileReport?: ReportDecision;
  retried?: boolean;
  entries?: HistoryEntry[];
};
const key = "baton:preview:admin:v1";
const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Seoul",
});

/** 브라우저에 저장한 예시를 읽고 잘못된 형식이면 초기 목록으로 복구한다. */
function parse(raw: string | null): AdminState {
  try {
    const value = JSON.parse(raw ?? "{}");
    return value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      (value.entries === undefined || Array.isArray(value.entries))
      ? value
      : {};
  } catch {
    return {};
  }
}

/** 업무 결정과 담당자 기록을 한 번에 저장하고 화면 간에 공유한다. */
export function useAdminPreview() {
  const state = parse(usePreviewValue(key));
  const [error, setError] = useState("");
  /** 가장 최근에 저장된 값에 현재 조치만 반영한다. */
  function record(
    section: CaseType,
    title: string,
    detail: string,
    patch: Omit<AdminState, "entries"> = {},
  ) {
    try {
      const current = parse(localStorage.getItem(key));
      if (
        (patch.verification && current.verification) ||
        (patch.retried && current.retried) ||
        (["report", "profileReport"] as const).some(
          (k) =>
            patch[k] && JSON.stringify(current[k]) !== JSON.stringify(state[k]),
        )
      ) {
        setError("다른 화면에서 이미 처리했어요. 최신 기록을 확인해 주세요.");
        return false;
      }
      if (
        patch.operatorResult &&
        current.operatorResult !== state.operatorResult
      ) {
        setError(
          "다른 화면에서 면접 결과가 변경됐어요. 최신 기록을 확인해 주세요.",
        );
        return false;
      }
      // 다른 탭에서 이미 처리한 직접 추천 요청을 중복 기록하지 않는다.
      if (patch.sentPairs) {
        const incoming = patch.sentPairs.at(-1);
        if (!incoming || current.sentPairs?.includes(incoming)) {
          setError("이미 추천을 보낸 조합이에요.");
          return false;
        }
        patch = {
          ...patch,
          sentPairs: [...(current.sentPairs ?? []), incoming],
        };
      }
      const entry = {
        id: String((current.entries?.length ?? 0) + 1),
        section,
        title,
        detail,
        at: Date.now(),
      };
      writePreviewValue(
        key,
        JSON.stringify({
          ...current,
          ...patch,
          entries: [...(current.entries ?? []), entry],
        }),
      );
      setError("");
      return true;
    } catch {
      setError(
        "이 브라우저에 기록하지 못했어요. 입력 내용을 확인한 뒤 다시 시도해 주세요.",
      );
      return false;
    }
  }
  return { state, record, error };
}

/** 초기 시안 이력 아래에 현재 업무에서 추가한 기록만 표시한다. */
export function HistoryEntries({
  state,
  section,
  emptyMessage,
}: {
  state: AdminState;
  section: CaseType;
  emptyMessage?: string;
}) {
  const entries = (state.entries ?? []).filter(
    (entry) => entry.section === section,
  );
  if (!entries.length) return emptyMessage ? <p>{emptyMessage}</p> : null;
  return entries.map((entry) => (
    <div key={entry.id}>
      <i />
      <b>{entry.title}</b>
      <small>{timeFormat.format(entry.at)} · 김수민</small>
      {entry.detail && <p>{entry.detail}</p>}
    </div>
  ));
}
