import "server-only";
import { DEFAULT_JOB, type JobConditions } from "@/components/job-conditions";
import {
  AUDIENCES,
  DUTIES,
  EXPERIENCE,
  LESSONS,
  SUBJECTS,
} from "@/components/job-options";
import { WEEKDAYS, timeErrors } from "@/components/weekly-hours";
import { readSubjectName } from "@/components/subject-name";
import { validateJob } from "@/components/recruitment";
import type { Academy } from "@/components/owner/academy-types";

/** 요청 본문에서 알려진 필드와 선택값만 넘긴다. 서버가 반환하는 상태·소유자는 입력으로 받지 않는다. */
export function canonicalJob(raw: JobConditions): JobConditions {
  const job = structuredClone(DEFAULT_JOB);
  for (const [key, template] of Object.entries(DEFAULT_JOB)) {
    const value = raw?.[key as keyof JobConditions];
    if (typeof template === "string") {
      if (typeof value !== "string") throw new Error("잘못된 구인 입력");
      Object.assign(job, { [key]: value.trim() });
    }
  }
  /** 지정된 목록에서 실제 선택한 항목만 정해진 순서로 추린다. */
  function selected(options: string[], input: unknown) {
    if (!Array.isArray(input) || input.some((item) => !options.includes(item)))
      throw new Error("알 수 없는 선택지");
    return options.filter((item) => input.includes(item));
  }
  job.subjects = selected(SUBJECTS, raw.subjects);
  job.grades = selected(AUDIENCES, raw.grades);
  job.days = selected(WEEKDAYS, raw.days);
  job.duties = selected(DUTIES, raw.duties);
  job.dayTimes = Object.fromEntries(
    job.days.map((d) => {
      const pair = raw.dayTimes?.[d];
      if (
        !pair ||
        typeof pair.start !== "string" ||
        typeof pair.end !== "string" ||
        [pair.start, pair.end].some(
          (t) => t !== "" && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t),
        )
      )
        throw new Error("잘못된 요일별 시간");
      return [d, { start: pair.start, end: pair.end }];
    }),
  );
  job.flexibility = Object.fromEntries(
    Object.keys(DEFAULT_JOB.flexibility).map((k) => [
      k,
      raw.flexibility?.[k] === "협의 가능" ? "협의 가능" : "필수",
    ]),
  );
  job.startFlexible = raw.startFlexible === true;
  job.board = raw.board === true;
  job.otherSubjectName = job.subjects.includes("기타")
    ? readSubjectName(job.otherSubjectName).text
    : "";
  if (!LESSONS.includes(job.lesson) || !EXPERIENCE.includes(job.experience))
    throw new Error("알 수 없는 수업 조건");
  if (job.duration !== "단기 근무") job.endDate = "";
  return job;
}

/** 예시 서버가 식별 정보와 입력값을 검사해 해당 필드의 오류를 반환한다. */
export function jobFieldErrors(
  job: JobConditions,
  academies: Academy[],
  draft: boolean,
  allowPast = false,
) {
  const errors: Record<string, string> = draft
    ? {}
    : validateJob(job, allowPast ? -Infinity : Date.now());
  if (draft) {
    if (job.payMin && job.payMax && Number(job.payMax) < Number(job.payMin))
      errors.pay = "급여 상한을 하한 이상으로 입력해 주세요.";
    if (
      job.duration === "단기 근무" &&
      !job.startFlexible &&
      job.startDate &&
      job.endDate &&
      job.endDate <= job.startDate
    )
      errors.endDate = "근무 시작 예정일보다 늦은 종료일을 선택해 주세요.";
    for (const [field, issue] of Object.entries(
      timeErrors(job.days, job.dayTimes),
    )) {
      const range = job.dayTimes[field.slice(5)];
      if (range?.start && range.end) errors[field] = issue;
    }
  }
  const schoolNames = academies
    .map((a) => a.name.normalize("NFKC").replace(/\s/g, "").toLowerCase())
    .filter(Boolean);
  for (const key of [
    "title",
    "description",
    "note",
    "otherSubjectName",
  ] as const) {
    const text = job[key].normalize("NFKC"),
      compact = text.replace(/\s/g, "").toLowerCase();
    if (
      /(?:\+?82[\s().-]*)?0?\d{1,3}[\s().-]*\d{3,4}[\s().-]*\d{4}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|https?:\/\/|(?:open\.kakao\.com|카카오톡\s*(?:아이디|ID)|카톡\s*(?:아이디|ID))|[가-힣a-z0-9]{2,}학원/i.test(
        text,
      ) ||
      schoolNames.some((name) => compact.includes(name))
    )
      errors[key] = "연락처와 학원명은 양측 동의 후 자동으로 공개됩니다.";
  }
  return errors;
}
