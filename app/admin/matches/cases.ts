import "server-only";
import { currentPreview } from "@/app/jobs/_lib/preview-store";
import {
  readCatalog,
  saveOperatorCatalog,
} from "@/app/jobs/_lib/recruitment-store";
import { matchFixtures } from "@/app/matches/_lib/fixtures";
import {
  legacyRound,
  type MatchRound,
} from "@/app/matches/_lib/condition-round";
import {
  interviewOnHold,
  legacyInterview,
  type StoredInterview,
} from "@/app/matches/_lib/interview-change";
import {
  confirmedSlot,
  recordResult,
  resultStatus,
} from "@/app/matches/_lib/interview-result";
import {
  requestConfirmation,
  reviewStatus,
  type DisputeDecision,
} from "@/app/matches/_lib/hiring-review";
import type { ResultDecision } from "@/components/member/interview-result-types";

/** 양쪽이 합의한 면접 중 종료되지 않은 확정 일정만 검토 대상으로 본다. */
function activeInterview(round: MatchRound) {
  const s = round.interview;
  if (
    !s ||
    round.change?.ended ||
    round.intents.owner !== "want" ||
    round.intents.instructor !== "want" ||
    interviewOnHold(s) ||
    !confirmedSlot(s)
  )
    return null;
  return s;
}

/** 목록에는 익명 번호와 진행 상태만 전달한다. 확정 근거는 해당 처리 이력에만 전달한다. */
export async function operatorCases() {
  if ((await currentPreview()).role !== "operator") return [];
  const catalog = await readCatalog();
  const now = Date.now();
  const entries = await Promise.all(
    matchFixtures.map(async (fixture) => {
      const round =
        catalog.rounds?.[fixture.number] ?? (await legacyRound(fixture));
      const state = activeInterview({
        ...round,
        interview: round.interview ?? (await legacyInterview(fixture)),
      });
      if (!state) return null;
      const review = state.hiringReview;
      const status = review
        ? reviewStatus(review, now)
        : resultStatus(state, now);
      const slot = confirmedSlot(state);
      if (!slot || !status) return null;
      return {
        number: fixture.number,
        posting: fixture.posting,
        status,
        revision: state.revision,
        slot,
        decision: review?.decision,
      };
    }),
  );
  return entries.filter((entry) => entry !== null);
}

/** 확인하는 동안은 잠그지 않는다. 제출할 때 해당 회차·권한·최신 상태를 재검사한다. */
export async function operate(
  number: string,
  version: number,
  apply: (before: StoredInterview, actor: string) => StoredInterview | null,
) {
  if ((await currentPreview()).role !== "operator") return false;
  const fixture = matchFixtures.find((entry) => entry.number === number);
  if (!fixture) return false;
  const initial = await legacyRound(fixture);
  const previous = await legacyInterview(fixture);
  let changed = false;
  await saveOperatorCatalog((catalog, actor) => {
    changed = false;
    const round = catalog.rounds?.[number] ?? initial;
    const before = activeInterview({
      ...round,
      interview: round.interview ?? previous,
    });
    if (!before || before.revision !== version) return catalog;
    const updated = apply(before, actor);
    if (!updated) return catalog;
    changed = true;
    return {
      ...catalog,
      rounds: {
        ...catalog.rounds,
        [number]: {
          ...round,
          interview: { ...updated, revision: version + 1 },
        },
      },
    };
  });
  return changed;
}

/** 양측 확인을 마친 이의에 한해 결론과 비공개 근거를 함께 확정한다. */
export function resolveReview(
  state: StoredInterview,
  actor: string,
  outcome: DisputeDecision["outcome"],
  evidence: string,
  bothChecked: boolean,
  now: number,
): StoredInterview | null {
  const review = state.hiringReview;
  if (
    !review?.disputedAt ||
    review.decision ||
    bothChecked !== true ||
    typeof evidence !== "string" ||
    !evidence.trim() ||
    evidence.length > 1000 ||
    (outcome !== "hired" && outcome !== "not-hired")
  )
    return null;
  const reviewedAt = new Date(now).toISOString();
  return {
    ...state,
    consents: {},
    lastConsentChange: undefined,
    previousVenue: undefined,
    hiringReview: {
      ...review,
      confirmedAt: outcome === "hired" ? reviewedAt : undefined,
      decision: {
        outcome,
        evidence: evidence.trim(),
        reviewedAt,
        reviewedBy: actor,
      },
    },
  };
}

/** 대리 채용은 모집 상태를 절대 변경하지 않고 강사 확인을 거친다. */
export function recordOnBehalf(
  state: StoredInterview,
  actor: string,
  decision: ResultDecision,
  now: number,
) {
  if (!decision || state.hiringReview) return null;
  const input =
    decision.held === true
      ? { held: true as const, hiring: decision.hiring }
      : decision;
  const next = recordResult(state, state.revision, input, actor, now);
  if (next && input.held && input.hiring === "hired")
    return {
      ...next,
      hiringReview: next.hiringReview ?? requestConfirmation(now, "unchanged"),
    };
  return next;
}
