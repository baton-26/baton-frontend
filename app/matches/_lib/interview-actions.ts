"use server";
import { refresh } from "next/cache";
import { changeConsent, changeInterview } from "./interview-access";
import type { ScheduleChange } from "@/components/member/interview-types";
import type { MatchRole } from "@/components/member/recommendations";
/** 기존 일정 버튼으로 제출된 변경을 권한 검사 후 반영한다. */
export async function saveSchedule(
  number: string,
  role: MatchRole,
  revision: number,
  change: ScheduleChange,
) {
  const ok = await changeInterview(number, role, revision, change);
  refresh();
  return ok;
}
/** 동의·철회 후 새 권한에 맞는 화면을 다시 읽는다. */
export async function saveConsent(
  number: string,
  role: MatchRole,
  revision: number,
  consent: boolean,
) {
  const ok = await changeConsent(number, role, revision, consent);
  refresh();
  return ok;
}
