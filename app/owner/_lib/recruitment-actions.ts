"use server";
import { currentBoardSession } from "@/app/jobs/_lib/board-server";
import {
  changeSources,
  confirmedRounds,
  planChanges,
  ChangeReviewRequired,
} from "@/app/matches/_lib/condition-changes";
import { matchFixtures } from "@/app/matches/_lib/fixtures";
import { readCatalog } from "@/app/jobs/_lib/recruitment-store";
import { isOwnerJobId } from "@/components/job-identifiers";
import { ownerRecruitments } from "./owner-recruitments";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  allRecruitments,
  recruitmentExamples,
  saveCatalog,
  type StoredRecruitment,
} from "@/app/jobs/_lib/recruitment-store";
import { reservePublicNumber } from "@/app/jobs/_lib/preview-store";
import { type JobConditions } from "@/components/job-conditions";
import {
  effectiveState,
  type RecruitmentResult,
  type RecruitmentState,
} from "@/components/recruitment";
import { changeWorkspace, recruitmentAccess } from "./academy-store";
import { canonicalJob, jobFieldErrors } from "./job-validation";

/** 편집을 시작한 학원과 버전을 포함해야 다른 탭의 저장을 덮어쓰지 않는다. */
type JobWrite = {
  contextId: string;
  academyId: string;
  id?: string;
  version?: number;
  legacyState?: RecruitmentState;
  requestKey: string;
  job: JobConditions;
  draft: boolean;
  confirmation?: string;
};
/** 실패 사유를 폼 상단에 전달할 수 있는 업무 오류다. */
class JobConflict extends Error {}
/** UI에서 필드 오류를 다시 수정할 수 있게 반환한다. */
function problem(form: string): RecruitmentResult {
  return { ok: false, errors: { form } };
}
/** 저장이 끝난 뒤 현재 화면·다른 역할의 목록과 상세를 다시 읽게 한다. */
function refreshJobs() {
  revalidatePath("/owner", "layout");
  revalidatePath("/jobs", "layout");
  revalidatePath("/matches", "layout");
  revalidatePath("/proposals");
  revalidatePath("/instructor");
}
/** 본인의 공고와 원장용 공용 예시만 변경할 수 있다. */
function canManage(row: StoredRecruitment, key: string, owner: boolean) {
  return row.scope === key || (row.scope === "example" && owner);
}

/** 검토를 누른 순간 서버에서 자유 입력을 검사하며 조회·렌더링에서는 저장하지 않는다. */
export async function reviewRecruitment(
  input: JobConditions,
  academyId: string,
  draft = false,
  id?: string,
  legacyClosed = false,
): Promise<Record<string, string>> {
  try {
    const access = await recruitmentAccess();
    const { workspace } = access;
    if (!workspace.academies.some((a) => a.id === academyId))
      return { academy: "공고를 등록할 학원을 선택해 주세요." };
    const existing = id
      ? (await ownerRecruitments(access)).jobs.find((j) => j.id === id)
      : undefined;
    return jobFieldErrors(
      canonicalJob(input),
      workspace.academies,
      draft,
      existing
        ? effectiveState(existing, Date.now()) === "closed"
        : legacyClosed,
    );
  } catch {
    return { form: "입력 내용을 확인하지 못했어요. 다시 시도해 주세요." };
  }
}

/** 확인창을 열 때만 현재 원장의 공고와 검증된 새 조건으로 변경 영향을 읽는다. */
export async function previewRecruitmentChange(
  id: string,
  input: JobConditions,
) {
  const session = await currentBoardSession();
  if (session.role !== "owner") return null;
  const sources = await changeSources("owner", session.accountId, id);
  if (!sources.length) return null;
  const [catalog, seeds, access] = await Promise.all([
    readCatalog(),
    recruitmentExamples(),
    recruitmentAccess(),
  ]);
  const previous = catalog.records[id] ?? seeds.find((row) => row.id === id);
  if (
    !previous ||
    previous.academyId !== access.workspace.selectedId ||
    !canManage(previous, access.key ?? "", true)
  )
    return null;
  const job = canonicalJob(input);
  if (
    Object.keys(
      jobFieldErrors(
        job,
        access.workspace.academies,
        false,
        effectiveState(previous, Date.now()) === "closed",
      ),
    ).length
  )
    return null;
  return planChanges(catalog, sources, {
    role: "owner",
    before: previous.job,
    after: job,
  }).review;
}

