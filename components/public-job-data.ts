"use client";
import { useSyncExternalStore } from "react";
import { postingAcademyId } from "./owner/academy-types";
import { useOwnerAcademy } from "./owner/academy-context";
import { subscribePreview, writePreviewValue } from "./preview-storage";
import { PUBLISHED_KEY, readStoredJob } from "./job-conditions";
import { isOwnerJobId } from "./job-identifiers";
import {
  effectiveState,
  type RecruitmentState,
  type OwnerRecruitment,
} from "./recruitment";

/** 구버전이 이 브라우저에 남긴 공고만 읽는다. 새 구인의 원본은 서버 응답에 있다. */
function legacySnapshot() {
  try {
    const saved: [string, string, boolean][] = [];
    const prefix = PUBLISHED_KEY + ":";
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const id = key.slice(prefix.length),
        raw = localStorage.getItem(key);
      if (isOwnerJobId(id) && raw)
        saved.push([
          id,
          raw,
          localStorage.getItem("baton:job-paused:" + id) === "true",
        ]);
    }
    return JSON.stringify(saved);
  } catch {
    return "[]";
  }
}

/** 현재 학원 서버 자료를 우선하고 아직 이관하지 않은 옛 공고는 해당 기기에서 복원한다. */
export function useManagedJobs() {
  const { academy, jobs, now } = useOwnerAcademy();
  const snapshot = useSyncExternalStore(
    subscribePreview,
    legacySnapshot,
    () => "[]",
  );
  const records = new Map(jobs.map((job) => [job.id, job]));
  for (const [id, raw, paused] of JSON.parse(snapshot) as [
    string,
    string,
    boolean,
  ][]) {
    const current = records.get(id);
    if (
      (current && current.version > 0) ||
      postingAcademyId(id, raw) !== academy.id
    )
      continue;
    try {
      const job = readStoredJob(raw);
      const old = JSON.parse(raw);
      if (typeof old.board !== "boolean")
        job.board = current?.job.board ?? false;
      const base: OwnerRecruitment = current ?? {
        id,
        academyId: academy.id,
        job,
        state: "open",
        version: -1,
        publishedAt: "",
        ongoing: 0,
      };
      const localState = old.recruitmentState;
      const state =
        !current && ["paused", "closed", "open"].includes(localState)
          ? localState
          : paused
            ? "paused"
            : base.state;
      records.set(id, { ...base, job, state });
    } catch {
      /* 손상된 예전 저장값 하나가 다른 공고를 가리지 않게 한다. */
    }
  }
  return { records: [...records.values()], now };
}

/** 서버에 등록되기 전의 개인 로컬 공고는 원래 번호와 원본을 유지해 상태를 저장한다. */
export function changeLegacyRecruitment(
  record: OwnerRecruitment,
  next: Exclude<RecruitmentState, "draft">,
) {
  const key = PUBLISHED_KEY + ":" + record.id;
  const raw = localStorage.getItem(key);
  if (!raw) return false;
  const saved = JSON.parse(raw);
  const closed =
    saved.recruitmentState === "closed" ||
    effectiveState(record, Date.now()) === "closed";
  const state =
    saved.recruitmentState ??
    (localStorage.getItem("baton:job-paused:" + record.id) === "true"
      ? "paused"
      : "open");
  if (closed || state !== record.state) return false;
  writePreviewValue(key, JSON.stringify({ ...saved, recruitmentState: next }));
  return true;
}
