import type { Page } from "./member-data";
import type { Result } from "./hiring";
import type { Interview } from "./interviews";
import type { BoardJob, BoardSummary } from "@/app/jobs/_lib/board-types";

/** 홈에서 한 번에 표시할 공고 수를 실제 요청과 미리보기에 동일하게 적용한다. */
export const homeJobLimit = 3;

/** 개발용 미리보기에서도 강사 전용 상세 조건은 홈으로 전달하지 않는다. */
export function homeJobs(jobs: BoardJob[]): BoardSummary[] {
  return jobs
    .slice(0, homeJobLimit)
    .map(({ id, city, subjects, lesson, pay, daysLeft }) => ({
      id,
      city,
      subjects,
      lesson,
      pay,
      daysLeft,
    }));
}

/** 응답하지 않은 본인 추천만 센다. 다음 페이지가 남으면 총 건수나 0건을 단정할 수 없다. */
export function pendingRecommendations<T extends { answered: boolean }>(
  page: Page<T>,
) {
  const pending = page.items.filter((item) => !item.answered);
  return {
    count: pending.length,
    more: page.nextCursor !== null,
    first: pending[0],
  };
}

/** 역할별 홈에서 열 수 있는 대상과 익명 보조 문구다. */
export type HomeLink = { title: string; detail: string; href: string };

/** 실제 계정과 개발용 미리보기는 같은 화면에 서로 다른 출처의 요약을 전달한다. */
export type HomeActivity = {
  count: number;
  more: boolean;
  interview?: HomeLink;
  highlight?: HomeLink;
};

/** 이어지는 목록은 첫 화면에서 확인한 최소 건수만 안내한다. */
export function countLabel<T>(
  page: Page<T>,
  include: (row: T) => boolean = () => true,
) {
  const count = page.items.filter(include).length;
  if (!page.nextCursor) return count + "건";
  return count ? count + "건 이상" : "목록 확인";
}

/** 면접을 마친 뒤 현재 역할이 직접 처리할 결과만 센다. */
export function needsResult(
  role: "OWNER" | "INSTRUCTOR",
  status: Result["status"],
) {
  return role === "OWNER"
    ? status === "PENDING" || status === "UNDECIDED"
    : status === "AWAITING_CONFIRMATION";
}

/** 서버에서 확정한 시간 중 아직 시작하지 않은 일정을 시간순으로 안내한다. */
export function upcoming(items: Interview[], now: number) {
  return items
    .filter(
      (row) =>
        row.state === "CONFIRMED" &&
        row.selected &&
        Date.parse(row.selected.startAt) >= now,
    )
    .sort(
      (a, b) =>
        Date.parse(a.selected!.startAt) - Date.parse(b.selected!.startAt),
    );
}
