import "server-only";
import { createHash } from "node:crypto";
import type { RecruitmentCatalog } from "@/app/jobs/_lib/recruitment-store";
import { closingTime } from "@/components/recruitment-time";
import type { InstructorProfile } from "@/components/instructor/profile";
import type { JobConditions } from "@/components/job-conditions";
import type { ChangeReview } from "@/components/member/condition-revision";
import { matchFixtures, type MatchFixture } from "./fixtures";
import { legacyRound, roundStatus, type MatchRound } from "./condition-round";
import {
  changedFields,
  comparePair,
  conditionPair,
  jobFields,
  teacherFields,
} from "./condition-comparison";

/** API 연동 전 Figma의 변경 회차에 서버가 부여한 절대 시각을 재현한다. */
const revisedDeadline = Date.parse("2026-12-10T15:00:00+09:00");
/** 본인의 저장 요청으로 검증된 조건을 교체한다. */
type Edit =
  | { role: "owner"; before: JobConditions; after: JobConditions }
  | { role: "instructor"; before: InstructorProfile; after: InstructorProfile };
/** 관련 당사자와 구인 식별자로 제한한 추천, 도입 전 저장한 회차다. */
type Source = { match: MatchFixture; legacy: MatchRound };

/** 서버가 등록한 참여자 기준으로만 변경할 추천을 고른다. */
export async function changeSources(
  role: Edit["role"],
  account?: string,
  jobId?: string,
): Promise<Source[]> {
  const matches = matchFixtures.filter(
    (match) =>
      match[role] === account && (role !== "owner" || match.jobId === jobId),
  );
  return Promise.all(
    matches.map(async (match) => ({ match, legacy: await legacyRound(match) })),
  );
}

/** 저장 전 미리보기와 실제 반영이 같은 최신 조건·응답을 기준으로 진행되게 한다. */
export function planChanges(
  catalog: RecruitmentCatalog,
  sources: Source[],
  edit: Edit,
) {
  const rows =
    edit.role === "owner"
      ? changedFields(jobFields(edit.before), jobFields(edit.after)).map(
          (row) =>
            row.label === "담당 대상" ? { ...row, label: "수강 대상" } : row,
        )
      : changedFields(teacherFields(edit.before), teacherFields(edit.after));
  const changedClosing =
    edit.role === "owner" &&
    (edit.before.deadline !== edit.after.deadline ||
      edit.before.deadlineTime !== edit.after.deadlineTime);
  const rounds = { ...catalog.rounds };
  let ask = 0,
    end = 0;
  const deadlines = new Set<string>();
  const affected: string[] = [];
  const now = Date.now();
  for (const { match, legacy } of sources) {
    const current = rounds[match.number] ?? legacy;
    const status = roundStatus(match, current, edit.role, now);
    if (status === "matched" || status === "unmatched") continue;
    const pair = conditionPair(match, catalog);
    if (edit.role === "owner") pair.job = edit.after;
    else pair.teacher = edit.after;
    const close = closingTime(pair.job.deadline, pair.job.deadlineTime);
    const previousDeadline = Date.parse(current.deadline ?? match.deadline);
    if (close <= now) {
      rounds[match.number] = {
        ...current,
        deadline: new Date(close).toISOString(),
      };
      continue;
    }
    if (!rows.length) {
      // 마감만 앞당기면 이미 선택한 응답과 회차를 유지한다.
      if (changedClosing && close < previousDeadline)
        rounds[match.number] = {
          ...current,
          deadline: new Date(close).toISOString(),
          change: current.change && { ...current.change, capped: true },
        };
      continue;
    }
    const { conditions, ended } = comparePair(pair);
    const deadline = new Date(Math.min(revisedDeadline, close)).toISOString();
    const other = edit.role === "owner" ? "instructor" : "owner";
    const intents = { ...current.intents };
    // 이미 거절한 사람의 확정 의사를 되살리지 않는다. 상대의 응답 여부는 미리보기에도 포함하지 않는다.
    if (intents[other] !== "decline") delete intents[other];
    rounds[match.number] = {
      revision: current.revision + 1,
      number: (current.number ?? 0) + 1,
      conditions: ended ? current.conditions : conditions,
      deadline,
      intents,
      retained: intents[edit.role],
      change: {
        actor: edit.role,
        rows,
        ended,
        capped: close < revisedDeadline,
      },
    };
    affected.push(
      [match.number, current.number ?? 0, ended, deadline].join(":"),
    );
    if (ended) end++;
    else {
      ask++;
      deadlines.add(deadline);
    }
  }
  const content = { rows, ask, end, deadlines: [...deadlines].sort() };
  const token = createHash("sha256")
    .update(JSON.stringify([edit.role, content, affected]))
    .digest("hex");
  const review: ChangeReview | null =
    rows.length && sources.length ? { ...content, token } : null;
  return { rounds, review };
}

/** 미리 본 영향이 달라졌으면 새 미리보기를 돌려주고 이번 저장 전체를 취소한다. */
export class ChangeReviewRequired extends Error {
  /** 최신 영향 미리보기를 폼으로 전달한다. */
  constructor(readonly review: ChangeReview) {
    super("조건 변경 확인 필요");
  }
}

/** 저장 버튼의 확인과 최신 영향을 대조하고 공고·프로필 저장과 같은 트랜잭션에 회차를 포함한다. */
export function confirmedRounds(
  catalog: RecruitmentCatalog,
  sources: Source[],
  edit: Edit,
  token?: string,
) {
  if (!sources.length) return catalog.rounds;
  const plan = planChanges(catalog, sources, edit);
  if (plan.review && plan.review.token !== token)
    throw new ChangeReviewRequired(plan.review);
  return plan.rounds;
}
