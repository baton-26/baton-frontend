import {
  AUDIENCES,
  DUTIES,
  LESSONS,
  normalizeAudiences,
  SUBJECTS,
} from "../job-options";
import { readSubjectName } from "../subject-name";
import {
  DEFAULT_RANGE,
  readDayTimes,
  WEEKDAYS,
  weeklySummary,
  type DayTimes,
} from "../weekly-hours";
import {
  SERVICE_REGIONS,
  preferredRegionSummary,
  readPreferredRegions,
  resolveWorkRegion,
} from "../work-regions";

export const LEGACY_PROFILE_KEY = "baton:profile-conditions:v2";
export const FLEXIBILITY = [
  "과목·학년",
  "희망 지역",
  "근무 일정",
  "급여",
  "수업 외 업무",
] as const;
export const DURATIONS = ["장기", "단기", "협의 가능"];
export const PAY_UNITS = ["월급", "시급", "회당"];

/** 과목 한 개와 이 과목에서 가르칠 수 있는 대상이다. */
export type Teaching = { id: string; subject: string; grades: string[] };
/** 강사 본인만 관리하는 등록 정보다. 학원 회원 식별자와 연결하지 않는다. */
export type ExcludedAcademy = {
  id: string;
  name: string;
  municipality: string;
  phone: string;
};

/** 희망 근무지와 관계없이 서비스 지역의 시·군·구를 선택할 수 있다. */
export const academyMunicipalities = SERVICE_REGIONS.flatMap(
  ({ municipalities }) => municipalities.map(({ name }) => name),
);
/** 희망 조건 편집용 자료다. 익명 화면에는 이 객체를 전달하지 않는다. */
export type InstructorProfile = {
  teaching: Teaching[];
  otherSubjectName: string;
  scope: string;
  years: string;
  months: string;
  regions: string[];
  days: string[];
  dayTimes: DayTimes;
  scheduleNote: string;
  lesson: string;
  duration: string;
  endDate: string;
  payUnit: string;
  payMin: string;
  startDate: string;
  startFlexible: boolean;
  duties: string[];
  flexibility: Record<(typeof FLEXIBILITY)[number], string>;
  excluded: ExcludedAcademy[];
};
/** 입력란 식별자별로 서버가 돌려준 오류다. */
export type ProfileErrors = Record<string, string>;

export const SAMPLE_PROFILE: InstructorProfile = {
  teaching: [
    { id: "subject-0", subject: "수학", grades: ["중1", "중2", "중3"] },
  ],
  otherSubjectName: "",
  scope: "중등 내신, 개념·문제 풀이",
  years: "3",
  months: "6",
  regions: ["경상북도 구미시 인동동"],
  days: ["월", "수", "금"],
  dayTimes: readDayTimes(["월", "수", "금"], {
    수: { start: "14:00", end: "18:00" },
  }),
  scheduleNote: "월·수·금 15:30 이후 시작 협의 가능",
  lesson: "정규 강의",
  duration: "장기",
  endDate: "",
  payUnit: "월급",
  payMin: "240",
  startDate: "2027-01-04",
  startFlexible: true,
  duties: ["교재 연구", "학생 상담"],
  flexibility: {
    "과목·학년": "필수",
    "희망 지역": "필수",
    "근무 일정": "협의 가능",
    급여: "협의 가능",
    "수업 외 업무": "협의 가능",
  },
  excluded: [],
};

/** 이전 브라우저 입력에서 문자열 목록만 읽는다. */
function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}

