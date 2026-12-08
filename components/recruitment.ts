import type { ChangeReview } from "./member/condition-revision";
import { type JobConditions, OTHER_SUBJECT } from "./job-conditions";
import { closingTime } from "./recruitment-time";
import { EXPERIENCE, LESSONS } from "./job-options";
import { resolveWorkRegion } from "./work-regions";
import { timeErrors } from "./weekly-hours";

/** 상세와 원장 홈이 함께 사용하는 모집 상태다. */
export type RecruitmentState = "draft" | "open" | "paused" | "closed";
export const recruitmentLabels = {
  draft: "모집 초안",
  open: "모집 중",
  paused: "모집 중지",
  closed: "모집 종료",
};
/** 원장에게만 제공하는 공고와 추천·결과 요약이다. */
export type OwnerRecruitment = {
  id: string;
  academyId: string;
  job: JobConditions;
  state: RecruitmentState;
  version: number;
  publishedAt: string;
  ongoing: number;
  result?: { teacher: string };
};
/** 서버가 폼에 연결할 필드 오류 또는 반영된 공고의 식별자와 버전이다. */
export type RecruitmentResult =
  | { ok: true; id: string; version: number }
  | { ok: false; errors: Record<string, string>; review?: ChangeReview };
/** 기한에 도달한 모집은 중지 중인 경우까지 종료로 표시한다. */
export function effectiveState(
  record: OwnerRecruitment,
  now: number,
): RecruitmentState {
  return record.state !== "draft" &&
    closingTime(record.job.deadline, record.job.deadlineTime) <= now
    ? "closed"
    : record.state;
}
/** 모집을 시작하거나 조건을 수정할 때 지역·기간·한국 시간 마감·각 요일의 입력을 검사한다. */
export function validateJob(job: JobConditions, now: number) {
  const errors: Record<string, string> = {};
  if (!LESSONS.includes(job.lesson))
    errors.lesson = "수업 형태를 선택해 주세요.";
  if (!EXPERIENCE.includes(job.experience))
    errors.experience = "필요 경력을 선택해 주세요.";
  if (!["장기 근무", "단기 근무", "협의 가능"].includes(job.duration))
    errors.duration = "근무 기간을 선택해 주세요.";
  if (!job.title.trim()) errors.title = "구인 제목을 입력해 주세요.";
  if (!job.subjects.length) errors.subjects = "과목을 하나 이상 선택해 주세요.";
  if (job.subjects.includes(OTHER_SUBJECT) && !job.otherSubjectName.trim())
    errors.otherSubjectName = "기타 과목명을 입력해 주세요.";
  if (!job.grades.length)
    errors.grades = "대상 학년을 하나 이상 선택해 주세요.";
  if (!resolveWorkRegion(job.region).full)
    errors.region = "근무할 읍·면·동을 선택해 주세요.";
  if (!job.startFlexible && !job.startDate)
    errors.startDate =
      "근무 시작 예정일을 선택하거나 협의 가능을 체크해 주세요.";
  if (
    job.duration === "단기 근무" &&
    (!job.endDate || (!job.startFlexible && job.endDate <= job.startDate))
  )
    errors.endDate = "근무 시작 예정일보다 늦은 종료일을 선택해 주세요.";
  if (!job.deadline) errors.deadline = "모집 마감일을 선택해 주세요.";
  else if (!job.startFlexible && job.startDate && job.deadline > job.startDate)
    errors.deadline =
      "모집 마감일은 근무 시작 예정일 이전 또는 같은 날로 선택해 주세요.";
  if (!job.deadlineTime)
    errors.deadlineTime = "모집 마감 시각을 선택해 주세요.";
  else if (job.deadline && !(closingTime(job.deadline, job.deadlineTime) > now))
    errors.deadlineTime = "현재보다 늦은 모집 마감 일시를 선택해 주세요.";
  if (!Number.isInteger(Number(job.people)) || Number(job.people) < 1)
    errors.people = "모집 인원은 1명 이상의 정수로 입력해 주세요.";
  if (!job.days.length) errors.days = "근무 요일을 하나 이상 선택해 주세요.";
  Object.assign(errors, timeErrors(job.days, job.dayTimes));
  if (
    !["월급", "시급", "회당"].includes(job.payUnit) ||
    !Number.isFinite(Number(job.payMin)) ||
    !Number.isFinite(Number(job.payMax)) ||
    !job.payMin ||
    Number(job.payMin) <= 0 ||
    !job.payMax ||
    Number(job.payMax) < Number(job.payMin)
  )
    errors.pay = "급여 하한은 0보다 크게, 상한은 하한 이상으로 입력해 주세요.";
  if (!job.description.trim())
    errors.description = "담당 수업과 필수 조건을 입력해 주세요.";
  return errors;
}
