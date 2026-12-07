import "server-only";
import { join } from "node:path";
import { boardPreviewRoot, readSession } from "@/app/jobs/_lib/preview-store";
import {
  latestRevision,
  updateRevision,
} from "@/app/owner/_lib/revision-store";
import type {
  InterviewIntent,
  MatchRole,
  MatchStatus,
  Recommendation,
  RecommendationDetail,
} from "@/components/member/recommendations";
import { matchFixtures, type MatchFixture } from "./fixtures";

/** 사용자가 제출한 의사와 저장 버전은 서버 내에서만 사용한다. */
type Round = {
  revision: number;
  intents: Partial<Record<MatchRole, InterviewIntent>>;
};
/** 로그인 검증 뒤 서버에서 읽은 계정과 역할이다. */
type Session = Awaited<ReturnType<typeof readSession>>;
/** 현재 회차의 저장 위치를 서버에 등록된 번호와 회차에서만 얻는다. */
function directory(match: MatchFixture) {
  return join(boardPreviewRoot, "match-rounds", match.number, match.round);
}
/** 로그인 세션의 회원 식별자와 실제 매칭의 당사자를 대조한다. */
function party(match: MatchFixture, session: Session) {
  if (session.role === "guest" || match[session.role] !== session.accountId)
    return null;
  return session.role;
}
/** 번호·참여자가 모두 일치할 때만 회차를 연다. */
export function findParticipantMatch(number: string, session: Session) {
  return matchFixtures.find(
    (match) => match.number === number && party(match, session),
  );
}
/** 같은 중립 상태를 양쪽에 전달해서 상대의 응답 여부나 거절 시점을 드러내지 않는다. */
function publicStatus(
  match: MatchFixture,
  state: Round,
  role: MatchRole,
  now: number,
): MatchStatus {
  if (state.intents.owner === "want" && state.intents.instructor === "want")
    return "matched";
  if (now >= Date.parse(match.deadline)) return "unmatched";
  return state.intents[role] ? "waiting" : "required";
}
/** 아직 사용자 동작이 없는 회차는 파일을 만들지 않고 예시 초기 상태를 읽는다. */
function initial(match: MatchFixture): Round {
  return { revision: 0, intents: match.initial ?? {} };
}
/** 목록에는 상대의 식별자, 응답 및 시각이 포함될 수 없도록 필요한 필드만 작성한다. */
function summary(
  match: MatchFixture,
  role: MatchRole,
  status: MatchStatus,
): Recommendation {
  return {
    number: match.number,
    posting: match.posting,
    role,
    area: match.area,
    subject: match.subject,
    ...(role === "owner" ? { ownerJobId: match.jobId } : {}),
    deadline: match.deadline,
    fit: match.fit,
    status,
    differences:
      status === "unmatched"
        ? []
        : match.comparison.filter((row) => row.different),
  };
}
/** 회원에게 배정된 추천을 서버 응답 순서대로 읽는다. 조회로 회차나 이력을 변경하지 않는다. */
export async function recommendations(
  session: Session,
  jobId?: string,
): Promise<Recommendation[]> {
  if (session.role === "guest") return [];
  const role = session.role;
  const matches = matchFixtures.filter(
    (match) => party(match, session) && (!jobId || match.jobId === jobId),
  );
  const now = Date.now();
  return Promise.all(
    matches.map(async (match) => {
      const round = await latestRevision(directory(match), initial(match));
      return summary(match, role, publicStatus(match, round, role, now));
    }),
  );
}
/** 상세의 구인 조건과 강사 프로필을 역할별로 개별 구성한다. 자유 입력은 검토된 예시만 전달한다. */
export async function matchDetail(
  number: string,
  session: Session,
): Promise<RecommendationDetail | null> {
  const match = findParticipantMatch(number, session);
  if (!match || session.role === "guest") return null;
  const round = await latestRevision(directory(match), initial(match));
  const status = publicStatus(match, round, session.role, Date.now());
  const item = summary(match, session.role, status);
  const owner = session.role === "owner";
  if (status === "unmatched")
    return {
      ...item,
      round: match.round,
      conditions: [],
      comparison: [],
      notes: [],
    };
  return {
    ...item,
    round: match.round,
    comparison: match.comparison,
    conditions: owner
      ? [
          ["담당 대상", match.grades],
          ["희망 근무 지역", match.area],
          ["경력", match.teacherExperience],
          ["가능 일정", match.teacherHours],
          ["시작 가능일", "협의 가능"],
          ["희망 기간", "장기"],
          ["희망 급여 (최소 금액)", match.minimum],
          ["가능한 수업 외 업무", match.teacherDuties],
        ]
      : [
          ["수강 대상", match.grades],
          ["근무 지역", match.area],
          ["경력", match.experience],
          ["근무 일정", match.hours],
          ["근무 시작 예정일", "2027년 1월 4일"],
          ["근무 기간", "장기"],
        ],
    notes: owner
      ? [
          ["수업 소개", match.teacherNote],
          ["일정 추가 안내", match.scheduleNote],
        ]
      : [
          ["담당 수업·필수 조건", match.lessonNote],
          ["추가 안내", match.extraNote],
        ],
  };
}
/** 잠금에 해당하는 원자적 갱신 안에서 회차·기한과 내 기존 응답을 다시 검사한다. */
export async function submitIntent(
  session: Session,
  number: string,
  round: string,
  expectedRole: MatchRole,
  intent: InterviewIntent,
) {
  const match = findParticipantMatch(number, session);
  if (
    !match ||
    session.role !== expectedRole ||
    match.round !== round ||
    (intent !== "want" && intent !== "decline")
  )
    return null;
  const role = session.role;
  const state = await updateRevision(
    directory(match),
    initial(match),
    (current) => {
      if (current.intents[role] || Date.now() >= Date.parse(match.deadline))
        return current;
      // 상대가 먼저 거절해도 내 제출 동작과 결과 대기 화면은 동일하다.
      return { ...current, intents: { ...current.intents, [role]: intent } };
    },
  );
  return publicStatus(match, state, role, Date.now());
}
