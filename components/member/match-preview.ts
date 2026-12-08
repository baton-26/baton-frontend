"use client";

import { INTERVIEW_MINUTES } from "./interview-types";

import {
  useBrowserPreviewValue,
  usePreviewValue,
  writePreviewValue,
} from "../preview-storage";

/** 면접 후보 한 건의 날짜와 시작 시각(현지 시간). */
export type Slot = { id: string; date: string; time: string; enabled: boolean };
/** 예시 매칭의 정보 공개에 직접 동의하는 당사자. */
type Party = "owner" | "instructor";
/** 당사자가 명시적으로 저장한 가장 최근의 공개 의사. */
type ConsentStatus = "consented" | "withdrawn";
/** 이 브라우저에서 변경한 예시 제안과 면접 진행 상황. */
type MatchProgress = {
  closed?: string;
  stage?: "accepted" | "offered" | "selected" | "requested" | "confirmed";
  slots?: Slot[];
  selection?: string;
  disclosure?: Partial<Record<Party, ConsentStatus>>;
};
/** 여러 화면에서 구독하는 매칭 ID별 진행 상황. */
type PreviewMap = Record<string, MatchProgress>;
const progressKey = "baton:preview:matches:v1";

export const defaultSlots: Slot[] = [
  { id: "slot-1", date: "2026-12-10", time: "16:00", enabled: true },
  { id: "slot-2", date: "2026-12-12", time: "15:00", enabled: true },
  { id: "slot-3", date: "2026-12-14", time: "17:00", enabled: true },
];

/** 기존 매칭 저장 형식을 읽고, 손상된 값은 저장 이력이 없는 경우와 구분한다. */
function parseProgress(raw: string | null): PreviewMap | undefined {
  try {
    const map: unknown = JSON.parse(raw ?? "{}");
    if (map && typeof map === "object" && !Array.isArray(map))
      return map as PreviewMap;
  } catch {}
  return undefined;
}

/** 제안 목록과 상세 화면에 동일한 매칭 상태를 제공한다. */
export function useMatchPreviews() {
  return parseProgress(usePreviewValue(progressKey)) ?? {};
}

/** 현재 값에 변경된 매칭의 속성만 병합하여 다른 제안을 유지한다. */
export function updateMatchPreview(id: string, patch: Partial<MatchProgress>) {
  const all = parseProgress(localStorage.getItem(progressKey)) ?? {};
  writePreviewValue(
    progressKey,
    JSON.stringify({ ...all, [id]: { ...all[id], ...patch } }),
  );
}

/** 다른 탭에서 상대방이나 면접 일정을 변경해도 같은 동의 값을 덮어쓰지 않도록 키를 나눈다. */
function consentKey(id: string, role: Party) {
  return `baton:preview:consent:${id}:${role}`;
}

/** 역할별 저장 이력이 없으면 기존 버전의 값을 사용하고, 해석할 수 없는 값은 비공개로 취급한다. */
function savedConsent(
  value: string | null,
  legacy: ConsentStatus | undefined,
): ConsentStatus | undefined {
  const status = value ?? legacy;
  if (status === undefined || status === "consented") return status;
  return "withdrawn";
}

/** 브라우저 기록을 확인하기 전에는 공개 시안의 URL만으로 동의 여부를 추정하지 않는다. */
export function useDisclosurePreview(id: string) {
  const raw = useBrowserPreviewValue(progressKey);
  const owner = useBrowserPreviewValue(consentKey(id, "owner"));
  const instructor = useBrowserPreviewValue(consentKey(id, "instructor"));
  if (raw === undefined || owner === undefined || instructor === undefined)
    return undefined;
  const all = parseProgress(raw);
  if (!all) return undefined;
  const progress = all[id] === undefined ? {} : all[id];
  if (!progress || typeof progress !== "object" || Array.isArray(progress))
    return undefined;
  const legacy = progress.disclosure;
  if (
    legacy !== undefined &&
    (!legacy || typeof legacy !== "object" || Array.isArray(legacy))
  )
    return undefined;
  return {
    ...progress,
    disclosure: {
      owner: savedConsent(owner, legacy?.owner),
      instructor: savedConsent(instructor, legacy?.instructor),
    },
  };
}

/** 현재 사용자가 확인한 동의 또는 철회만 이 매칭·역할에 저장한다. */
export function saveDisclosureConsent(
  id: string,
  role: Party,
  status: ConsentStatus,
) {
  writePreviewValue(consentKey(id, role), status);
}

/** 한국 날짜·시각에 면접 길이를 더할 때 기기의 시간대와 일광 절약 시간의 영향을 받지 않는다. */
export function slotLabels(slot: Slot) {
  const start = new Date(slot.date + "T" + slot.time + ":00Z");
  const end = new Date(start.getTime() + INTERVIEW_MINUTES * 60_000);
  const weekday = "일월화수목금토"[start.getUTCDay()];
  const endTime =
    String(end.getUTCHours()).padStart(2, "0") +
    ":" +
    String(end.getUTCMinutes()).padStart(2, "0");
  return {
    date: `${start.getUTCMonth() + 1}월 ${start.getUTCDate()}일 (${weekday})`,
    time: slot.time + "–" + endTime,
  };
}
