import type { InterviewIntent, MatchRole } from "./recommendations";

/** 양측에 공개할 수 있는 구조화된 조건 한 항목의 변경 전후 값이다. */
export type ConditionDelta = { label: string; before: string; after: string };

/** 저장 전에 서버가 확인한 추천 단계의 영향과 공통 기한이다. */
export type ChangeReview = {
  rows: ConditionDelta[];
  ask: number;
  end: number;
  cancelled: string[];
  maintained: string[];
  outdated?: boolean;
  deadlines: string[];
  token: string;
};

/** 현재 당사자에게 허용된 최근 조건 변경이다. 상대의 응답은 포함하지 않는다. */
export type ConditionNotice = {
  actor: MatchRole;
  rows: ConditionDelta[];
  ended: boolean;
  capped: boolean;
  retained?: InterviewIntent;
};
