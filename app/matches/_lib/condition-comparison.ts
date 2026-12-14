import "server-only";
import type { RecruitmentCatalog } from "@/app/jobs/_lib/recruitment-store";
import {
  SAMPLE_PROFILE,
  type InstructorProfile,
  teachingRows,
} from "@/components/instructor/profile";
import {
  OWNER_EXAMPLES,
  jobTeachingRows,
  type JobConditions,
} from "@/components/job-conditions";
import { resolveWorkRegion } from "@/components/work-regions";
import { weeklySummary } from "@/components/weekly-hours";
import type { ConditionDelta } from "@/components/member/condition-revision";
import type {
  Comparison,
  Recommendation,
} from "@/components/member/recommendations";
import type { RoundConditions } from "./condition-round";
import type { MatchFixture } from "./fixtures";

/** 화면에서 선택할 수 있는 필수·협의 여부다. */
type Rule = Comparison["jobRule"];
/** 승인된 조건 값과 협의 여부만 수집한다. 제외 학원, 제목, 학원 식별자는 포함하지 않는다. */
type Fields = Record<string, { value: string; rule: Rule }>;
/** 두 당사자의 구조화된 입력이다. 이 객체 자체는 브라우저로 보내지 않는다. */
export type Pair = { job: JobConditions; teacher: InstructorProfile };

/** 서버 예시마다 실제로 추천될 당시의 공고·강사 조건을 복원한다. */
export function conditionPair(
  match: MatchFixture,
  catalog: RecruitmentCatalog,
): Pair {
  const english = match.jobId === "job-103";
  const job = structuredClone(OWNER_EXAMPLES["job-101"].job);
  const teacher = structuredClone(SAMPLE_PROFILE);
  if (match.jobId === "job-104") job.region = "경상북도 " + match.area;
  if (english) {
    Object.assign(job, {
      subjects: ["영어"],
      grades: ["중1", "중2"],
      lesson: "파트 강의",
      region: "경상북도 칠곡군 석적읍",
      days: ["화", "목"],
      dayTimes: {
        화: { start: "15:00", end: "19:00" },
        목: { start: "15:00", end: "19:00" },
      },
      payMin: "180",
      payMax: "210",
      description: match.lessonNote,
    });
    Object.assign(teacher, {
      teaching: [{ id: "subject-0", subject: "영어", grades: job.grades }],
      regions: [job.region],
      lesson: job.lesson,
      days: job.days,
      dayTimes: job.dayTimes,
      scope: match.teacherNote,
    });
  }
  teacher.payMin = String(match.minimum);
  teacher.duties = [...match.teacherDuties];
  if (match.instructor === "instructor-time")
    teacher.dayTimes.금 = { start: "17:00", end: "20:00" };
  return {
    job: catalog.records[match.jobId]?.job ?? job,
    teacher: catalog.profiles?.[match.instructor]?.profile ?? teacher,
  };
}

