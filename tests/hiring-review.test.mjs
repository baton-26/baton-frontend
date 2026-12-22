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
        url: "data:text/javascript,export const cookies=()=>({has:()=>false})",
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

const { recordResult, resultStatus, interviewEndsAt } =
  await import("../app/matches/_lib/interview-result.ts");
const { respondToHiring } =
  await import("../app/matches/_lib/hiring-review.ts");
const { hasDisclosure } =
  await import("../app/matches/_lib/interview-change.ts");
const { disclosureView } =
  await import("../app/matches/_lib/interview-access.ts");
hooks.deregister();
const slot = { id: "slot-1", date: "2026-12-01", time: "12:00", enabled: true };
const now = interviewEndsAt(slot);
const initial = {
  revision: 5,
  stage: "confirmed",
  slots: [slot],
  selection: slot.id,
  consents: { owner: true, instructor: true },
  previousVenue: "공개했던 장소",
};
const decision = { held: true, hiring: "hired", recruitment: "close" };
const pending = recordResult(initial, 5, decision, "owner-main", now);
const deadline = Date.parse(pending.hiringReview.dueAt);
test("종료 전, 이전 버전, 잘못된 모집 선택, 중복 채용은 거절한다", () => {
  assert.equal(recordResult(initial, 5, decision, "owner-main", now - 1), null);
  assert.equal(recordResult(initial, 4, decision, "owner-main", now), null);
  assert.equal(
    recordResult(
      initial,
      5,
      { ...decision, recruitment: "invalid" },
      "owner-main",
      now,
    ),
    null,
  );
  assert.equal(pending.hiringReview.recruitment, "close");
  assert.equal(recordResult(pending, 5, decision, "owner-main", now), null);
});
test("기한 직전 강사 확인과 기한 자동 확정은 유효한 동의를 유지한다", () => {
  assert.equal(resultStatus(pending, deadline - 1), "pending");
  assert.equal(resultStatus(pending, deadline), "hired");
  assert.equal(respondToHiring(pending, 5, "dispute", deadline), null);
  const yes = respondToHiring(pending, 5, "confirm", deadline - 1);
  assert.equal(resultStatus(yes, deadline - 1), "hired");
  assert.equal(hasDisclosure(yes), true);
  assert.equal(respondToHiring(yes, 5, "dispute", deadline - 1), null);
});
test("이의 제기 시 양측에 연락처·이전 장소를 보내지 않고 재확정 후에도 공개하지 않는다", () => {
  assert.equal(respondToHiring(pending, 5, "other", now), null);
  assert.equal(respondToHiring(pending, 4, "confirm", now), null);
  const disputed = respondToHiring(pending, 5, "dispute", now);
  assert.deepEqual(disputed.consents, {});
  assert.equal(resultStatus(disputed, deadline + 1), "disputed");
  assert.equal(respondToHiring(disputed, 5, "confirm", now), null);
  for (const outcome of ["hired", "not-hired"]) {
    const final = {
      ...disputed,
      hiringReview: {
        ...disputed.hiringReview,
        decision: { outcome, evidence: "비공개 검토 근거" },
      },
    };
    assert.equal(resultStatus(final, deadline + 1), outcome);
    for (const state of [disputed, final]) {
      for (const role of ["owner", "instructor"]) {
        const view = disclosureView(state, role, "instructor-main");
        assert.equal(view.contact, null);
        assert.equal(view.previousVenue, undefined);
        assert.doesNotMatch(JSON.stringify(view), /비공개 검토 근거/);
      }
    }
  }
});
test("보류 후 최종 미채용, 미진행 종료 및 새 일정은 확인을 요청하지 않는다", () => {
  const later = recordResult(
    initial,
    5,
    { held: true, hiring: "undecided" },
    "owner-main",
    now,
  );
  assert.equal(
    recordResult(
      later,
      5,
      { held: false, next: "close", reason: "absent" },
      "owner-main",
      now,
    ),
    null,
  );
  const no = recordResult(
    later,
    5,
    { held: true, hiring: "not-hired" },
    "owner-main",
    now,
  );
  assert.equal(resultStatus(no, now), "not-hired");
  assert.equal(hasDisclosure(no), false);
  for (const next of ["close", "reschedule"]) {
    const value = recordResult(
      initial,
      5,
      { held: false, next, reason: "absent" },
      "owner-main",
      now,
    );
    assert.equal(value.hiringReview, undefined);
    assert.equal(
      resultStatus(value, now),
      next === "close" ? "not-held" : undefined,
    );
    assert.equal(hasDisclosure(value), false);
  }
});
