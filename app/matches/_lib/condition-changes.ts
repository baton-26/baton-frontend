import "server-only";
import { createHash } from "node:crypto";
import { containsIdentifyingText } from "@/app/_lib/identifying-text";
import type { RecruitmentCatalog } from "@/app/jobs/_lib/recruitment-store";
import { closingTime } from "@/components/recruitment-time";
import type { InstructorProfile } from "@/components/instructor/profile";
import type { JobConditions } from "@/components/job-conditions";
import type { ChangeReview } from "@/components/member/condition-revision";
import { matchFixtures, type MatchFixture } from "./fixtures";
import { legacyRound, roundStatus, type MatchRound } from "./condition-round";
import { currentResult, confirmedSlot } from "./interview-result";
import {
  legacyInterview,
  reviseInterview,
  type StoredInterview,
} from "./interview-change";
import {
  changedFields,
  comparePair,
  conditionPair,
  jobFields,
  teacherFields,
} from "./condition-comparison";

/** API 연동 전 Figma의 변경 회차에 서버가 부여한 절대 시각을 재현한다. */
const revisedDeadline = Date.parse("2026-12-19T15:00:00+09:00");
/** 본인의 저장 요청으로 검증된 조건을 교체한다. */
type Edit =
  | { role: "owner"; before: JobConditions; after: JobConditions }
  | { role: "instructor"; before: InstructorProfile; after: InstructorProfile };
/** 관련 당사자와 구인 식별자로 제한한 추천, 도입 전 저장한 회차다. */
type Source = {
  match: MatchFixture;
  legacy: MatchRound;
  interview: StoredInterview;
};

/** 서버가 검토한 소개·안내만 변경 비교에 포함하고 과거 민감 문구는 숨긴다. */
function wordingChanges(edit: Edit) {
  const values =
    edit.role === "owner"
      ? [
          ["공고 제목", edit.before.title, edit.after.title],
          [
            "담당 수업·필수 조건",
            edit.before.description,
            edit.after.description,
          ],
          ["추가 안내", edit.before.note, edit.after.note],
        ]
      : [
          ["수업 소개", edit.before.scope, edit.after.scope],
          ["일정 추가 안내", edit.before.scheduleNote, edit.after.scheduleNote],
        ];
  /** 비어 있는 안내와 공개할 수 없는 안내를 구분한다. */
  const safe = (value: string) =>
    containsIdentifyingText(value) ? "비공개" : value || "없음";
  return values
    .filter(([, before, after]) => before !== after)
    .map(([label, before, after]) => ({
      label,
      before: safe(before),
      after: safe(after),
    }));
}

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
    matches.map(async (match) => {
      const [legacy, interview] = await Promise.all([
        legacyRound(match),
        legacyInterview(match),
      ]);
      return { match, legacy, interview };
    }),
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
  const interviewRows = [...rows, ...wordingChanges(edit)];
  const cancelled: string[] = [];
  const maintained: string[] = [];
  let ask = 0,
    end = 0;
  const deadlines = new Set<string>();
  const affected: string[] = [];
  const now = Date.now();
  for (const { match, legacy, interview } of sources) {
    const current = rounds[match.number] ?? legacy;
    const status = roundStatus(match, current, edit.role, now);
    if (status === "unmatched") continue;
    /** 검토만 하면 호출자가 미리보기를 버린다. 확정할 때만 전체 기록과 함께 저장한다. */
    const events = (interview: boolean, ended: boolean) => [
      ...(current.conditionEvents ?? []),
      {
        actor: edit.role,
        sentAt: new Date(now).toISOString(),
        interview,
        ended,
      },
    ];
    const pair = conditionPair(match, catalog);
    if (edit.role === "owner") pair.job = edit.after;
    else pair.teacher = edit.after;
    const close = closingTime(pair.job.deadline, pair.job.deadlineTime);
    const deadline = new Date(
      Number.isFinite(close)
        ? Math.min(revisedDeadline, close)
        : revisedDeadline,
    ).toISOString();
    if (status === "matched") {
      const state = current.interview ?? interview;
      // 이미 진행한 면접의 채용 결정이나 종료 이력은 이후 조건 편집으로 되돌리지 않는다.
      const slot = confirmedSlot(state);
      if (
        !interviewRows.length ||
        currentResult(state) ||
        (slot && Date.parse(slot.date + "T" + slot.time + ":00+09:00") <= now)
      )
        continue;
      const { conditions } = comparePair(pair);
      const next = reviseInterview(
        state,
        edit.role,
        interviewRows,
        conditions.comparison,
      );
      rounds[match.number] = {
        ...current,
        conditions,
        interview: next,
        conditionEvents: events(true, next.change?.mode === "ended"),
      };
      // 이름, 연락처, 주소 대신 상대방의 익명 번호와 공개 가능한 동네만 담는다.
      const label =
        edit.role === "owner"
          ? "TC-" + match.number
          : "AC-" + match.number + " · " + conditions.area;
      const list = next.change?.mode === "ended" ? cancelled : maintained;
      list.push(label);
      affected.push(
        JSON.stringify([match.number, state.revision, next.change?.mode]),
      );
      continue;
    }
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
    const other = edit.role === "owner" ? "instructor" : "owner";
    const intents = { ...current.intents };
    // 이미 거절한 사람의 확정 의사를 되살리지 않는다. 상대의 응답 여부는 미리보기에도 포함하지 않는다.
    if (intents[other] !== "decline") delete intents[other];
    rounds[match.number] = {
      revision: current.revision + 1,
      conditionEvents: events(false, ended),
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
  const content = {
    rows: cancelled.length || maintained.length ? interviewRows : rows,
    ask,
    end,
    cancelled,
    maintained,
    deadlines: [...deadlines].sort(),
  };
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
    throw new ChangeReviewRequired({
      ...plan.review,
      outdated: Boolean(token),
    });
  return plan.rounds;
}
