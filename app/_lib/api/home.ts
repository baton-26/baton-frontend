import type { Page } from "./member-data";
import type { Result } from "./hiring";
import type { Interview } from "./interviews";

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
