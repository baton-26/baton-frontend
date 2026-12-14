import type { ConditionNotice } from "./condition-revision";
import { isFinalResult, type ResultStatus } from "./interview-result-types";
/** 면접 의사를 결정할 수 있는 두 역할이다. */
export type MatchRole = "owner" | "instructor";
/** 한 당사자가 해당 추천 회차에 제출하는 의사다. */
export type InterviewIntent = "want" | "decline";
/** 서버가 현재 당사자에게 공개하는 네 가지 상태다. */
export type MatchStatus = "required" | "waiting" | "matched" | "unmatched";
export const recommendationGuide =
  "자동 추천은 공고당 기본 5명이에요. 자리가 비면 다음 강사를 추천하며 운영자 직접 추천으로 5명을 넘을 수 있어요.";
export const matchStatusLabels: Record<MatchStatus, string> = {
  required: "응답 필요",
  waiting: "응답 완료(결과 대기)",
  matched: "매칭 성사",
  unmatched: "매칭되지 않음",
};
/** 양쪽에 같은 값으로 공개되는 구조화된 조건 대조 항목이다. */
export type Comparison = {
  label: string;
  job: string;
  teacher: string;
  jobRule: "필수" | "협의 가능";
  teacherRule: "필수" | "협의 가능";
  different: boolean;
  /** 급여 범위를 넘었으나 협의할 수 있다고 서버가 판정한 경우다. */
  near?: boolean;
};
/** 받은 추천 목록에 필요한 공개 필드만 포함한다. */
export type Recommendation = {
  number: string;
  posting: string;
  ownerJobId?: string;
  role: MatchRole;
  subject: string;
  publicTitle?: string;
  pay?: string;
  area: string;
  deadline: string;
  status: MatchStatus;
  resultStatus?: ResultStatus;
  selectSchedule?: boolean;
  resultRequested?: boolean;
  resultRequestedAt?: string;
  fit: "조건 일치" | "확인 필요 · 급여 근접" | "확인 필요";
  differences: Comparison[];
};
/** 역할별로 허용된 프로필 또는 공고의 조건만 받는 상세 응답이다. */
export type RecommendationDetail = Recommendation & {
  round: string;
  change?: ConditionNotice;
  interviewEnded?: boolean;
  cancellation?: "self" | "other";
  conditions: [string, string][];
  comparison: Comparison[];
  notes: [string, string][];
};
/** 서로 다른 역할의 익명 번호에 서버가 부여한 같은 여섯 자리를 사용한다. */
export function anonymousTitle(item: Recommendation) {
  return item.role === "owner"
    ? "TC-" + item.number
    : "AC-" + item.number + " · " + item.area;
}
/** 해당 역할에서 추천 목록과 연결되는 상세 경로다. */
export function recommendationUrl(item: Recommendation) {
  if (item.resultStatus) return "/matches/" + item.number + "/result";
  return item.ownerJobId
    ? "/owner/jobs/" + item.ownerJobId + "/candidates/teacher-" + item.number
    : "/matches/" + item.number;
}
/** 공개 상태에 따라 현재 진행 중이거나 지난 추천으로 분류한다. */
export function isPast(item: Recommendation) {
  return item.status === "unmatched" || isFinalResult(item.resultStatus);
}
/** 결과 기록 차례가 된 면접은 진행 중인 추천 인원에서 분리해 표시한다. */
export function isOngoingRecommendation(item: Recommendation) {
  return !isPast(item) && !item.resultStatus;
}
/** 서버의 절대 기한을 브라우저 시간대와 관계없이 한국 시각으로 표시한다. */
export function formatMatchDeadline(iso: string) {
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(iso));
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return (
    values.month +
    "월 " +
    values.day +
    "일(" +
    values.weekday +
    ") " +
    values.dayPeriod +
    " " +
    Number(values.hour) +
    "시" +
    (Number(values.minute) ? " " + Number(values.minute) + "분" : "") +
    "까지"
  );
}
