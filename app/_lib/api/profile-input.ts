import {
  conditions,
  payLabels,
  type ProfileInput,
  type Slot,
} from "./instructor-profile";
import { todayInKorea } from "./member-data";

export const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

/** 담당 대상이 아직 없는 과목은 입력 중에만 빈 문자열로 유지한다. */
export function subjectPairs(subject: string, grades: string[]) {
  return (grades.length ? grades : [""]).map((gradeCode) => ({
    subjectCode: subject,
    gradeCode,
  }));
}

/** 시작과 종료는 분 단위로 저장하고 당일 자정 종료는 24:00으로 구분한다. */
export function asTime(minutes: number) {
  if (minutes < 0) return "";
  return (
    String(Math.floor(minutes / 60)).padStart(2, "0") +
    ":" +
    String(minutes % 60).padStart(2, "0")
  );
}
/** 비어 있는 입력은 00:00과 구분하고 저장 전에 오류로 안내한다. */
export function asMinutes(value: string) {
  if (!value) return -1;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

/** 같은 요일만 정렬해서 비교한다. 끝과 시작이 같은 인접 수업은 허용한다. */
export function timeIssue(slots: Slot[], day: number) {
  const entries = slots
    .filter((slot) => slot.weekday === day)
    .sort((a, b) => a.startMin - b.startMin);
  for (const [index, slot] of entries.entries()) {
    if (slot.startMin < 0 || slot.endMin < 0)
      return {
        slot,
        field: slot.startMin < 0 ? "start" : "end",
        message: "시작과 종료 시간을 입력해 주세요.",
      };
    if (slot.endMin <= slot.startMin)
      return { slot, field: "end", message: "종료 시간은 시작 시간보다 늦어야 해요." };
    if (index > 0 && entries[index - 1].endMin > slot.startMin)
      return { slot, field: "start", message: "같은 요일의 시간대가 겹쳐요." };
  }
}

/** 기존 검토 요약에는 해당 요일의 오류 문구만 전달한다. */
export function timeError(slots: Slot[], day: number) {
  return timeIssue(slots, day)?.message;
}

/** 중지 상태의 임시 저장과 구직 시작·유지의 필수 입력을 구분한다. */
export function profileErrors(input: ProfileInput, complete: boolean) {
  const p = input.preferences;
  const errors: Record<string, string> = {};
  if (p.teaching.some((item) => !item.gradeCode))
    errors.teaching = "선택한 과목마다 담당 대상을 선택해 주세요.";
  if (
    p.careerMonths !== null &&
    (!Number.isInteger(p.careerMonths) ||
      p.careerMonths < 0 ||
      p.careerMonths > 491)
  )
    errors.careerMonths = "경력은 0~491개월로 입력해 주세요.";
  if (p.regions.length > 100)
    errors.regions = "지역은 100곳까지 선택할 수 있어요.";
  if (p.slots.length > 100)
    errors.slots = "시간대는 100개까지 입력할 수 있어요.";
  for (let day = 1; day <= 7; day++) {
    const message = timeError(p.slots, day);
    if (message) errors["day" + day] = message;
  }
  if (p.availableUntil && p.availableFrom && p.availableUntil < p.availableFrom)
    errors.availableUntil = "종료 가능일은 시작일과 같거나 이후여야 해요.";
  const amounts = (Object.keys(payLabels) as (keyof typeof payLabels)[]).map(
    (key) => p[key],
  );
  if (
    amounts.some(
      (value) => value !== null && (!Number.isSafeInteger(value) || value <= 0),
    )
  )
    errors.pay = "급여는 1원 이상의 정수로 입력해 주세요.";
  if (complete) {
    if (!p.teaching.length)
      errors.teaching = "과목과 담당 대상을 선택해 주세요.";
    if (
      p.teaching.some((row) => row.subjectCode === "OTHER") &&
      !p.otherSubjectName?.trim()
    )
      errors.otherSubjectName = "기타 과목명을 입력해 주세요.";
    if (p.careerMonths === null)
      errors.careerMonths = "신입은 0개월로 입력해 주세요.";
    if (!p.regions.length) errors.regions = "희망 근무 지역을 선택해 주세요.";
    if (!p.slots.length) errors.slots = "가능한 요일과 시간을 선택해 주세요.";
    if (!p.workTypes.length) errors.workTypes = "수업 형태를 선택해 주세요.";
    if (!p.termType) errors.termType = "희망 기간을 선택해 주세요.";
    if (!p.startNegotiable && !p.availableFrom)
      errors.availableFrom = "시작일을 지정하거나 협의 가능을 선택해 주세요.";
    if (p.availableUntil && p.availableUntil < todayInKorea())
      errors.availableUntil = "이미 지난 종료 가능일이에요.";
    if (amounts.every((value) => value === null))
      errors.pay = "한 가지 이상의 희망 급여를 입력해 주세요.";
    if (Object.keys(conditions).some((key) => !p.adjustments[key]))
      errors.adjustments = "다섯 가지 조건의 협의 여부를 모두 선택해 주세요.";
  }
  return errors;
}
