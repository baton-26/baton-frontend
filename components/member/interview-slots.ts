import { INTERVIEW_MINUTES, type Slot } from "./interview-types";

/** 후보는 기기의 시간대와 관계없이 한국 시각으로 비교한다. */
export function slotStart(slot: Slot) {
  return Date.parse(slot.date + "T" + slot.time + ":00+09:00");
}

/** 저장 시점과 제출 시점 모두 지난 시각과 겹치는 후보를 검사한다. */
export function slotError(slot: Slot, others: Slot[], now: number) {
  const start = slotStart(slot);
  if (!Number.isFinite(start) || start <= now)
    return "지난 시간은 선택할 수 없어요. 현재 시각 이후의 시간을 골라 주세요.";
  if (
    others.some(
      (other) =>
        other.id !== slot.id &&
        Math.abs(slotStart(other) - start) < INTERVIEW_MINUTES * 60_000,
    )
  )
    return "이미 등록한 시간이에요. 겹치지 않는 날짜와 시간으로 변경해 주세요.";
  return "";
}

/** 선택을 해제한 과거 후보는 전송 대상에서 제외한다. */
export function offerError(slots: Slot[], now: number) {
  const enabled = slots.filter((s) => s.enabled);
  if (!enabled.length)
    return "후보 시간을 골라 주세요. 한 개 이상 선택한 뒤 다시 보내 주세요.";
  for (const slot of enabled) {
    const error = slotError(slot, enabled, now);
    if (error) return error;
  }
  return "";
}