/** 신규 구인·초안·기존 조건 수정을 같은 소유권 및 중복 제출 검사 아래 저장한다. */
export async function saveRecruitment(
  input: JobWrite,
): Promise<RecruitmentResult> {
  try {
    const access = await recruitmentAccess(true);
    const { workspace, signedOwner, key } = access;
    const school = workspace.academies.find((a) => a.id === input.academyId);
    if (!key || !school || workspace.selectedId !== input.contextId)
      return problem("선택한 학원이 변경됐어요. 현재 학원을 확인해 주세요.");
    if (
      !input.draft &&
      (!input.id || input.version === -1 || input.id.startsWith("draft-")) &&
      school.status !== "approved"
    )
      return problem("선택한 학원의 인증이 완료된 뒤 모집을 시작할 수 있어요.");
    if (!input.draft && input.job.board && !signedOwner)
      return problem("게시판에 공개하려면 원장 예시 계정으로 로그인해 주세요.");
    if (
      (input.id !== undefined && !isOwnerJobId(input.id)) ||
      !/^[a-f0-9]{32}$/.test(input.requestKey)
    )
      return problem("저장 요청을 다시 시도해 주세요.");
    const nonce = createHash("sha256")
      .update(key + ":" + input.requestKey)
      .digest("hex")
      .slice(0, 32);
    const session = await currentBoardSession();
    const bound =
      input.id && matchFixtures.find((match) => match.jobId === input.id);
    if (bound && input.version !== -1 && bound.owner !== session.accountId)
      return problem("이 공고를 관리할 수 있는 원장 계정이 필요해요.");
    const sources =
      !input.draft &&
      input.id &&
      input.version !== -1 &&
      session.role === "owner"
        ? await changeSources("owner", session.accountId, input.id)
        : [];
    const { records, seeds } = await allRecruitments();
    // 재시도는 처음 확정된 결과를 반환하고, 오래된 초안이나 권한 없는 요청에는 새 번호를 발급하지 않는다.
    const retry = Object.values(records).find(
      (row) => row.lastRequest === nonce && canManage(row, key, signedOwner),
    );
    if (retry) return { ok: true, id: retry.id, version: retry.version };
    const existing =
      input.id && input.version !== -1
        ? (records[input.id] ?? seeds.find((row) => row.id === input.id))
        : undefined;
    if (
      input.id &&
      input.version !== -1 &&
      (!existing ||
        !canManage(existing, key, signedOwner) ||
        existing.version !== input.version)
    )
      return problem(
        "공고가 변경됐거나 수정 권한이 없어요. 최신 내용을 확인해 주세요.",
      );
    const legacyState =
      input.version === -1 &&
      (input.legacyState === "paused" || input.legacyState === "closed")
        ? input.legacyState
        : "open";
    const job = canonicalJob(input.job);
    const errors = jobFieldErrors(
      job,
      workspace.academies,
      input.draft,
      existing
        ? effectiveState(existing, Date.now()) === "closed"
        : legacyState === "closed",
    );
    if (Object.keys(errors).length) return { ok: false, errors };
    // 이미 발행한 공고는 기존 번호를 쓴다. 초안은 실제 모집 시작 때만 공개 번호를 발급한다.
    const publishing =
      !input.draft &&
      (!input.id || input.id.startsWith("draft-") || input.version === -1);
    const target = publishing
      ? signedOwner
        ? await reservePublicNumber(nonce)
        : "local-" + nonce
      : input.version === -1
        ? "draft-" + nonce
        : (input.id ?? "draft-" + nonce);
    const saved = await saveCatalog((before) => {
      const committed = before.records[target];
      if (
        committed?.lastRequest === nonce &&
        canManage(committed, key, signedOwner)
      )
        return before;
      const previous =
        input.id && input.version !== -1
          ? (before.records[input.id] ?? seeds.find((s) => s.id === input.id))
          : undefined;
      if (input.id && input.version !== -1 && !previous)
        throw new JobConflict("이미 변경된 공고예요. 다시 열어 주세요.");
      if (
        previous &&
        (!canManage(previous, key, signedOwner) ||
          previous.version !== input.version)
      )
        throw new JobConflict(
          "공고가 변경됐거나 수정 권한이 없어요. 최신 내용을 확인해 주세요.",
        );
      if (
        previous &&
        previous.state !== "draft" &&
        (previous.academyId !== school.id || input.draft)
      )
        throw new JobConflict(
          "이 공고의 현재 모집 상태에서는 변경할 수 없어요.",
        );
      if (committed && committed.id !== previous?.id)
        throw new JobConflict(
          "이미 처리된 모집 요청이에요. 내 구인을 확인해 주세요.",
        );
      const record: StoredRecruitment = {
        id: target,
        scope: previous?.scope ?? key,
        academyId: school.id,
        job,
        state: input.draft
          ? "draft"
          : previous && previous.state !== "draft"
            ? effectiveState(previous, Date.now())
            : legacyState,
        version: (previous?.version ?? 0) + 1,
        publishedAt:
          previous?.publishedAt ||
          (!input.draft ? new Date().toISOString() : ""),
        ongoing: previous?.ongoing ?? 0,
        result: previous?.result,
        lastRequest: nonce,
      };
      const records = { ...before.records, [target]: record };
      if (previous?.state === "draft" && previous.id !== target)
        delete records[previous.id];
      const rounds =
        previous && previous.state !== "draft"
          ? confirmedRounds(
              before,
              sources,
              { role: "owner", before: previous.job, after: job },
              input.confirmation,
            )
          : before.rounds;
      return { ...before, records, rounds };
    });
    if (!input.draft && input.contextId !== school.id)
      await changeWorkspace((current) =>
        current.selectedId === input.contextId
          ? { ...current, selectedId: school.id }
          : current,
      );
    refreshJobs();
    return { ok: true, id: target, version: saved.records[target].version };
  } catch (e) {
    if (e instanceof ChangeReviewRequired)
      return { ok: false, errors: {}, review: e.review };
    return problem(
      e instanceof JobConflict
        ? e.message
        : "구인을 저장하지 못했어요. 입력한 내용으로 다시 시도해 주세요.",
    );
  }
}

