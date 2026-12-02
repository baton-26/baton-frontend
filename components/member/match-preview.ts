"use client";

import { usePreviewValue, writePreviewValue } from "../preview-storage";

/** 면접 후보 한 건의 날짜와 시작 시각(현지 시간). */
export type Slot = { id: string; date: string; time: string; enabled: boolean };
/** 이 브라우저에서 변경한 예시 제안과 면접 진행 상황. */
type MatchProgress = {
  closed?: string;
  stage?: "accepted" | "offered" | "selected" | "requested" | "confirmed";
  slots?: Slot[];
  selection?: string;
  disclosure?: Partial<
    Record<"owner" | "instructor", "consented" | "withdrawn">
  >;
};
/** 여러 화면에서 구독하는 매칭 ID별 진행 상황. */
type PreviewMap = Record<string, MatchProgress>;
const progressKey = "baton:preview:matches:v1";

export const defaultSlots: Slot[] = [
  { id: "slot-1", date: "2026-12-10", time: "16:00", enabled: true },
  { id: "slot-2", date: "2026-12-12", time: "15:00", enabled: true },
  { id: "slot-3", date: "2026-12-14", time: "17:00", enabled: true },
];

/** 저장된 디자인 시안의 데이터가 손상된 경우 초기 상태를 사용한다. */
function parseProgress(raw: string | null): PreviewMap {
  try {
    const map: unknown = JSON.parse(raw ?? "{}");
    if (map && typeof map === "object" && !Array.isArray(map))
      return map as PreviewMap;
  } catch {}
  return {};
}

/** 제안 목록과 상세 화면에 동일한 매칭 상태를 제공한다. */
export function useMatchPreviews() {
  return parseProgress(usePreviewValue(progressKey));
}

/** 현재 값에 변경된 매칭의 속성만 병합하여 다른 제안을 유지한다. */
export function updateMatchPreview(id: string, patch: Partial<MatchProgress>) {
  const all = parseProgress(localStorage.getItem(progressKey));
  writePreviewValue(
    progressKey,
    JSON.stringify({ ...all, [id]: { ...all[id], ...patch } }),
  );
}

/** 면접 시각을 로컬 기준으로 계산해 시안의 날짜·시간 형식으로 표시한다. */
export function slotLabels(slot: Slot) {
  const start = new Date(slot.date + "T" + slot.time);
  const end = new Date(start.getTime() + 45 * 60_000);
  const weekday = "일월화수목금토"[start.getDay()];
  const endTime =
    String(end.getHours()).padStart(2, "0") +
    ":" +
    String(end.getMinutes()).padStart(2, "0");
  return {
    date: `${start.getMonth() + 1}월 ${start.getDate()}일 (${weekday})`,
    time: slot.time + "–" + endTime,
  };
}
