import "server-only";
import { recommendations } from "@/app/matches/_lib/match-store";
import { recruitmentAccess } from "@/app/owner/_lib/academy-store";
import { ownerRecruitments } from "@/app/owner/_lib/owner-recruitments";
import { effectiveState } from "@/components/recruitment";
import { recommendationUrl } from "@/components/member/recommendations";
import type { HomeActivity, HomeLink } from "@/app/_lib/api/home";
import type { Member } from "@/app/notifications/_lib/member-state";

/** 개발용 회원도 본인 또는 선택한 학원의 미리보기만 열 수 있도록 범위를 제한한다. */
export async function homeActivity(member: Member): Promise<HomeActivity> {
  let items = await recommendations(member);
  let highlight: HomeLink | undefined;
  const owner = member.role === "owner";
  if (owner) {
    const { jobs, now } = await ownerRecruitments(await recruitmentAccess());
    const ids = new Set(jobs.map((job) => job.id));
    items = items.filter((item) => item.ownerJobId && ids.has(item.ownerJobId));
    const open = jobs.filter((job) => effectiveState(job, now) === "open");
    highlight = {
      title: "내 구인 관리",
      detail: "모집 중 " + open.length + "건",
      href: "/owner",
    };
  }
  const required = items.filter((item) => item.status === "required");
  const first = required[0];
  if (!owner && first) {
    highlight = {
      title: first.publicTitle || first.subject,
      detail: "AC-" + first.number,
      href: recommendationUrl(first),
    };
  }
  const meeting = items.find((item) => item.selectSchedule);
  return {
    count: required.length,
    more: false,
    highlight,
    interview: meeting && {
      title: owner ? "면접 일정 조율" : "면접 일정 선택",
      detail: (owner ? "TC-" : "AC-") + meeting.number,
      href: "/matches/" + meeting.number + "/schedule",
    },
  };
}
