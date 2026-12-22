"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ACADEMY_REGION_KEY, resolveWorkRegion } from "../work-regions";
import { usePreviewValue, ownerWorkspaceChangeKey } from "../preview-storage";
import { closingTime } from "../recruitment-time";
import type { OwnerRecruitment } from "../recruitment";
import { mainAcademyId, type AcademyWorkspace } from "./academy-types";

/** 현재 학원에 허용된 구인과 응답 시각을 함께 전달한다. */
type OwnerData = {
  workspace: AcademyWorkspace;
  jobs: OwnerRecruitment[];
  now: number;
};
/** 등록 응답을 받은 탭에서만 같은 버전의 모집 시작 안내를 보여 준다. */
type Published = Pick<OwnerRecruitment, "id" | "version"> | null;

const AcademyContext = createContext<
  | (OwnerData & {
      published: Published;
      setPublished: (value: Published) => void;
    })
  | null
>(null);

/** 다른 탭에는 학원 정보 대신 다시 조회해야 한다는 신호만 보낸다. */
export function announceAcademyChange() {
  try {
    localStorage.setItem(
      ownerWorkspaceChangeKey,
      crypto.getRandomValues(new Uint32Array(2)).join("-"),
    );
  } catch {
    /* 현재 탭은 서버 응답으로 갱신한다. */
  }
}

/** 원장 경로 사이에 현재 서버 응답을 공유하고 다른 탭의 전환·인증 신청을 반영한다. */
export function AcademyProvider({
  workspace,
  jobs,
  now,
  children,
}: {
  workspace: AcademyWorkspace;
  jobs: OwnerRecruitment[];
  now: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [published, setPublished] = useState<Published>(null);
  useEffect(() => {
    /** 학원 또는 로그인 상태가 바뀌면 현재 요청의 권한으로 다시 조회한다. */
    function sync(event: StorageEvent) {
      if (
        event.key === ownerWorkspaceChangeKey ||
        event.key === "baton:board-session-change"
      )
        router.refresh();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [router]);
  useEffect(() => {
    const ends = jobs
      .filter((row) => row.state === "open" || row.state === "paused")
      .map((row) => closingTime(row.job.deadline, row.job.deadlineTime))
      .filter((end) => end > now);
    if (!ends.length) return;
    const timer = window.setTimeout(
      () => router.refresh(),
      Math.min(2147483647, Math.max(5, Math.min(...ends) - Date.now() + 5)),
    );
    return () => clearTimeout(timer);
  }, [jobs, now, router]);
  return (
    <AcademyContext.Provider
      value={{ workspace, jobs, now, published, setPublished }}
    >
      {children}
    </AcademyContext.Provider>
  );
}

/** 학원 ID로 선택을 해석하고 구버전에서 저장한 기본 지역은 본원에만 적용한다. */
export function useOwnerAcademy() {
  const data = useContext(AcademyContext);
  const legacy = usePreviewValue(ACADEMY_REGION_KEY);
  if (!data) throw new Error("학원 목록을 불러오지 못했어요.");
  const { workspace, jobs, now } = data;
  const active = workspace.academies.find(
    (a) => a.id === workspace.selectedId,
  )!;
  const academy =
    active.id === mainAcademyId && !active.basicSaved && legacy !== null
      ? { ...active, region: resolveWorkRegion(legacy).full || "" }
      : active;
  return {
    academy,
    academies: workspace.academies,
    jobs,
    now,
    published: data.published,
    setPublished: data.setPublished,
  };
}