/** 고정된 순서로 목록을 비교해 단순한 선택 순서 변경은 재응답을 만들지 않는다. */
function list(values: string[]) {
  return (
    [...new Set(values)].sort((a, b) => a.localeCompare(b, "ko")).join(" · ") ||
    "선택 없음"
  );
}
/** 근무 기간과 시작·종료 가능일을 함께 비교한다. */
function period(input: JobConditions | InstructorProfile) {
  return [
    input.duration.replace(" 근무", ""),
    input.startFlexible ? "시작일 협의" : input.startDate,
    input.endDate,
  ]
    .filter(Boolean)
    .join(" · ");
}
/** 금액 단위와 범위를 양쪽에서 같은 표기로 읽는다. */
function money(input: JobConditions | InstructorProfile) {
  const unit = input.payUnit === "월급" ? "월" : input.payUnit;
  const amount =
    "payMax" in input
      ? input.payMin + "–" + input.payMax
      : "최소 " + input.payMin;
  return unit + " " + amount + "만 원";
}
/** 표시 값에 적용될 협의 설정을 명시적으로 정규화한다. */
function field(value: string, rule?: string): Fields[string] {
  return { value, rule: rule === "협의 가능" ? "협의 가능" : "필수" };
}
/** 제목, 안내 문구, 비공개 정보는 재응답의 대상에서 제외한다. */
export function jobFields(job: JobConditions): Fields {
  const [subjects, grades] = jobTeachingRows(job);
  const rules = job.flexibility;
  return {
    과목: field(subjects[1], rules["과목·학년"]),
    "담당 대상": field(grades[1], rules["과목·학년"]),
    지역: field(resolveWorkRegion(job.region).full),
    "수업 형태": field(job.lesson),
    "요일·시간": field(
      weeklySummary(job.days, job.dayTimes, " · "),
      rules["근무 일정"],
    ),
    기간: field(period(job), rules["근무 기간"]),
    급여: field(money(job), rules.급여),
    경력: field(job.experience, rules["필요 경력"]),
    "수업 외 업무": field(list(job.duties), rules["수업 외 업무"]),
  };
}
/** 과목별 담당 대상의 연관성을 유지하고 사적인 제외 목록을 공개하지 않는다. */
export function teacherFields(teacher: InstructorProfile): Fields {
  const teaching = teachingRows(teacher, teacher.otherSubjectName);
  const rules = teacher.flexibility;
  return {
    과목: field(list(teaching.map(([name]) => name)), rules["과목·학년"]),
    "담당 대상": field(
      list(teaching.map(([name, grades]) => name + " · " + grades)),
      rules["과목·학년"],
    ),
    지역: field(list(teacher.regions), rules["희망 지역"]),
    "수업 형태": field(teacher.lesson),
    "요일·시간": field(
      weeklySummary(teacher.days, teacher.dayTimes, " · "),
      rules["근무 일정"],
    ),
    기간: field(period(teacher)),
    급여: field(money(teacher), rules.급여),
    경력: field(teacher.years + "년 " + teacher.months + "개월"),
    "수업 외 업무": field(list(teacher.duties), rules["수업 외 업무"]),
  };
}
/** 실제로 달라진 항목만 반환한다. 협의 여부 변경도 이전 값과 함께 설명한다. */
export function changedFields(before: Fields, after: Fields): ConditionDelta[] {
  return Object.entries(after).flatMap(([label, next]) => {
    const previous = before[label];
    if (previous.rule === next.rule && previous.value === next.value) return [];
    const showRule = previous.rule !== next.rule;
    return [
      {
        label,
        before: previous.value + (showRule ? " · " + previous.rule : ""),
        after: next.value + (showRule ? " · " + next.rule : ""),
      },
    ];
  });
}
/** 예시 서버에서 두 조건의 차이, 급여 근접 여부, 추천 유지 가능성을 평가한다. */
export function comparePair({ job, teacher }: Pair) {
  const a = jobFields(job),
    b = teacherFields(teacher);
  const subjects = jobTeachingRows(job)[0][1].split(" · ");
  const shared = teacher.teaching.filter((row) =>
    subjects.includes(
      row.subject === "기타" ? teacher.otherSubjectName : row.subject,
    ),
  );
  const low = Math.round(Number(teacher.payMin) * 10000),
    high = Math.round(Number(job.payMax) * 10000);
  const payInside = job.payUnit === teacher.payUnit && low <= high;
  const near =
    job.payUnit === teacher.payUnit &&
    !payInside &&
    low * 100 <= high * 110 &&
    (a.급여.rule === "협의 가능" || b.급여.rule === "협의 가능");
  const hoursFit = job.days.every((day) => {
    const time = teacher.dayTimes[day];
    return (
      teacher.days.includes(day) &&
      time &&
      time.start <= job.dayTimes[day].start &&
      time.end >= job.dayTimes[day].end
    );
  });
  const duration = job.duration.replace(" 근무", "");
  const compatible: Record<string, boolean> = {
    과목: !!shared.length,
    "담당 대상": shared.some((row) =>
      job.grades.every((grade) => row.grades.includes(grade)),
    ),
    지역: teacher.regions.includes(a.지역.value),
    "수업 형태":
      job.lesson === teacher.lesson || teacher.lesson === "협의 가능",
    "요일·시간": hoursFit,
    기간:
      (duration === teacher.duration ||
        duration === "협의 가능" ||
        teacher.duration === "협의 가능") &&
      (job.startFlexible ||
        teacher.startFlexible ||
        teacher.startDate <= job.startDate) &&
      (!job.endDate || !teacher.endDate || job.endDate <= teacher.endDate),
    급여: payInside,
    경력:
      Number(teacher.years) * 12 + Number(teacher.months) >=
      Number(job.experience.match(/\d+/)?.[0] ?? 0) * 12,
    "수업 외 업무": job.duties.every(
      (duty) => duty === "수업 외 업무 없음" || teacher.duties.includes(duty),
    ),
  };
  const comparison: Comparison[] = Object.keys(a).map((label) => ({
    label,
    job: a[label].value,
    teacher: b[label].value,
    jobRule: a[label].rule,
    teacherRule: b[label].rule,
    different: !compatible[label],
  }));
  const ended = comparison.some(
    (row) =>
      row.different &&
      (row.label === "급여"
        ? !near
        : row.jobRule === "필수" && row.teacherRule === "필수"),
  );
  const fit: Recommendation["fit"] = near
    ? "확인 필요 · 급여 근접"
    : comparison.some((row) => row.different)
      ? "확인 필요"
      : "조건 일치";
  /** 응답한 시점의 근무 기간과 종료일을 함께 보관한다. */
  const term = (input: JobConditions | InstructorProfile) =>
    input.duration.replace(" 근무", "") +
    (input.endDate ? " · " + input.endDate : "");
  const conditions: RoundConditions = {
    subject: a.과목.value + " " + job.lesson,
    area: a.지역.value.replace(/^경상북도 /, ""),
    fit,
    comparison: comparison.filter(
      (row) =>
        row.different ||
        ["요일·시간", "급여", "수업 외 업무"].includes(row.label),
    ),
    owner: [
      ["담당 대상", b["담당 대상"].value],
      ["희망 근무 지역", b.지역.value],
      ["경력", b.경력.value + " · 본인 입력"],
      ["가능 일정", b["요일·시간"].value],
      ["시작 가능일", teacher.startFlexible ? "협의 가능" : teacher.startDate],
      ["희망 기간", term(teacher)],
      ["희망 급여 (최소 금액)", b.급여.value],
      ["가능한 수업 외 업무", b["수업 외 업무"].value],
    ],
    instructor: [
      ["수강 대상", a["담당 대상"].value],
      ["근무 지역", a.지역.value],
      ["경력", a.경력.value],
      ["근무 일정", a["요일·시간"].value],
      ["근무 시작 예정일", job.startFlexible ? "협의 가능" : job.startDate],
      ["근무 기간", term(job)],
    ],
  };
  return { conditions, ended };
}