/** 확인 버튼에서만 중지·재개·종료를 적용한다. 기존 추천과 면접 정보는 유지한다. */
export async function changeRecruitment(
  id: string,
  version: number,
  academyId: string,
  next: Exclude<RecruitmentState, "draft">,
): Promise<RecruitmentResult> {
  try {
    const { key, signedOwner, workspace } = await recruitmentAccess(true);
    const school = workspace.academies.find((a) => a.id === academyId);
    if (!key || !school || workspace.selectedId !== academyId)
      return problem("현재 선택한 학원을 다시 확인해 주세요.");
    if (next === "open" && school.status !== "approved")
      return problem("학원 인증이 완료된 뒤 모집을 재개할 수 있어요.");
    const seeds = await recruitmentExamples();
    const saved = await saveCatalog((before) => {
      const previous = before.records[id] ?? seeds.find((s) => s.id === id);
      if (
        !previous ||
        !canManage(previous, key, signedOwner) ||
        previous.academyId !== academyId
      )
        throw new JobConflict("이 공고를 관리할 수 있는 원장 계정이 필요해요.");
      const current = effectiveState(previous, Date.now());
      if (
        previous.version !== version ||
        current === "closed" ||
        current === "draft" ||
        !(
          next === "closed" ||
          (current === "paused" && next === "open") ||
          (current === "open" && next === "paused")
        )
      )
        throw new JobConflict(
          "현재 모집 상태가 변경됐어요. 최신 상태를 확인해 주세요.",
        );
      return {
        ...before,
        records: {
          ...before.records,
          [id]: { ...previous, state: next, version: version + 1 },
        },
      };
    });
    refreshJobs();
    return { ok: true, id, version: saved.records[id].version };
  } catch (e) {
    return problem(
      e instanceof JobConflict
        ? e.message
        : "모집 상태를 변경하지 못했어요. 다시 시도해 주세요.",
    );
  }
}
