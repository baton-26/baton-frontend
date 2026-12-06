"use client";
import { createContext, useContext, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ACADEMY_REGION_KEY, resolveWorkRegion } from "../work-regions";
import { usePreviewValue } from "../preview-storage";
import { mainAcademyId, type AcademyWorkspace } from "./academy-types";

const AcademyContext = createContext<AcademyWorkspace | null>(null);
const refreshKey = "baton:academy-updated";

/** 다른 탭에는 학원 정보 대신 다시 조회해야 한다는 신호만 보낸다. */
export function announceAcademyChange() {
  try {
    localStorage.setItem(
      refreshKey,
      crypto.getRandomValues(new Uint32Array(2)).join("-"),
    );
  } catch {
    /* 현재 탭은 서버 응답으로 갱신한다. */
  }
}

/** 원장 경로 사이에 현재 서버 응답을 공유하고 다른 탭의 전환·서류 제출을 반영한다. */
export function AcademyProvider({
  workspace,
  children,
}: {
  workspace: AcademyWorkspace;
  children: React.ReactNode;
}) {
  const router = useRouter();
  useEffect(() => {
    /** 학원 또는 로그인 상태가 바뀌면 현재 요청의 권한으로 다시 조회한다. */
    function sync(event: StorageEvent) {
      if (
        event.key === refreshKey ||
        event.key === "baton:board-session-change"
      )
        router.refresh();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [router]);
  return (
    <AcademyContext.Provider value={workspace}>
      {children}
    </AcademyContext.Provider>
  );
}

/** 학원 ID로 선택을 해석하고 구버전에서 저장한 기본 지역은 본원에만 적용한다. */
export function useOwnerAcademy() {
  const workspace = useContext(AcademyContext);
  const legacy = usePreviewValue(ACADEMY_REGION_KEY);
  if (!workspace) throw new Error("학원 목록을 불러오지 못했어요.");
  const active = workspace.academies.find(
    (a) => a.id === workspace.selectedId,
  )!;
  const academy =
    active.id === mainAcademyId && !active.basicSaved && legacy !== null
      ? { ...active, region: resolveWorkRegion(legacy).full || "" }
      : active;
  return { academy, academies: workspace.academies };
}
