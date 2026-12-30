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
import { ApiError, invalidResponse } from "./problem";
import { grades, subjects, workTypes } from "./instructor-profile";
import { codes, publicJob } from "./recommendations";
import { label, money, payUnits } from "./jobs";
import { moment } from "./interviews";

const root = "/admin/job-requests";
export const jobActivity = {
  WAITING: "추천 대기",
  IN_PROGRESS: "추천 진행 중",
  ON_HOLD: "추천 보류",
};

/** 운영자 이력에서 안내와 내부 메모만 본문이 있는 일반 텍스트로 허용한다. */
export function operatorHistory(value: unknown) {
  return array(value, (v) => {
    const e = record(v),
      type = str(e.type);
    return {
      type,
      at: moment(str(e.occurredAt)),
      message:
        type === "INTERNAL_MEMO" || type === "OPERATOR_NOTICE"
          ? str(e.message)
          : null,
    };
  });
}

/** 서버의 추천 상태와 누적 조합 수를 구분하고 학원·회원 원문은 보관하지 않는다. */
function jobRow(value: unknown) {
  const j = record(value);
  return {
    id: uuid(j.id),
    publicNo: integer(j.publicNo, 1),
    region: str(j.workRegionId),
    status: choice(j.status, Object.keys(jobActivity)),
    subjects: codes(subjects, j.subjects),
    grades: codes(grades, j.grades),
    work: label(workTypes, choice(j.workType, Object.keys(workTypes))),
    pay:
      label(payUnits, choice(j.payUnit, Object.keys(payUnits))) +
      " " +
      money(integer(j.payMin)) +
      " ~ " +
      money(integer(j.payMax)),
    active: integer(j.activeCount),
    total: integer(j.totalCount),
    closes: moment(str(j.closesAt)),
    waiting: j.waitingSince === null ? null : moment(str(j.waitingSince)),
  };
}

/** 공고·매칭에서 같은 표시 번호 규칙을 적용한다. */
export function publicNumber(query: URLSearchParams) {
  const no = query.get("publicNo")?.trim().replace(/^BT-/i, "");
  if (!no) return "";
  if (!/^\d+$/.test(no) || Number(no) < 1 || Number(no) > 2147483647)
    throw new ApiError(400, "INVALID_NUMBER", "공고 번호를 확인해 주세요.");
  return String(Number(no));
}

/** 공유할 수 있는 검색 조건만 전달한다. 표시 번호와 상세 UUID를 섞지 않는다. */
export async function operatorJobs(
  user: WebMember,
  query: URLSearchParams,
  signal: AbortSignal,
  cursor?: string,
) {
  const params = new URLSearchParams();
  const no = publicNumber(query);
  if (no) params.set("publicNo", no);
  const status = query.get("status");
  if (status) params.set("status", choice(status, Object.keys(jobActivity)));
  return readPage(
    user,
    root + (params.size ? "?" + params : ""),
    jobRow,
    signal,
    cursor,
  );
}

/** 명시적인 열람 시에만 호출한다. 상세에 포함된 현재 조건을 공개 조건 표시 형식으로 변환한다. */
export async function operatorJob(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  const d = record(
      await memberRequest(user, root + "/" + uuid(id), {
        signal,
        expectedStatus: 200,
      }),
    ),
    summary = jobRow(d.summary);
  if (summary.id !== id) throw invalidResponse(200);
  const s = record(d.summary);
  const facts = publicJob({
    workType: s.workType,
    payUnit: s.payUnit,
    payMin: s.payMin,
    payMax: s.payMax,
    slots: d.slots,
    extraDuties: d.extraDuties,
    minCareerMonths: d.minCareerMonths,
    adjustments: d.adjustments,
    term: {
      type: d.termType,
      startOn: nullable(d.startOn),
      endOn: nullable(d.endOn),
      startNegotiable: d.startNegotiable,
    },
  });
  return {
    summary,
    version: integer(d.conditionVersion, 1),
    facts,
    history: operatorHistory(d.history),
  };
}
