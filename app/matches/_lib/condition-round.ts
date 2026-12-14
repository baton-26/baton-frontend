import "server-only";
import { join } from "node:path";
import { boardPreviewRoot } from "@/app/jobs/_lib/preview-store";
import { latestRevision } from "@/app/owner/_lib/revision-store";
import type { ConditionNotice } from "@/components/member/condition-revision";
import type {
  Comparison,
  Recommendation,
  InterviewIntent,
  MatchRole,
  MatchStatus,
} from "@/components/member/recommendations";
import type { MatchFixture } from "./fixtures";
import { interviewEnded, type StoredInterview } from "./interview-change";

/** 조건이 확정된 회차에서 공개할 익명 값이다. 이후 편집으로 과거 응답의 조건을 바꾸지 않는다. */
export type RoundConditions = {
  subject: string;
  publicTitle: string;
  pay: string;
  area: string;
  fit: Recommendation["fit"];
  comparison: Comparison[];
  owner: [string, string][];
  instructor: [string, string][];
};

/** 공급된 회차와 현재 양쪽 응답은 서버 안에만 저장한다. */
export type MatchRound = {
  interview?: StoredInterview;
  revision: number;
  intents: Partial<Record<MatchRole, InterviewIntent>>;
  respondedAt?: Partial<Record<MatchRole, string>>;
  number?: number;
  deadline?: string;
  change?: Omit<ConditionNotice, "retained">;
  /** 저장이 끝난 변경만 수신 일시와 종류를 남긴다. 안내에 개인정보나 응답 내역은 없다. */
  conditionEvents?: {
    actor: MatchRole;
    sentAt: string;
    interview: boolean;
    ended: boolean;
  }[];
  retained?: InterviewIntent;
  conditions?: RoundConditions;
};

/** 공용 저장소 도입 전 회차 파일도 최초 변경이나 조회에서 그대로 이어 읽는다. */
export async function legacyRound(match: MatchFixture): Promise<MatchRound> {
  return latestRevision<MatchRound>(
    join(boardPreviewRoot, "match-rounds", match.number, match.round),
    {
      revision: 0,
      intents: match.initial ?? {},
      interview: match.initialInterview,
    },
  );
}

/** 응답 버전은 의사 제출과 독립적이며 조건이 변경될 때만 달라진다. */
export function roundId(match: MatchFixture, state: MatchRound) {
  return state.number ? match.round + ":" + state.number : match.round;
}

/** 기한 전에는 현재 회원의 응답만 공개한다. 거절과 무응답의 최종 결과는 같다. */
export function roundStatus(
  match: MatchFixture,
  state: MatchRound,
  role: MatchRole,
  now: number,
): MatchStatus {
  if (state.change?.ended || interviewEnded(state.interview))
    return "unmatched";
  if (state.intents.owner === "want" && state.intents.instructor === "want")
    return "matched";
  if (now >= Date.parse(state.deadline ?? match.deadline)) return "unmatched";
  return state.intents[role] ? "waiting" : "required";
}
