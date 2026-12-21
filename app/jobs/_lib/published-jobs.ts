import "server-only";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { publicNumber } from "@/components/job-identifiers";
import { jobPay } from "@/components/job-conditions";
import { closingTime } from "@/components/recruitment-time";
import { resolveWorkRegion } from "@/components/work-regions";
import { effectiveState } from "@/components/recruitment";
import type { BoardRole, BoardJob } from "./board-types";

/** API 연결 전의 준비 안내와 조회에 성공한 빈 목록을 구분한다. */
type BoardResult =
  | { status: "preparing"; canPreview: boolean }
  | { status: "preview"; jobs: BoardJob[] };

/** 응답 상태를 정하는 프록시와 상세 화면이 동일한 공개 목록에서만 공고를 찾는다. */
export function findPublishedJob(board: BoardResult, id: string) {
  if (board.status === "preparing") return undefined;
  return board.jobs.find((job) => job.id === id);
}

/** 목록, 상세와 접근 검사에서 같은 기준으로 개발용 공고를 격리한다. */
export async function publishedJobs(
  role: BoardRole,
  now: number,
  mode?: string | string[],
): Promise<BoardResult> {
  // 공개 공고 API 연결 전까지 운영 빌드와 실제 로그인 요청은 시연 저장소를 읽지 않는다.
  if (process.env.NODE_ENV !== "development" || (await hasWebSessionCookie()))
    return { status: "preparing", canPreview: false };
  // 원장·강사는 서버에서 확인한 시연 세션만 사용하고, 비회원은 직접 미리보기를 연다.
  if (role === "guest" && mode !== "preview")
    return { status: "preparing", canPreview: true };
  return { status: "preview", jobs: await previewJobs(role, now) };
}

/** 개발용 모집 자료에서 공개를 선택한 모집 중 공고의 역할별 허용 필드만 구성한다. */
async function previewJobs(role: BoardRole, now: number): Promise<BoardJob[]> {
  const [{ publishedSummaries, instructorConditions }, { allRecruitments }] =
    await Promise.all([import("./fixtures"), import("./recruitment-store")]);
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
