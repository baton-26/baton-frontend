import { SUBJECTS, normalizeAudiences } from "./job-options";
import { deadlineLabel, displayDate } from "./recruitment-time";
import { readSubjectName } from "./subject-name";
import { resolveWorkRegion } from "./work-regions";
import {
  DEFAULT_RANGE,
  readDayTimes,
  weeklySummary,
  WEEKDAYS,
} from "./weekly-hours";

export const DRAFT_KEY = "baton:job-draft:v2";
export const PUBLISHED_KEY = "baton:job-preview:v2";
export const OTHER_SUBJECT = "기타";
export const DEFAULT_JOB = {
  title: "중등 수학 정규 강사",
  subjects: ["수학"],
  otherSubjectName: "",
  grades: ["중1", "중2", "중3"],
  lesson: "정규 강의",
  region: "경상북도 구미시 인동동",
  duration: "장기 근무",
  startDate: "2027-01-04",
  endDate: "",
  startFlexible: false,
  deadline: "2026-12-20",
  deadlineTime: "18:00",
  board: false,
  people: "1",
  days: ["월", "수", "금"],
  dayTimes: readDayTimes(["월", "수", "금"], {
    수: { start: "14:00", end: "18:00" },
  }),
  payUnit: "월급",
  payMin: "220",
  payMax: "250",
  experience: "1년 이상",
  duties: ["교재 연구", "학생 상담"],
  description: "중등 수학 내신 수업 가능, 수업 준비 및 학생 피드백",
  note: "급여는 경력에 따라 협의 가능합니다.",
  flexibility: {
    "과목·학년": "필수",
    "근무 일정": "필수",
    "근무 기간": "필수",
    급여: "협의 가능",
    "필요 경력": "필수",
    "수업 외 업무": "협의 가능",
  } as Record<string, string>,
};
const MATH_JOB = {
  ...DEFAULT_JOB,
  board: true,
  flexibility: { ...DEFAULT_JOB.flexibility, 급여: "필수" },
};
const ENGLISH_JOB = {
  ...DEFAULT_JOB,
  title: "초등 영어 파트 강사",
  subjects: ["영어"],
  grades: ["초등 고학년(4~6)"],
  board: true,
  lesson: "파트 강의",
  days: ["화", "목"],
  dayTimes: {
    화: { start: "15:00", end: "18:00" },
    목: { start: "16:00", end: "19:00" },
  },
  payUnit: "시급",
  payMin: "2.5",
  payMax: "3",
  region: "경상북도 칠곡군 석적읍",
  experience: "경력 무관",
  startFlexible: true,
  deadline: "2026-12-18",
  description: "초등 영어 수업, 수업 준비 및 학생 피드백",
};
/** 원장 화면과 익명 목록이 같은 예시 공고의 조건과 게시일을 공유한다. */
export const OWNER_EXAMPLES: Record<
  string,
  { job: JobConditions; publishedAt: string }
> = {
  "job-101": { job: MATH_JOB, publishedAt: "2026-12-03T15:00:00.000Z" },
  "job-102": { job: ENGLISH_JOB, publishedAt: "2026-12-02T15:00:00.000Z" },
};

/** 구인 작성과 검토 화면에서 공유하는 조건 값이다. */
export type JobConditions = typeof DEFAULT_JOB;

export const SAMPLE_DRAFT: JobConditions = {
  ...DEFAULT_JOB,
  deadlineTime: "",
  region: "",
  title: "중등 수학·과학 정규 강사",
  subjects: ["수학", "과학"],
  description: "중등 수학·과학 내신 수업, 수업 준비 및 학생 피드백",
};

