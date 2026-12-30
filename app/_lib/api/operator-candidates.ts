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
  codes,
  deadline,
  fit,
  publicJob,
  publicTeacher,
  reasons,
} from "./recommendations";
import { flag, label, payUnits } from "./jobs";
import { grades, subjects } from "./instructor-profile";

/** 임시 후보 키는 발급된 공고에서만 사용한다. */
function root(jobId: string) {
  return "/admin/job-requests/" + uuid(jobId) + "/candidates";
}

/** 서버 판정과 필수 차이의 모순을 거부한다. 기간과 등급을 클라이언트에서 추정하지 않는다. */
function summary(v: unknown) {
  const c = record(v),
    allowed = flag(c.recommendable);
  const differences = array(c.differences, (v) => {
    const d = record(v);
    return {
      reason: label(reasons, choice(d.reason, Object.keys(reasons))),
      blocking: flag(d.blocking),
    };
  });
  if (
    allowed === differences.some((d) => d.blocking) ||
    (!allowed && (c.grade !== null || c.expectedExpiresAt !== null))
  )
    throw invalidResponse(200);
  return {
    id: uuid(c.candidateId),
    alias: str(c.alias),
    career: integer(c.careerMonths),
    jobVersion: integer(c.jobVersion, 1),
    instructorVersion: integer(c.instructorVersion, 1),
    allowed,
    differences,
    grade: allowed
      ? label(fit, choice(c.grade, Object.keys(fit)))
      : "추천 대상 아님",
    expires: allowed ? deadline(str(c.expectedExpiresAt)) : null,
  };
}

/** 목록 새로고침으로 발급된 임시 키와 이전 커서를 섞지 않는다. */
export function candidates(
  user: WebMember,
  jobId: string,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(user, root(jobId), summary, signal, cursor);
}
/** 운영자 익명 스냅샷을 기존 회원용 조건 표시 형식으로 변환한다. */
function common(row: Record<string, unknown>) {
  const period = record(row.period);
  return {
    term: {
      type: str(period.type),
      startOn: nullable(period.start),
      startNegotiable: flag(period.flexibleStart),
      endOn: nullable(period.end),
    },
    slots: row.slots,
    extraDuties: row.duties,
    adjustments: row.adjustments,
  };
}
/** 희망 급여는 공고와 같은 급여 단위만 읽고 다른 회원의 원문은 전달하지 않는다. */
export async function compareCandidate(
  user: WebMember,
  jobId: string,
  id: string,
  signal: AbortSignal,
) {
  const d = record(
    await memberRequest(user, root(jobId) + "/" + uuid(id), {
      signal,
      expectedStatus: 200,
    }),
  );
  const candidate = summary(d.summary);
  if (candidate.id !== id) throw invalidResponse(200);
  const offer = record(d.offer),
    pref = record(d.preference),
    pay = record(pref.minimumPay),
    unit = choice(offer.payUnit, Object.keys(payUnits));
  return {
    candidate,
    regions: [str(offer.region), ...array(pref.regions, str)],
    offer: {
      과목: codes(subjects, offer.subjects),
      "수강 대상": codes(grades, offer.grades),
      ...publicJob({
        ...common(offer),
        workType: offer.workType,
        payUnit: unit,
        payMin: offer.payMin,
        payMax: offer.payMax,
        minCareerMonths: offer.minCareerMonths,
      }),
    },
    preference: publicTeacher({
      ...common(pref),
      teaching: pref.teaching,
      workTypes: pref.workTypes,
      careerMonths: pref.careerMonths,
      minimumPay: pay[unit] ?? null,
    }),
    unit: label(payUnits, unit),
  };
}

/** 추천 등급과 기한은 서버에서 정한다. 운영자가 비교한 두 버전과 하나의 요청 번호만 전달한다. */
export async function recommend(
  user: WebMember,
  jobId: string,
  candidate: ReturnType<typeof summary>,
  requestId: string,
  signal: AbortSignal,
) {
  if (
    user.role !== "OPERATOR" ||
    !candidate.allowed ||
    candidate.differences.some((d) => d.blocking)
  )
    throw new TypeError("추천할 수 없는 조합입니다.");
  const data = record(
    await memberRequest(
      user,
      "/admin/job-requests/" + uuid(jobId) + "/recommendations",
      {
        method: "POST",
        signal,
        expectedStatus: 201,
        body: {
          candidateId: uuid(candidate.id),
          jobVersion: integer(candidate.jobVersion, 1),
          instructorVersion: integer(candidate.instructorVersion, 1),
          requestId: uuid(requestId),
        },
      },
    ),
  );
  return {
    id: uuid(data.caseId),
    matchNo: integer(data.matchNo, 100000, 999999),
    roundId: uuid(data.roundId),
    roundNo: integer(data.roundNo, 1),
    expires: deadline(str(data.expiresAt)),
  };
}
