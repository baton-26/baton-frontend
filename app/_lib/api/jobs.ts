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
import { memberRequest, type WebMember } from "./session";
import { invalidResponse } from "./problem";
import {
  duties,
  grades,
  subjects,
  terms,
  workTypes,
} from "./instructor-profile";
import { asTime, weekdays } from "./profile-input";
const root = "/job-requests";
export const jobStates = {
  DRAFT: "초안",
  OPEN: "모집 중",
  PAUSED: "모집 중지",
  CLOSED: "모집 종료",
};
export const payUnits = { HOURLY: "시급", MONTHLY: "월급", PER_LESSON: "회당" };
export const flexibility = {
  teaching: "과목·학년",
  schedule: "일정",
  term: "기간",
  pay: "급여",
  career: "경력",
  duties: "수업 외 업무",
};
export const adjustmentLabels = { REQUIRED: "필수", NEGOTIABLE: "협의 가능" };
export const jobWork = {
  REGULAR: workTypes.REGULAR,
  PART_TIME: workTypes.PART_TIME,
  SPECIAL: workTypes.SPECIAL,
  SUBSTITUTE: workTypes.SUBSTITUTE,
};
export const jobFields = {
  title: "구인 제목",
  headcount: "모집 인원",
  closesAt: "모집 마감",
  dutyNote: "담당 수업·필수 조건",
  extraNote: "추가 안내",
  subjects: "과목",
  grades: "수강 대상",
  workType: "수업 형태",
  workRegionId: "근무 지역",
  slots: "요일별 근무 시간",
  termType: "근무 기간",
  startOn: "시작일",
  endOn: "종료일",
  payUnit: "급여 단위",
  payMin: "급여 하한",
  payMax: "급여 상한",
  minCareerMonths: "최소 경력",
  otherSubjectName: "기타 과목명",
  extraDuties: "수업 외 업무",
};
/** 비어 있는 초안의 숫자와 0을 구별한다. */
function optionalInt(value: unknown) {
  return value === null ? null : integer(value);
}
/** 생략된 불리언을 false로 해석해 편집하지 않는다. */
export function flag(value: unknown) {
  if (typeof value !== "boolean") throw invalidResponse(200);
  return value;
}
/** 협의 설정의 허용 키와 값만 사용한다. */
export function adjustments(value: unknown, keys: Record<string, string>) {
  const data = record(value);
  const result: Record<string, string> = {};
  for (const key of Object.keys(keys))
    if (Object.hasOwn(data, key))
      result[key] = choice(data[key], Object.keys(adjustmentLabels));
  return result;
}
/** 요일과 자정 종료를 포함한 시간 구간을 검사한다. */
export function slot(value: unknown) {
  const r = record(value);
  const startMin = integer(r.startMin, 0, 1439);
  return {
    weekday: integer(r.weekday, 1, 7),
    startMin,
    endMin: integer(r.endMin, startMin + 1, 1440),
  };
}
/** 서버 응답 중 편집 가능한 값만 다시 전송한다. */
export function readDetails(value: unknown) {
  const d = record(value),
    c = record(d.conditions);
  return {
    title: nullable(d.title),
    headcount: optionalInt(d.headcount),
    closesAt: nullable(d.closesAt),
    boardVisible: flag(d.boardVisible),
    dutyNote: nullable(d.dutyNote),
    extraNote: nullable(d.extraNote),
    conditions: {
      subjects: array(c.subjects, (v) => choice(v, Object.keys(subjects))),
      grades: array(c.grades, (v) => choice(v, Object.keys(grades))),
      otherSubjectName: nullable(c.otherSubjectName),
      workType:
        c.workType === null ? null : choice(c.workType, Object.keys(jobWork)),
      workRegionId: nullable(c.workRegionId),
      slots: array(c.slots, slot),
      termType:
        c.termType === null ? null : choice(c.termType, Object.keys(terms)),
      startOn: nullable(c.startOn),
      endOn: nullable(c.endOn),
      startNegotiable: flag(c.startNegotiable),
      payUnit:
        c.payUnit === null ? null : choice(c.payUnit, Object.keys(payUnits)),
      payMin: optionalInt(c.payMin),
      payMax: optionalInt(c.payMax),
      minCareerMonths: optionalInt(c.minCareerMonths),
      extraDuties: array(c.extraDuties, (v) => choice(v, Object.keys(duties))),
      adjustments: adjustments(c.adjustments, flexibility),
    },
  };
}
/** 학원 기본 주소의 지역 코드만 새 양식에 복사한다. */
export function freshJob(workRegionId: string | null): JobDetails {
  return {
    title: null,
    headcount: null,
    closesAt: null,
    boardVisible: false,
    dutyNote: null,
    extraNote: null,
    conditions: {
      subjects: [],
      grades: [],
      otherSubjectName: null,
      workType: null,
      workRegionId,
      slots: [],
      termType: null,
      startOn: null,
      endOn: null,
      startNegotiable: false,
      payUnit: null,
      payMin: null,
      payMax: null,
      minCareerMonths: null,
      extraDuties: [],
      adjustments: {},
    },
  };
}
/** 원장 전용 전체 입력 양식이다. */
export type JobDetails = ReturnType<typeof readDetails>;
/** 경로에는 UUID를 사용하고 표시 번호는 서버에서 읽는다. */
function identity(data: Record<string, unknown>) {
  return {
    id: uuid(data.id),
    academyId: uuid(data.academyId),
    publicNo: integer(data.publicNo, 1),
    status: choice(data.status, ["DRAFT", "OPEN", "PAUSED", "CLOSED"] as const),
    rowVersion: integer(data.rowVersion),
  };
}
/** 상세 조회와 제출 결과는 요청 대상과 같은 공고여야 한다. */
export function readJob(value: unknown, id?: string) {
  const data = record(value),
    key = identity(data);
  if (id && key.id !== id) throw invalidResponse(200);
  return {
    ...key,
    details: readDetails(data.details),
    missingFields: array(data.missingFields, str),
    conditionVersion: integer(data.conditionVersion),
  };
}
/** 버전을 포함한 원장 공고다. */
export type Job = ReturnType<typeof readJob>;
/** 검토를 요청한 초안의 누락 경로만 입력란과 협의 항목의 키로 바꾼다. */
export function draftReviewErrors(job: Job | null, review: boolean): Record<string, string> {
  if (!review || job?.status !== "DRAFT") return {};
  return Object.fromEntries(
    job.missingFields.map((path) => [
      path.split(".").at(-1)!,
      "모집 전에 입력해 주세요.",
    ]),
  );
}
/** 목록은 현재 상태의 서버 커서를 그대로 이어간다. */
export function listJobs(
  user: WebMember,
  signal: AbortSignal,
  status = "",
  cursor?: string,
) {
  return readPage(
    user,
    root + (status ? "?status=" + choice(status, Object.keys(jobStates)) : ""),
    (v) => {
      const r = record(v);
      return {
        ...identity(r),
        title: nullable(r.title),
        closesAt: nullable(r.closesAt),
        boardVisible: flag(r.boardVisible),
      };
    },
    signal,
    cursor,
  );
}
/** 현재 계정 소유의 상세만 요청한다. */
export async function getJob(user: WebMember, id: string, signal: AbortSignal) {
  return readJob(
    await memberRequest(user, root + "/" + uuid(id), {
      signal,
      expectedStatus: 200,
    }),
    id,
  );
}
/** 생성 시에는 상세 이동에 쓸 ID만, 이어쓰기 시에는 다음 수정에 쓸 최신 초안을 반환한다. */
export async function saveDraft(
  user: WebMember,
  academyId: string,
  details: JobDetails,
  previous: Job | null,
  signal: AbortSignal,
) {
  if (
    previous &&
    (previous.status !== "DRAFT" || previous.academyId !== academyId)
  )
    throw invalidResponse(409);
  const result = readJob(
    await memberRequest(
      user,
      root + (previous ? "/" + uuid(previous.id) : ""),
      {
        signal,
        method: previous ? "PUT" : "POST",
        body: previous
          ? { rowVersion: previous.rowVersion, details }
          : { academyId: uuid(academyId), details },
        expectedStatus: previous ? 200 : 201,
      },
    ),
    previous?.id,
  );
  if (result.academyId !== academyId) throw invalidResponse(200);
  return previous
    ? ({ created: false, job: result } as const)
    : ({ created: true, id: result.id } as const);
}
/** 사용자가 확인한 한 동작과 마지막 버전을 함께 전송한다. */
export type JobCommand =
  | "open"
  | "pause"
  | "resume"
  | "close"
  | "visibility"
  | "deadline"
  | "delete";
