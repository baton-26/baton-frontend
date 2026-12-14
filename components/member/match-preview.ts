import { INTERVIEW_MINUTES, type Slot } from "./interview-types";
/** 한국 날짜·시각에 면접 길이를 더할 때 기기의 시간대와 일광 절약 시간의 영향을 받지 않는다. */
export function slotLabels(slot: Slot) {
  const start = new Date(slot.date + "T" + slot.time + ":00Z");
  const end = new Date(start.getTime() + INTERVIEW_MINUTES * 60_000);
  const weekday = "일월화수목금토"[start.getUTCDay()];
  const endTime =
    String(end.getUTCHours()).padStart(2, "0") +
    ":" +
    String(end.getUTCMinutes()).padStart(2, "0");
  return {
    date: `${start.getUTCMonth() + 1}월 ${start.getUTCDate()}일 (${weekday})`,
    time: slot.time + "–" + endTime,
  };
}
