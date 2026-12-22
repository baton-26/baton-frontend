"use server";
import { refresh, revalidatePath } from "next/cache";
import {
  cancelInterview,
  changeVenue,
  changeConsent,
  changeInterview,
  changeResult,
  answerHiring,
} from "./interview-access";
import type { ScheduleChange } from "@/components/member/interview-types";
import type { MatchRole } from "@/components/member/recommendations";
import type { ResultDecision } from "@/components/member/interview-result-types";

/** 결과를 저장한 다음 페이지 이동과 뒤로 가기에서도 최신 매칭 기록을 조회하게 한다. */
export async function saveInterviewResult(
  number: string,
  revision: number,
  decision: ResultDecision,
) {
  const ok = await changeResult(number, revision, decision);
  if (ok) {
    revalidatePath("/matches/" + number + "/result");
    revalidatePath("/matches/" + number + "/disclosure");
    revalidatePath("/owner");
    revalidatePath("/jobs");
  }
  refresh();
  return ok;
}
/** 응답 전에 권한과 기한을 다시 확인하고 양측의 공개 화면을 무효화한다. */
export async function saveHiringAnswer(
  number: string,
  revision: number,
  answer: "confirm" | "dispute",
) {
  const ok = await answerHiring(number, revision, answer);
  if (ok) revalidatePath("/matches/" + number + "/disclosure");
  refresh();
  return ok;
}
/** 기존 일정 버튼으로 제출된 변경을 권한 검사 후 반영한다. */
export async function saveSchedule(
  number: string,
  role: MatchRole,
  revision: number,
  change: ScheduleChange,
) {
  const ok = await changeInterview(number, role, revision, change);
  if (ok && change.stage === "reschedule")
    revalidatePath("/matches/" + number + "/disclosure");
  refresh();
  return ok;
}
/** 동의 후 새 권한에 맞는 화면을 다시 읽는다. */
export async function saveConsent(
  number: string,
  role: MatchRole,
  revision: number,
) {
  const ok = await changeConsent(number, role, revision);
  refresh();
  return ok;
}

/** 일정과 공개 동의를 함께 종료하고 뒤로 가기에 남은 화면을 갱신한다. */
export async function cancelSchedule(
  number: string,
  role: MatchRole,
  revision: number,
) {
  const ok = await cancelInterview(number, role, revision);
  if (ok) revalidatePath("/matches/" + number + "/disclosure");
  refresh();
  return ok;
}
/** 원장의 변경 확인 버튼으로만 새 면접 장소를 반영한다. */
export async function saveVenue(
  number: string,
  revision: number,
  venue: string,
) {
  const ok = await changeVenue(number, revision, venue);
  refresh();
  return ok;
}
