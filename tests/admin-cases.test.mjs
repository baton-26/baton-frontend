import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const hooks = registerHooks({
  /** 프로젝트의 경로 별칭과 확장자 없는 TypeScript 가져오기를 테스트에서 해석한다. */
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server")
      return {
        url: "data:text/javascript,export const connection=async()=>{}",
        shortCircuit: true,
      };
    if (specifier === "next/headers")
      return {
        url: "data:text/javascript,export const cookies=()=>({has:()=>false,get:()=>undefined})",
        shortCircuit: true,
      };
    if (specifier === "server-only")
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    const local =
      context.parentURL?.startsWith(root.href) &&
      !context.parentURL.includes("/node_modules/");
    if (local && specifier.startsWith("@/"))
      specifier = new URL(specifier.slice(2) + ".ts", root).href;
    if (local && /^\.\.?\//.test(specifier) && !specifier.endsWith(".ts"))
      specifier += ".ts";
    const result = nextResolve(specifier, context);
    return result.url.startsWith(root.href) && result.url.endsWith(".ts")
      ? { ...result, format: "module-typescript" }
      : result;
  },
});

const { resolveReview, recordOnBehalf, operate, operatorCases } =
  await import("../app/admin/matches/cases.ts");
const { requestConfirmation, respondToHiring, reviewStatus } =
  await import("../app/matches/_lib/hiring-review.ts");
hooks.deregister();
const slot = { id: "1", date: "2026-12-01", time: "13:00", enabled: true };
const now = Date.parse("2026-12-03T01:00:00Z");
const state = {
  revision: 2,
  stage: "confirmed",
  selection: "1",
  slots: [slot],
  consents: { owner: true, instructor: true },
};
const hiringReview = requestConfirmation(now, "close");
const disputed = respondToHiring({ ...state, hiringReview }, 2, "dispute", now);
test("유효한 운영자 세션 없이는 목록·제출 모두 거절한다", async () => {
  assert.deepEqual(await operatorCases(), []);
  assert.equal(
    await operate("482131", 2, () => assert.fail("저장할 수 없음")),
    false,
  );
});
test("대리 채용은 공고 종료 값을 받지 않고 강사의 확인을 기다린다", () => {
  const result = recordOnBehalf(
    state,
    "operator-main",
    { held: true, hiring: "hired", recruitment: "close" },
    now,
  );
  assert.equal(result.hiringReview.recruitment, "unchanged");
  assert.equal(reviewStatus(result.hiringReview, now), "pending");
  assert.equal(
    recordOnBehalf(
      result,
      "operator-main",
      { held: true, hiring: "not-hired" },
      now,
    ),
    null,
  );
});
test("양측 확인 및 근거가 필요하고 미처리 이의만 한 번 결정한다", () => {
  /** 검토 근거와 결과만 바꾸어 같은 이의 처리 규칙을 검사한다. */
  const resolve = (s, evidence, checked, outcome = "hired") =>
    resolveReview(s, "operator-main", outcome, evidence, checked, now);
  assert.equal(resolve({ ...state, hiringReview }, "근거", true), null);
  assert.equal(resolve(disputed, " ", true), null);
  assert.equal(resolve(disputed, "근거", false), null);
  assert.equal(resolve(disputed, "근거", true, "undecided"), null);
  for (const outcome of ["hired", "not-hired"]) {
    const saved = resolve(disputed, "확인 근거", true, outcome);
    assert.equal(saved.hiringReview.decision.outcome, outcome);
    assert.equal(saved.hiringReview.recruitment, "close");
    assert.equal(!!saved.hiringReview.confirmedAt, outcome === "hired");
    assert.deepEqual(saved.consents, {});
    assert.equal(resolve(saved, "중복", true), null);
  }
});
