import "server-only";
import { readSession } from "@/app/jobs/_lib/preview-store";
import {
  readCatalog,
  saveCatalog,
  type RecruitmentCatalog,
} from "@/app/jobs/_lib/recruitment-store";
import {
  legacyRound,
  roundId,
  roundStatus,
  type MatchRound,
} from "./condition-round";
import { conditionPair } from "./condition-comparison";
import {
  interviewEnded,
  interviewOnHold,
  legacyInterview,
} from "./interview-change";
import { resultStatus } from "./interview-result";
import type {
  InterviewIntent,
  MatchRole,
  MatchStatus,
  Recommendation,
  RecommendationDetail,
} from "@/components/member/recommendations";
import { matchFixtures, type MatchFixture } from "./fixtures";

/** 로그인 검증 뒤 서버에서 읽은 계정과 역할이다. */
type Session = Awaited<ReturnType<typeof readSession>>;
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
/** 목록에는 상대의 식별자, 응답 및 시각이 포함될 수 없도록 필요한 필드만 작성한다. */
async function summary(
  match: MatchFixture,
  role: MatchRole,
  status: MatchStatus,
  state: MatchRound,
  now: number,
): Promise<Recommendation> {
  const updated = state.conditions;
  const interview =
    status === "matched"
      ? (state.interview ?? (await legacyInterview(match)))
      : undefined;
  const result =
    interview && !interviewOnHold(interview)
      ? resultStatus(interview, now)
      : undefined;
  return {
    number: match.number,
    posting: match.posting,
    role,
    area: updated?.area ?? match.area,
    subject: updated?.subject ?? match.subject,
    ...(status !== "unmatched"
      ? {
          publicTitle: updated?.publicTitle ?? match.publicTitle,
          ...(role === "instructor" ? { pay: updated?.pay ?? match.pay } : {}),
        }
      : {}),
    ...(role === "owner" ? { ownerJobId: match.jobId } : {}),
    deadline: state.deadline ?? match.deadline,
    fit: updated?.fit ?? match.fit,
    status,
    ...(result ? { resultStatus: result } : {}),
    ...(role === "instructor" &&
    interview?.stage === "offered" &&
    !interviewOnHold(interview)
      ? { selectSchedule: true }
      : {}),
    ...(role === "owner" && result === "undecided" && interview?.resultRequested
      ? {
          resultRequested: true,
          resultRequestedAt: interview.resultRequestedAt,
        }
      : {}),
    differences:
      status === "unmatched"
        ? []
        : (updated?.comparison ?? match.comparison).filter(
            (row) => row.different,
          ),
  };
}
/** 회원에게 배정된 추천을 서버 응답 순서대로 읽는다. 조회로 회차나 이력을 변경하지 않는다. */
export async function recommendations(
  session: Session,
  jobId?: string,
  snapshot?: RecruitmentCatalog,
): Promise<Recommendation[]> {
  if (session.role === "guest") return [];
  const role = session.role;
  const matches = matchFixtures.filter(
    (match) => party(match, session) && (!jobId || match.jobId === jobId),
  );
  const catalog = snapshot ?? (await readCatalog());
  const now = Date.now();
  return Promise.all(
    matches.map(async (match) => {
      const round =
        catalog.rounds?.[match.number] ?? (await legacyRound(match));
      return summary(
        match,
        role,
        roundStatus(match, round, role, now),
        round,
        now,
      );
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
  const catalog = await readCatalog();
  const round = catalog.rounds?.[number] ?? (await legacyRound(match));
  const now = Date.now();
  const status = roundStatus(match, round, session.role, now);
  const item = await summary(match, session.role, status, round, now);
  const change =
    round.change && (round.change.ended || status !== "unmatched")
      ? {
          ...round.change,
          ...(round.change.actor === session.role && round.retained
            ? { retained: round.retained }
            : {}),
        }
      : undefined;
  const owner = session.role === "owner";
  if (status === "unmatched")
    return {
      ...item,
      round: roundId(match, round),
      change,
      interviewEnded: interviewEnded(round.interview),
      cancellation: round.interview?.cancelledBy
        ? round.interview.cancelledBy === session.role
          ? "self"
          : "other"
        : undefined,
      conditions: [],
      comparison: [],
      notes: [],
    };
  const pair = conditionPair(match, catalog);
  return {
    ...item,
    round: roundId(match, round),
    change,
    comparison: round.conditions?.comparison ?? match.comparison,
    conditions:
      round.conditions?.[session.role] ??
      (owner
        ? [
            ["담당 대상", match.grades],
            ["희망 근무 지역", match.area],
            ["경력", match.teacherExperience],
            ["가능 일정", match.teacherHours],
            ["시작 가능일", "협의 가능"],
            ["희망 기간", "장기"],
            ["희망 급여 (최소 금액)", "최소 " + match.minimum + "만 원"],
            ["가능한 수업 외 업무", match.teacherDuties.join(" · ")],
          ]
        : [
            ["수강 대상", match.grades],
            ["근무 지역", match.area],
            ["경력", match.experience],
            ["근무 일정", match.hours],
            [
              "근무 시작 예정일",
              pair.job.startFlexible ? "협의 가능" : "2027년 1월 4일",
            ],
            ["근무 기간", "장기"],
          ]),
    notes: owner
      ? [
          ["수업 소개", pair.teacher.scope],
          ["일정 추가 안내", pair.teacher.scheduleNote],
        ]
      : [
          ["담당 수업·필수 조건", pair.job.description],
          ["추가 안내", pair.job.note],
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
    (intent !== "want" && intent !== "decline")
  )
    return null;
  const role = session.role;
  const fallback = await legacyRound(match);
  const catalog = await saveCatalog((before) => {
    const current = before.rounds?.[number] ?? fallback;
    if (
      roundId(match, current) !== round ||
      roundStatus(match, current, role, Date.now()) !== "required"
    )
      return before;
    const next = {
      ...current,
      revision: current.revision + 1,
      intents: { ...current.intents, [role]: intent },
      respondedAt: { ...current.respondedAt, [role]: new Date().toISOString() },
    };
    return { ...before, rounds: { ...before.rounds, [number]: next } };
  });
  const current = catalog.rounds?.[number] ?? fallback;
  return roundId(match, current) === round
    ? roundStatus(match, current, role, Date.now())
    : null;
}
