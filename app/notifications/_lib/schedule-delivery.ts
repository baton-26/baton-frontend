import "server-only";
import type { RecruitmentCatalog } from "@/app/jobs/_lib/recruitment-store";
import type { InterviewSchedule } from "@/components/member/interview-types";
import type { MatchRole } from "@/components/member/recommendations";
import type { MatchFixture } from "@/app/matches/_lib/fixtures";

/** 일정 변경이 확정될 때 수신자별로 남기는 예시 발송 기록이다. */
export type ScheduleDelivery = {
  id: string;
  recipient: string;
  number: string;
  stage: InterviewSchedule["stage"] | "cancelled" | "venue" | "disclosed";
  sentAt: string;
};

/** 일정과 알림을 같은 저장에 반영한다. 이미 받은 알림은 이후 수신 설정을 변경해도 유지된다. */
export function withScheduleDelivery(
  catalog: RecruitmentCatalog,
  match: MatchFixture,
  actor: MatchRole,
  stage: ScheduleDelivery["stage"],
  revision: number,
): RecruitmentCatalog {
  const recipient = actor === "owner" ? match.instructor : match.owner;
  if (catalog.noticeStates?.[recipient]?.preferences.interviews === false)
    return catalog;
  const delivery: ScheduleDelivery = {
    id: "schedule-" + match.number + "-" + revision,
    recipient,
    number: match.number,
    stage,
    sentAt: new Date().toISOString(),
  };
  return {
    ...catalog,
    scheduleDeliveries: [...(catalog.scheduleDeliveries ?? []), delivery],
  };
}
