import { memberRequest, type WebMember } from "./session";
import {
  array,
  choice,
  integer,
  nullable,
  readPage,
  record,
  str,
  uuid,
} from "./member-data";
import { invalidResponse } from "./problem";

export const subjects = {
  KOREAN: "국어",
  ENGLISH: "영어",
  MATH: "수학",
  SCIENCE: "과학",
  SOCIAL: "사회",
  ESSAY: "논술",
  MUSIC: "음악",
  ART: "미술",
  SPORTS: "체육",
  OTHER: "기타",
};
export const grades = {
  ELEM_LOW: "초등 저학년",
  ELEM_HIGH: "초등 고학년",
  M1: "중1",
  M2: "중2",
  M3: "중3",
  H1: "고1",
  H2: "고2",
  H3: "고3",
  ADULT: "성인",
};
export const workTypes = {
  REGULAR: "정규 강의",
  PART_TIME: "파트 강의",
  SPECIAL: "특강",
  SUBSTITUTE: "대체 강의",
  NEGOTIABLE: "협의 가능",
};
export const duties = {
  MATERIALS: "교재 연구",
  STUDENT_COUNSEL: "학생 상담",
  PARENT_COUNSEL: "학부모 상담",
  STUDY_MANAGEMENT: "학습 관리",
  NONE: "수업 외 업무 없음",
};
export const terms = { LONG: "장기", SHORT: "단기", NEGOTIABLE: "협의 가능" };
export const conditions = {
  teaching: "과목·담당 대상",
  region: "희망 지역",
  schedule: "근무 일정",
  pay: "급여",
  duties: "수업 외 업무",
};
export const payLabels = {
  minHourlyPay: "최소 시급",
  minMonthlyPay: "최소 월급",
  minLessonPay: "최소 회당 급여",
};
const root = "/instructors/me";
const excluded = root + "/excluded-academies";

/** 서버는 요일과 자정부터의 분으로 시간표를 주고받는다. */
export type Slot = { weekday: number; startMin: number; endMin: number };
/** 조건 목록은 서버의 코드와 단위로 보관해 소개만 바꿔도 다른 조건을 보존한다. */
export type Preferences = {
  teaching: { subjectCode: string; gradeCode: string }[];
  otherSubjectName: string | null;
  careerMonths: number | null;
  regions: string[];
  slots: Slot[];
  workTypes: string[];
  termType: string | null;
  availableFrom: string | null;
  startNegotiable: boolean;
  availableUntil: string | null;
  extraDuties: string[];
  adjustments: Record<string, string>;
} & Record<keyof typeof payLabels, number | null>;
/** 구직 상태와 버전은 편집 폼에서 수정하지 않는다. */
export type ProfileInput = {
  preferences: Preferences;
  intro: string | null;
  scheduleNote: string | null;
};
/** 조회 결과와 변경 충돌을 감지할 서버 발급 버전이다. */
export type Profile = ProfileInput & {
  conditionVersion: number;
  updatedAt: string | null;
  searchStatus: "PAUSED" | "SEARCHING";
};

