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

const { noticesFromCatalog } =
  await import("../app/notifications/_lib/notice-feed.ts");
const { safetyView } = await import("../app/account/safety.ts");
hooks.deregister();
const owner = { role: "owner", accountId: "owner-main" };
const teacher = { role: "instructor", accountId: "instructor-main" };
const now = Date.parse("2026-12-03T10:00:00Z");
const review = {
  dueAt: new Date(now + 86400000).toISOString(),
  recruitment: "keep",
};
/** 추천 회차에는 실제 알림에 섞여서는 안 되는 가상 담당자와 운영 근거를 포함한다. */
async function feed(member, hiringReview, at = now) {
  const interview = {
    stage: "confirmed",
    revision: 2,
    slots: [],
    consents: {},
    hiringReview,
    results: [
      {
        reportedAt: new Date(now).toISOString(),
        scheduleVersion: 1,
        decision: { held: true, hiring: "hired" },
        reportedBy: "비공개 기록자",
      },
    ],
  };
  const catalog = {
    records: {},
    revision: 1,
    rounds: {
      482131: {
        revision: 1,
        intents: { owner: "want", instructor: "want" },
        interview,
      },
    },
  };
  return (await noticesFromCatalog(member, catalog, at)).filter((row) =>
    row.id.startsWith("hiring-"),
  );
}
test("채용 요청과 이의 알림의 수신자, 상태와 이동 주소는 실제 참여자에만 연결한다", async () => {
  const [request] = await feed(teacher, review);
  assert.equal(request.href, "/matches/482131/result");
  assert.match(request.summary, /AC-482131/);
  assert.deepEqual(await feed(owner, review), []);
  assert.deepEqual(
    await feed({ ...teacher, accountId: "instructor-time" }, review),
    [],
  );
  const disputed = { ...review, disputedAt: new Date(now).toISOString() };
  assert.deepEqual(await feed(teacher, disputed, now + 90000000), []);
  const [alert] = await feed(owner, disputed, now + 90000000);
  assert.match(alert.summary, /TC-482131.*정보 공개 종료/);
  assert.equal(alert.href, request.href);
});
test("확정 알림에 운영 근거, 작성자 또는 요청 내용이 포함되지 않는다", async () => {
  const at = new Date(now).toISOString();
  const resolved = {
    ...review,
    disputedAt: at,
    decision: {
      reviewedAt: at,
      outcome: "not-hired",
      evidence: "내부 검토 정보",
      reviewedBy: "담당자",
    },
  };
  for (const member of [owner, teacher]) {
    const rows = await feed(member, resolved);
    assert.ok(rows.some((row) => row.title.includes("미채용")));
    assert.doesNotMatch(
      JSON.stringify(rows),
      /내부 검토 정보|담당자|비공개 기록자/,
    );
    const [expired] = await feed(member, review, now + 86400000);
    assert.equal(expired.sentAt, review.dueAt);
  }
});
test("차단 해제 후 신고 목록은 익명 요약만 남긴다", () => {
  const view = safetyView(teacher, {
    unblocked: true,
    reports: [
      {
        id: "RPT-0001",
        target: "AC-482131",
        status: "접수",
        category: "공고 내용",
        reason: "신고 원문",
        requestId: "제출 키",
      },
    ],
  });
  assert.equal(view.blocked, null);
  assert.equal(view.reports[0].status, "접수");
  assert.doesNotMatch(JSON.stringify(view), /신고 원문|제출 키/);
  assert.match(safetyView(owner, {}).blocked, /^TC-/);
});