/** 기존 단일 과목·공통 학년과 공통 시간을 새 편집 형식으로 읽는다. 저장은 명시적 제출 때 한다. */
export function readLegacyProfile(raw: string | null): InstructorProfile {
  const profile = structuredClone(SAMPLE_PROFILE);
  if (!raw) return profile;
  try {
    const old = JSON.parse(raw);
    if (!old || typeof old !== "object" || Array.isArray(old)) return profile;
    const subjects = Array.isArray(old.subjects)
      ? strings(old.subjects)
      : [old.subject ?? "수학"];
    const grades = normalizeAudiences(
      strings(old.grades ?? profile.teaching[0].grades),
    );
    profile.teaching = SUBJECTS.filter((subject) =>
      subjects.includes(subject),
    ).map((subject, i) => ({
      id: "subject-" + i,
      subject,
      grades: [...grades],
    }));
    if (subjects.includes("기타") && typeof old.otherSubjectName === "string")
      profile.otherSubjectName = readSubjectName(old.otherSubjectName).text;
    for (const key of [
      "scope",
      "years",
      "months",
      "scheduleNote",
      "payMin",
      "startDate",
    ] as const)
      if (typeof old[key] === "string") profile[key] = old[key];
    if (typeof old.startFlexible === "boolean")
      profile.startFlexible = old.startFlexible;
    if ([...LESSONS, "협의 가능"].includes(old.lesson))
      profile.lesson = old.lesson;
    if (PAY_UNITS.includes(old.payUnit)) profile.payUnit = old.payUnit;
    const duration =
      typeof old.duration === "string" ? old.duration.replace(" 근무", "") : "";
    if (DURATIONS.includes(duration)) profile.duration = duration;
    if (duration === "단기" && typeof old.endDate === "string")
      profile.endDate = old.endDate;
    if (old.regions !== undefined) {
      const { paths, legacy } = readPreferredRegions(old.regions);
      profile.regions = [...paths, ...legacy];
    }
    if (Array.isArray(old.duties))
      profile.duties = DUTIES.filter((v) => old.duties.includes(v));
    for (const key of FLEXIBILITY)
      if (
        old.flexibility?.[key] === "필수" ||
        old.flexibility?.[key] === "협의 가능"
      )
        profile.flexibility[key] = old.flexibility[key];
    if (Array.isArray(old.days))
      profile.days = WEEKDAYS.filter((day) => old.days.includes(day));
    profile.dayTimes = readDayTimes(
      profile.days,
      old.separateTimes === false ? undefined : old.dayTimes,
      {
        start:
          typeof old.startTime === "string"
            ? old.startTime
            : DEFAULT_RANGE.start,
        end: typeof old.endTime === "string" ? old.endTime : DEFAULT_RANGE.end,
      },
    );
    return profile;
  } catch {
    return structuredClone(SAMPLE_PROFILE);
  }
}

/** 공개 가능한 행정구역만 요약한다. 한 분동만 선택한 기존 희망 범위도 보존한다. */
export function instructorRegionSummary(regions: string[]) {
  const { paths, legacy } = readPreferredRegions(regions);
  return (
    [
      ...(paths.length ? [preferredRegionSummary(paths)] : []),
      ...legacy.map((path) => resolveWorkRegion(path).former).filter(Boolean),
    ].join(" / ") || "선택 전"
  );
}

/** 검사를 통과한 기타 이름과 정해진 과목·대상만 미리보기 행에 담는다. */
export function teachingRows(
  profile: InstructorProfile,
  approvedOther: string,
): [string, string][] {
  return profile.teaching
    .filter((row) => SUBJECTS.includes(row.subject))
    .map((row) => [
      row.subject === "기타"
        ? (profile.otherSubjectName.trim() === approvedOther &&
            approvedOther) ||
          "기타 과목"
        : row.subject,
      AUDIENCES.filter((name) => row.grades.includes(name)).join(" · "),
    ]);
}

/** 홈과 미리보기에 사용하는 단위별 희망 급여를 표시한다. */
export function preferredPay(profile: InstructorProfile) {
  const unit = profile.payUnit === "월급" ? "월" : profile.payUnit;
  return unit + " 최소 " + (profile.payMin || "—") + "만 원";
}

/** 강사 홈에 필요한 요약만 반환한다. 제외 목록과 자유 입력 원문은 포함하지 않는다. */
export function homeSummary(profile: InstructorProfile, approvedOther: string) {
  return {
    teaching: teachingRows(profile, approvedOther)
      .map(([name, grades]) => name + " · " + grades)
      .join(" / "),
    regions: instructorRegionSummary(profile.regions),
    time: weeklySummary(profile.days, profile.dayTimes, " / "),
    pay: preferredPay(profile),
    duration:
      profile.duration +
      (profile.duration === "단기" && profile.endDate
        ? " · " + profile.endDate + "까지"
        : ""),
  };
}