/** 알 수 없는 조건 코드를 조용히 버리고 덮어쓰지 않는다. */
function option(value: unknown, labels: Record<string, string>) {
  return choice(value, Object.keys(labels));
}
/** 법정동코드는 시·군·구나 읍·면·동의 10자리 문자열이다. */
function region(value: unknown) {
  const code = str(value);
  if (!/^\d{10}$/.test(code)) throw invalidResponse(200);
  return code;
}
/** 금액의 표시 단위와 저장 단위는 모두 원이다. */
function pay(value: unknown) {
  return value === null ? null : integer(value, 1);
}
/** 조건을 읽을 때 배열과 협의 항목을 각각 검증한다. */
function readPreferences(value: unknown): Preferences {
  const p = record(value);
  if (typeof p.startNegotiable !== "boolean") throw invalidResponse(200);
  const adjustments: Record<string, string> = {};
  for (const [key, setting] of Object.entries(record(p.adjustments))) {
    adjustments[option(key, conditions)] = choice(setting, [
      "REQUIRED",
      "NEGOTIABLE",
    ]);
  }
  return {
    teaching: array(p.teaching, (value) => {
      const item = record(value);
      return {
        subjectCode: option(item.subjectCode, subjects),
        gradeCode: option(item.gradeCode, grades),
      };
    }),
    careerMonths:
      p.careerMonths === null ? null : integer(p.careerMonths, 0, 491),
    otherSubjectName: nullable(p.otherSubjectName),
    regions: array(p.regions, region),
    slots: array(p.slots, (value) => {
      const slot = record(value);
      const startMin = integer(slot.startMin, 0, 1439);
      return {
        weekday: integer(slot.weekday, 1, 7),
        startMin,
        endMin: integer(slot.endMin, startMin + 1, 1440),
      };
    }),
    workTypes: array(p.workTypes, (item) => option(item, workTypes)),
    termType: p.termType === null ? null : option(p.termType, terms),
    availableFrom: nullable(p.availableFrom),
    startNegotiable: p.startNegotiable,
    availableUntil: nullable(p.availableUntil),
    minHourlyPay: pay(p.minHourlyPay),
    minMonthlyPay: pay(p.minMonthlyPay),
    minLessonPay: pay(p.minLessonPay),
    extraDuties: array(p.extraDuties, (item) => option(item, duties)),
    adjustments,
  };
}
/** 시각 문자열을 Date로 변환하면 서버의 마이크로초가 사라져 다음 저장이 충돌한다. */
export function readProfile(value: unknown): Profile {
  const profile = record(value);
  return {
    preferences: readPreferences(profile.preferences),
    intro: nullable(profile.intro),
    scheduleNote: nullable(profile.scheduleNote),
    conditionVersion: integer(profile.conditionVersion),
    updatedAt: nullable(profile.updatedAt),
    searchStatus: choice(profile.searchStatus, [
      "PAUSED",
      "SEARCHING",
    ] as const),
  };
}
/** 최초 제외가 만든 빈 프로필의 버전만 받아들인다. 다른 탭에서 저장한 조건은 덮어쓰지 않는다. */
export function canAdoptVersion(initial: Profile, fresh: Profile) {
  return (
    initial.updatedAt === null &&
    fresh.updatedAt !== null &&
    initial.searchStatus === fresh.searchStatus &&
    initial.intro === fresh.intro &&
    initial.scheduleNote === fresh.scheduleNote &&
    JSON.stringify(initial.preferences) === JSON.stringify(fresh.preferences)
  );
}

/** 인증된 강사 본인 프로필만 가져온다. */
export async function getProfile(user: WebMember, signal: AbortSignal) {
  return readProfile(
    await memberRequest(user, root + "/profile", {
      signal,
      expectedStatus: 200,
    }),
  );
}
/** 소개와 조건을 함께 저장하고 구직 상태는 별도 동작으로 유지한다. */
export async function saveProfile(
  user: WebMember,
  previous: Profile,
  input: ProfileInput,
  signal: AbortSignal,
  confirmation?: string,
) {
  const { conditionVersion, updatedAt } = previous;
  const { preferences, intro, scheduleNote } = input;
  return readProfile(
    await memberRequest(user, root + "/profile", {
      method: "PUT",
      body: {
        conditionVersion,
        updatedAt,
        preferences,
        intro,
        scheduleNote,
        confirmation,
      },
      signal,
      expectedStatus: 200,
    }),
  );
}
/** 사용자가 확인한 저장본을 기준으로만 구직 상태를 변경한다. */
export async function changeSearch(
  user: WebMember,
  previous: Profile,
  searchStatus: Profile["searchStatus"],
  signal: AbortSignal,
) {
  const { conditionVersion, updatedAt } = previous;
  if (!updatedAt) throw new TypeError("프로필을 먼저 저장해 주세요.");
  return readProfile(
    await memberRequest(user, root + "/search-status", {
      method: "PUT",
      body: { conditionVersion, updatedAt, searchStatus },
      signal,
      expectedStatus: 200,
    }),
  );
}

/** 제외 기준에 등록 일자나 상대방 가입 정보는 필요하지 않다. */
function exclusion(value: unknown) {
  const item = record(value);
  return {
    id: uuid(item.id),
    academyName: str(item.academyName),
    regionId: region(item.regionId),
    phone: nullable(item.phone),
  };
}
/** 강사가 직접 추가한 제외 기준 한 건이다. */
export type Exclusion = ReturnType<typeof exclusion>;
/** 본인이 입력한 제외 목록을 읽는다. */
export function getExcluded(
  user: WebMember,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(user, excluded, exclusion, signal, cursor);
}
/** 학원 회원을 검색하지 않고 본인이 입력한 시·군·구와 제외 기준만 등록한다. */
export async function addExclusion(
  user: WebMember,
  input: Omit<Exclusion, "id">,
  signal: AbortSignal,
) {
  const body = {
    academyName: input.academyName.trim(),
    regionId: input.regionId,
    phone: input.phone?.trim() || null,
  };
  return exclusion(
    await memberRequest(user, excluded, {
      method: "POST",
      signal,
      body,
      expectedStatus: 201,
    }),
  );
}
/** 제외 항목의 고유 번호로만 해제한다. */
export function removeExclusion(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  return memberRequest(user, excluded + "/" + uuid(id), {
    method: "DELETE",
    expectedStatus: 204,
    signal,
  });
}
