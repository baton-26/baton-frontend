export const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

/** 선택한 한 요일에 반복되는 근무 구간이다. */
export type DayRange = { start: string; end: string };
/** 선택한 요일을 키로 하여 각 구간을 독립적으로 관리한다. */
export type DayTimes = Record<string, DayRange>;

export const DEFAULT_RANGE: DayRange = { start: "16:00", end: "20:00" };

/** 옛 공통 시간을 선택한 요일마다 복사하고, 저장된 개별 구간과 비어 있는 입력값은 보존한다. */
export function readDayTimes(
  days: string[],
  saved?: DayTimes,
  fallback = DEFAULT_RANGE,
): DayTimes {
  return Object.fromEntries(
    days.map((day) => [
      day,
      {
        start: saved?.[day]?.start ?? fallback.start,
        end: saved?.[day]?.end ?? fallback.end,
      },
    ]),
  );
}

/** 각 요일의 시간 입력 아래에 표시할 오류를 구한다. */
export function timeErrors(days: string[], times: DayTimes) {
  const errors: Record<string, string> = {};
  for (const day of days) {
    const range = times[day];
    if (!range?.start || !range.end)
      errors["time-" + day] = "시작 시간과 종료 시간을 입력해 주세요.";
    else if (range.start >= range.end)
      errors["time-" + day] = "종료 시간은 시작 시간보다 늦어야 합니다.";
  }
  return errors;
}

/** 미리보기와 목록에서 각 요일과 시간을 같은 순서로 읽는다. */
export function weeklySummary(
  days: string[],
  times: DayTimes,
  separator = "\n",
) {
  return (
    days
      .map(
        (day) => `${day} ${times[day]?.start || "—"}–${times[day]?.end || "—"}`,
      )
      .join(separator) || "요일 선택 전"
  );
}
