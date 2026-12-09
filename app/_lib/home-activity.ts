import "server-only";
import { recommendations } from "@/app/matches/_lib/match-store";
import { recruitmentAccess } from "@/app/owner/_lib/academy-store";
import { ownerRecruitments } from "@/app/owner/_lib/owner-recruitments";
import { effectiveState } from "@/components/recruitment";
import { statusLabel } from "@/components/owner/academy-types";
import {
  recommendationUrl,
  matchStatusLabels,
} from "@/components/member/recommendations";
import type { HomeActivity } from "@/components/member-home";
import type { Member } from "@/app/notifications/_lib/member-state";

/** 메인에 본인 또는 선택한 학원의 건수와 실제로 열 수 있는 다음 행동 한 건만 전달한다. */
export async function homeActivity(member: Member): Promise<HomeActivity> {
  const inbox = "/proposals?role=" + member.role;
  let items = await recommendations(member);
  let openJobs = 0;
  let badge = "강사 계정";
  if (member.role === "owner") {
    const access = await recruitmentAccess();
    const { jobs, now } = await ownerRecruitments(access);
    const academy = access.workspace.academies.find(
      (a) => a.id === access.workspace.selectedId,
    );
    const ids = new Set(jobs.map((job) => job.id));
    items = items.filter((item) => item.ownerJobId && ids.has(item.ownerJobId));
    openJobs = jobs.filter((job) => effectiveState(job, now) === "open").length;
    badge = academy ? "학원 " + statusLabel[academy.status] : "원장 계정";
  }
  const required = items.filter((item) => item.status === "required");
  const slots = items.filter((item) => item.selectSchedule);
  const next =
    items.find((item) => item.resultRequested) ?? required[0] ?? slots[0];
  const metrics =
    member.role === "owner"
      ? [
          { label: "모집 중인 구인", count: openJobs, href: "/owner" },
          { label: "응답 필요", count: required.length, href: inbox },
        ]
      : [
          { label: "응답할 추천", count: required.length, href: inbox },
          {
            label: "일정 선택 필요",
            count: slots.length,
            href: slots[0]
              ? "/matches/" + slots[0].number + "/schedule"
              : inbox,
          },
        ];
  return {
    badge,
    metrics,
    next: next
      ? {
          title: next.subject,
          label: next.resultRequested
            ? "채용 결과 기록"
            : next.selectSchedule
              ? "면접 일정 선택"
              : next.fit,
          detail:
            (member.role === "owner" ? "TC-" : "AC-") +
            next.number +
            " · " +
            (next.resultRequested
              ? "아직 결정 전"
              : matchStatusLabels[next.status]),
          href: next.selectSchedule
            ? "/matches/" + next.number + "/schedule"
            : recommendationUrl(next),
        }
      : undefined,
  };
}
