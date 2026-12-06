/** 검토와 미리보기에서 날짜를 같은 형식으로 표시한다. */
export function displayDate(value: string) {
  return value ? value.replaceAll("-", ".") : "선택 전";
}

/** 국내 근무지의 마감 날짜와 시각을 항상 한국 표준시로 해석한다. */
export function closingTime(date: string, time: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
  )
    return NaN;
  const ms = Date.parse(date + "T" + time + ":00+09:00");
  if (
    !Number.isFinite(ms) ||
    new Date(ms + 9 * 3600000).toISOString().slice(0, 10) !== date
  )
    return NaN;
  return ms;
}
const weekday = new Intl.DateTimeFormat("ko-KR", {
  weekday: "short",
  timeZone: "Asia/Seoul",
});
/** 달력과 시간을 따로 고르는 동안에도 아직 입력할 항목을 알려준다. */
export function deadlineLabel(date: string, time: string) {
  const end = closingTime(date, time);
  if (!Number.isFinite(end))
    return date ? date.replaceAll("-", ".") + " · 시각 선택 전" : "선택 전";
  const [hour, minute] = time.split(":").map(Number);
  const day = date.split("-").map(Number);
  return (
    day[1] +
    "월 " +
    day[2] +
    "일(" +
    weekday.format(end) +
    ") " +
    (hour < 12 ? "오전 " : "오후 ") +
    (hour % 12 || 12) +
    "시" +
    (minute ? " " + minute + "분" : "") +
    "까지"
  );
}
