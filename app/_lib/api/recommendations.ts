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
import {
  conditions,
  duties,
  grades,
  subjects,
  terms,
  workTypes,
} from "./instructor-profile";
import {
  adjustments,
  adjustmentLabels,
  flag,
  flexibility,
  label,
  money,
  payUnits,
  slot,
} from "./jobs";
import { asTime, weekdays } from "./profile-input";
const root = "/recommendations";
export const fit = {
  EXACT: "조건 일치",
  PAY_NEAR: "확인 필요 · 급여 근접",
  CHECK_NEEDED: "확인 필요",
};
const fields = {
  TEACHING: "과목·대상",
  SCHEDULE: "시간",
  REGION: "지역",
  PAY: "급여",
  WORK_TYPE: "수업 형태",
  CAREER: "경력",
  PERIOD: "기간",
  DUTIES: "수업 외 업무",
};
export const reasons = {
  NO_COMMON_TEACHING: "과목·대상이 달라요",
  PARTIAL_TEACHING: "일부 과목·대상만 맞아요",
  OTHER_SUBJECT: "기타 과목 확인",
  NO_COMMON_TIME: "공통 시간 없음",
  PARTIAL_TIME: "일부 시간만 맞아요",
  PAY_UNIT_MISSING: "급여 단위 확인",
  PAY_WITHIN_TEN_PERCENT: "급여 근접",
  PAY_ABOVE_TEN_PERCENT: "급여 범위 확인",
  WORK_TYPE: "수업 형태 차이",
  REGION: "희망 근무지 차이",
  CAREER: "경력 차이",
  DUTIES: "수업 외 업무 차이",
  PERIOD_TYPE: "근무 기간 유형 차이",
  NO_COMMON_PERIOD: "공통 기간 없음",
  START_DATE: "시작일 차이",
  END_DATE: "종료일 차이",
};
/** 응답 기한은 서버 시각을 한국 시간대로만 변환한다. */
export function deadline(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.valueOf())) throw invalidResponse(200);
  const part = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", ...options });
  return (
    part({ month: "long", day: "numeric" }) +
    "(" +
    part({ weekday: "short" }) +
    ") " +
    part({
      hour: "numeric",
      minute: date.getUTCMinutes() ? "2-digit" : undefined,
    }).replace(/(\d+):(\d+)/, "$1시 $2분") +
    "까지"
  );
}
/** 표시 번호는 양쪽이 공유하고 이동은 별도 UUID만 사용한다. */
export function matchNumber(user: WebMember, n: number) {
  return (
    (user.role === "OWNER"
      ? "TC-"
      : user.role === "INSTRUCTOR"
        ? "AC-"
        : "매칭 ") + integer(n, 100000, 999999)
  );
}
/** 공개 코드의 번역만 허용한다. 알 수 없는 문자열을 그대로 노출하지 않는다. */
export function codes(map: Record<string, string>, v: unknown) {
  return array(v, (x) => label(map, choice(x, Object.keys(map)))).join(" · ");
}
/** 추천 순서와 판정, 본인의 응답만 사용한다. */
export function summary(value: unknown) {
  const d = record(value);
  return {
    id: uuid(d.id),
    roundId: uuid(d.roundId),
    matchNo: integer(d.matchNo, 100000, 999999),
    grade: label(fit, choice(d.grade, Object.keys(fit))),
    expires: deadline(str(d.expiresAt)),
    answered: d.myIntent !== null && choice(d.myIntent, ["WANT"]) === "WANT",
    workRegionId: str(d.workRegionId),
    subjects: codes(subjects, d.subjects),
    grades: codes(grades, d.grades),
    matched: codes(fields, d.matched),
    checks: array(d.adjustments, (v) => {
      const r = record(v);
      return (
        label(fields, choice(r.field, Object.keys(fields))) +
        " · " +
        codes(reasons, r.reasons)
      );
    }),
  };
}
/** 시간과 기간, 업무, 양측의 서로 다른 협의 가능 항목을 표시한다. */
function shared(d: Record<string, unknown>, keys: Record<string, string>) {
  const term = record(d.term),
    prefs = adjustments(d.adjustments, keys);
  return {
    "요일별 시간": array(d.slots, slot)
      .map(
        (x) =>
          weekdays[x.weekday - 1] +
          " " +
          asTime(x.startMin) +
          "–" +
          asTime(x.endMin),
      )
      .join(" / "),
    기간: [
      label(terms, str(term.type)),
      flag(term.startNegotiable) ? "시작일 협의" : nullable(term.startOn),
      nullable(term.endOn),
    ]
      .filter(Boolean)
      .join(" · "),
    "수업 외 업무": codes(duties, d.extraDuties),
    "협의 여부": Object.entries(prefs)
      .map(([k, v]) => keys[k] + " " + label(adjustmentLabels, v))
      .join(" / "),
  };
}
/** 회원 상세가 아닌 공개용 공고 조건만 읽는다. */
export function publicJob(value: unknown) {
  const d = record(value);
  return {
    "수업 형태": label(workTypes, str(d.workType)),
    급여:
      label(payUnits, str(d.payUnit)) +
      " " +
      money(integer(d.payMin)) +
      " ~ " +
      money(integer(d.payMax)),
    "최소 경력": integer(d.minCareerMonths) + "개월",
    ...shared(d, flexibility),
  };
}
/** 해당 공고 급여 단위의 희망액만 읽고 다른 희망 지역과 개인 정보를 보관하지 않는다. */
export function publicTeacher(value: unknown) {
  const d = record(value);
  return {
    "담당 대상": array(d.teaching, (v) => {
      const pair = record(v);
      return (
        label(subjects, str(pair.subject)) +
        " " +
        label(grades, str(pair.grade))
      );
    }).join(" · "),
    "수업 형태": codes(workTypes, d.workTypes),
    "희망 하한":
      d.minimumPay === null ? "해당 단위 미등록" : money(integer(d.minimumPay)),
    경력: integer(d.careerMonths) + "개월",
    ...shared(d, conditions),
  };
}
/** 조회 API는 응답을 저장하지 않는다. */
export function recommendations(
  user: WebMember,
  signal: AbortSignal,
  cursor?: string,
) {
  return readPage(user, root, summary, signal, cursor);
}
/** 다른 회원의 추천과 존재하지 않는 추천은 동일한 화면으로 처리한다. */
export async function recommendation(
  user: WebMember,
  id: string,
  signal: AbortSignal,
) {
  try {
    const d = record(
      await memberRequest(user, root + "/" + uuid(id), {
        signal,
        expectedStatus: 200,
      }),
    );
    const item = summary(d.summary);
    if (item.id !== id) throw invalidResponse(200);
    return {
      item,
      job: publicJob(d.job),
      teacher: publicTeacher(d.instructor),
      change: d.change === null ? null : conditionNotice(d.change),
    };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
/** 확인한 추천 회차에 한해서 면접 의사를 전송한다. */
export async function respond(
  user: WebMember,
  item: ReturnType<typeof summary>,
  intent: "WANT" | "DECLINE",
  signal: AbortSignal,
) {
  const d = record(
    await memberRequest(user, root + "/" + uuid(item.id) + "/respond", {
      signal,
      method: "POST",
      body: { roundId: uuid(item.roundId), intent },
      expectedStatus: 200,
    }),
  );
  if (d.id !== item.id || d.roundId !== item.roundId || d.myIntent !== intent)
    throw invalidResponse(200);
  return choice(d.state, ["RESPONDING", "INTERVIEWING", "CLOSED"] as const);
}
/** 변경한 쪽의 공개 조건으로 한정한다. 변경 전·후 어느 경우에도 전체 희망 지역은 쓰지 않는다. */
export function conditionNotice(value: unknown) {
  const d = record(value),
    owner = choice(d.changedSide, ["OWNER", "INSTRUCTOR"]) === "OWNER";
  /** 상대에게 공개할 수 있는 키만 사용한다. */
  function values(input: unknown) {
    const v = record(input);
    return owner
      ? {
          과목: codes(subjects, v.subjects),
          "수강 대상": codes(grades, v.grades),
          "근무 지역": str(v.workRegionId),
          ...publicJob(v.job),
        }
      : {
          "공고 지역": flag(v.acceptsWorkRegion)
            ? "희망 지역에 포함"
            : "희망 지역 외",
          ...publicTeacher(v.instructor),
        };
  }
  return {
    owner,
    before: values(d.before),
    after: values(d.after),
    regionsChanged: flag(d.regionsChanged),
    payPreferencesChanged: flag(d.payPreferencesChanged),
  };
}