/** 예전 단일 과목과 지역 표기를 복원하고, 다시 선택해야 할 지역명도 보존한다. */
export function readStoredJob(raw: string): JobConditions {
  const saved = JSON.parse(raw);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    throw new Error("구인 조건을 읽을 수 없습니다.");
  }

  const {
    subject,
    subjects,
    otherSubjectName,
    region,
    startTime,
    endTime,
    dayTimes,
    ...conditions
  } = saved;
  const days = WEEKDAYS.filter((day) =>
    (conditions.days ?? DEFAULT_JOB.days).includes(day),
  );
  const selected = Array.isArray(subjects) ? subjects : [subject];
  const savedRegion = typeof region === "string" ? region.trim() : "";
  return {
    ...DEFAULT_JOB,
    ...conditions,
    grades: normalizeAudiences(
      Array.isArray(saved.grades)
        ? saved.grades.filter((g: unknown) => typeof g === "string")
        : DEFAULT_JOB.grades,
    ),
    duration:
      saved.duration === "단기"
        ? "단기 근무"
        : saved.duration === "장기"
          ? "장기 근무"
          : (saved.duration ?? DEFAULT_JOB.duration),
    deadlineTime:
      typeof saved.deadlineTime === "string" ? saved.deadlineTime : "23:59",
    board: saved.board === true,
    days,
    dayTimes: readDayTimes(days, dayTimes, {
      start: startTime ?? DEFAULT_RANGE.start,
      end: endTime ?? DEFAULT_RANGE.end,
    }),
    region: resolveWorkRegion(savedRegion).full || savedRegion,
    subjects: SUBJECTS.filter((option) => selected.includes(option)),
    otherSubjectName:
      selected.includes(OTHER_SUBJECT) && typeof otherSubjectName === "string"
        ? readSubjectName(otherSubjectName).text
        : "",
  };
}

/** 미리보기·검토·상세에서 기타를 직접 입력한 과목명으로 바꿔 같은 순서로 표시한다. */
export function jobTeachingRows(job: JobConditions): [string, string][] {
  const names = job.subjects.map((subject) =>
    subject === OTHER_SUBJECT
      ? job.otherSubjectName.trim() || subject
      : subject,
  );
  return [
    ["과목", names.join(" · ") || "선택 전"],
    ["수강 대상", job.grades.join(" · ") || "선택 전"],
  ];
}

/** Convert the selected pay basis into a consistent readable amount. */
export function jobPay(job: JobConditions) {
  const basis =
    job.payUnit === "월급" ? "월" : job.payUnit === "시급" ? "시급" : "회당";
  return `${basis} ${job.payMin || "—"}–${job.payMax || "—"}만 원 · 세전`;
}

/** Reuse the same values in the preview, review step, and saved job detail. */
export function jobRows(job: JobConditions): [string, string][] {
  return [
    ["게시판 공개", job.board ? "공개" : "비공개"],
    ["근무 지역", resolveWorkRegion(job.region).full || "선택 전"],
    ...jobTeachingRows(job),
    ["형태·기간", `${job.lesson} · ${job.duration.replace(" 근무", "")}`],
    ["일정", weeklySummary(job.days, job.dayTimes)],
    ["급여", jobPay(job)],
    [
      "근무 시작 예정일",
      job.startFlexible ? "협의 가능" : displayDate(job.startDate),
    ],
    ...(job.duration === "단기 근무"
      ? [["종료일", displayDate(job.endDate)] as [string, string]]
      : []),
    ["모집 인원", `${job.people || "—"}명`],
    ["모집 마감", deadlineLabel(job.deadline, job.deadlineTime)],
  ];
}

/** 화면에 표시할 값으로 비교해 학년, 요일별 시간, 단기 종료일의 추가·삭제도 표시한다. */
export function jobChanges(before: JobConditions, after: JobConditions) {
  /** 익명 미리보기와 구분되는 원장 본인의 검토 항목이다. */
  function fields(job: JobConditions) {
    return new Map<string, string>([
      ["구인 제목", job.title],
      ...jobRows(job),
      ["필요 경력", job.experience],
      ["수업 외 업무", job.duties.join(" · ")],
      ["담당 수업·필수 조건", job.description],
      ["추가 안내", job.note],
      [
        "협의 가능한 조건",
        Object.entries(job.flexibility)
          .filter(([, value]) => value === "협의 가능")
          .map(([label]) => label)
          .join(" · "),
      ],
    ]);
  }
  const original = fields(before);
  const current = fields(after);
  return [...new Set([...original.keys(), ...current.keys()])].flatMap(
    (label) => {
      const from = original.get(label) || "없음";
      const to = current.get(label) || "없음";
      return from === to ? [] : [{ label, from, to }];
    },
  );
}
