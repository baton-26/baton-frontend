import "server-only";
import { publishedSummaries, instructorConditions } from "./fixtures";
import { allRecruitments } from "./recruitment-store";
import { publicNumber } from "@/components/job-identifiers";
import { jobPay } from "@/components/job-conditions";
import { closingTime } from "@/components/recruitment-time";
import { resolveWorkRegion } from "@/components/work-regions";
import { effectiveState } from "@/components/recruitment";
import type { BoardRole, BoardJob } from "./board-types";

/** 공개를 선택한 모집 중 공고만 남기고, 조회 역할별로 허용한 필드를 직접 구성한다. */
export async function publishedJobs(
  role: BoardRole,
  now: number,
): Promise<BoardJob[]> {
  const { records, seeds } = await allRecruitments();
  const managed = Object.values({
    ...Object.fromEntries(seeds.map((row) => [row.id, row])),
    ...records,
  })
    .filter(
      (row) =>
        row.job.board &&
        effectiveState(row, now) === "open" &&
        (row.scope === "example" || row.scope.startsWith("owner-")),
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const managedIds = new Set(seeds.map((s) => publicNumber(s.id)));
  const others = publishedSummaries(now, new Set())
    .filter((row) => !managedIds.has(row.id))
    .map((row) =>
      role === "instructor"
        ? { ...row, teaching: instructorConditions[row.id] }
        : row,
    );
  return [
    ...managed.flatMap((row) => {
      const job = row.job,
        region = resolveWorkRegion(job.region),
        end = closingTime(job.deadline, job.deadlineTime);
      if (!region.city || !region.full || !Number.isFinite(end) || end <= now)
        return [];
      const daysLeft =
        Math.floor((end + 32400000) / 86400000) -
        Math.floor((now + 32400000) / 86400000);
      // 실제 검수를 대신하는 시연에서는 임의의 자유 입력을 공개 응답에 복사하지 않는다.
      const subjects = job.subjects.map((s) =>
        s === "기타" && ["로봇 코딩", "코딩"].includes(job.otherSubjectName)
          ? job.otherSubjectName
          : s,
      );
      const base = {
        id: publicNumber(row.id),
        city: region.city.name,
        subjects,
        lesson: job.lesson,
        pay: jobPay(job).replace(" · 세전", ""),
        daysLeft,
      };
      return [
        role === "instructor"
          ? {
              ...base,
              teaching: {
                locality: region.locality,
                grades: job.grades,
                schedule: job.days.map((day) => ({
                  day,
                  ...job.dayTimes[day],
                })),
                experience: job.experience,
                starts: job.startFlexible
                  ? "협의 가능"
                  : job.startDate.replaceAll("-", "."),
              },
            }
          : base,
      ];
    }),
    ...others,
  ];
}