/** 공개 변경과 마감 연장은 모집 상태를 바꾸지 않는다. */
export async function manageJob(
  user: WebMember,
  job: Job,
  command: JobCommand,
  signal: AbortSignal,
  closesAt?: string,
) {
  const path = root + "/" + uuid(job.id),
    body = { rowVersion: job.rowVersion };
  if (command === "delete") {
    await memberRequest(user, path, {
      signal,
      method: "DELETE",
      body,
      expectedStatus: 204,
    });
    return null;
  }
  const patch = command === "visibility" || command === "deadline";
  return readJob(
    await memberRequest(user, path + "/" + command, {
      signal,
      method: patch ? "PATCH" : "POST",
      expectedStatus: 200,
      body: {
        ...body,
        ...(command === "visibility"
          ? { boardVisible: !job.details.boardVisible }
          : command === "deadline"
            ? { closesAt }
            : {}),
      },
    }),
    job.id,
  );
}
/** 입력과 표시는 기기의 시간대와 관계없이 한국 시각을 쓴다. */
export function koreanTime(value: string | null) {
  if (!value) return "";
  const date = new Date(Date.parse(value) + 9 * 3600000);
  if (!Number.isFinite(date.getTime())) throw invalidResponse(200);
  return date.toISOString().slice(0, 16);
}
/** 한국 시각의 날짜·시간 입력을 서버가 받는 시각으로 바꾼다. */
export function instant(value: string) {
  return value ? new Date(value + ":00+09:00").toISOString() : null;
}
/** 원장에게만 공개되는 제목·메모와 구조화된 조건을 나눠 표시한다. */
export function jobSummary(d: JobDetails, place?: string) {
  const c = d.conditions;
  return {
    "구인 제목": d.title,
    "모집 인원": d.headcount === null ? null : d.headcount + "명",
    과목: c.subjects
      .map((x) =>
        x === "OTHER" && c.otherSubjectName
          ? c.otherSubjectName
          : label(subjects, x),
      )
      .join(" · "),
    "수강 대상": c.grades.map((x) => label(grades, x)).join(" · "),
    "근무 지역": place,
    "수업 형태": label(jobWork, c.workType),
    "요일별 근무 시간": c.slots
      .map(
        (x) =>
          weekdays[x.weekday - 1] +
          " " +
          asTime(x.startMin) +
          "–" +
          asTime(x.endMin),
      )
      .join(" / "),
    "근무 기간": [
      label(terms, c.termType),
      c.startNegotiable ? "시작일 협의" : c.startOn,
      c.endOn,
    ]
      .filter(Boolean)
      .join(" · "),
    급여: [
      label(payUnits, c.payUnit),
      [c.payMin, c.payMax].map(money).join(" ~ "),
    ].join(" "),
    "최소 경력": c.minCareerMonths === null ? null : c.minCareerMonths + "개월",
    "수업 외 업무": c.extraDuties.map((x) => label(duties, x)).join(" · "),
    "협의 여부": Object.entries(flexibility)
      .map(
        ([k, v]) =>
          v + " " + (label(adjustmentLabels, c.adjustments[k]) || "미입력"),
      )
      .join(" / "),
    "모집 마감": koreanTime(d.closesAt).replace("T", " "),
    "게시판 공개 설정": d.boardVisible ? "켜짐" : "꺼짐",
    "담당 수업·필수 조건": d.dutyNote,
    "추가 안내": d.extraNote,
  };
}
/** 비어 있는 금액을 0원으로 잘못 안내하지 않는다. */
export function money(value: number | null) {
  return value === null ? "미입력" : value.toLocaleString("ko-KR") + "원";
}
/** 서버 코드의 화면 이름을 조회한다. */
export function label(map: Record<string, string>, key: string | null) {
  return key && Object.hasOwn(map, key) ? map[key] : "";
}
