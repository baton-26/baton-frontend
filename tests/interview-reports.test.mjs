import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, id, requests, signal } from "./member-api.mjs";

const { reportTargets } = await memberModule("interviews");
const { appendPage } = await memberModule("member-data");
const { submitReport } = await memberModule("safety");
const member = { id, role: "INSTRUCTOR" };
const current = {
  caseId: id,
  roundId: "22222222-2222-4222-8222-222222222222",
  matchNo: 482131,
  matchedAt: "2026-10-01T19:00:00Z",
};
const past = {
  ...current,
  roundId: "33333333-3333-4333-8333-333333333333",
  matchedAt: "2026-09-02T02:30:00Z",
};
/** 조회에 허용된 회원 정보와 신고 회차가 섞이지 않는지 확인할 페이지 응답이다. */
function page(items, nextCursor = null) {
  return Response.json({ items, nextCursor });
}
test("같은 매칭의 이전 회차를 별도로 유지하고 선택한 ID 쌍만 신고한다", async (t) => {
  const calls = requests(
    t,
    page([current], current.roundId),
    page([current, past]),
    Response.json({ reportNo: "RPT-2026-0034" }),
  );
  const first = await reportTargets(member, signal);
  const next = await reportTargets(member, signal, first.nextCursor);
  const all = appendPage(first, next);
  assert.deepEqual(
    all.items.map((x) => x.id),
    [current.roundId, past.roundId],
  );
  assert.equal(all.items[0].matchedAt, "2026-10-02 04:00");
  assert.equal(all.nextCursor, null);
  assert.deepEqual(
    calls.map((x) => x.url),
    [
      "/api/v1/interviews/report-targets",
      "/api/v1/interviews/report-targets?cursor=" + current.roundId,
    ],
  );
  const selected = all.items[1];
  await submitReport(
    member,
    {
      caseId: selected.caseId,
      roundId: selected.id,
      requestId: "44444444-4444-4444-8444-444444444444",
      category: "OTHER",
      reportType: "NO_SHOW",
      reason: "면접 불참",
    },
    signal,
  );
  assert.equal(calls[2].url, "/api/v1/reports");
  assert.equal(calls[2].body.caseId, past.caseId);
  assert.equal(calls[2].body.roundId, past.roundId);
});
test("원장 이력은 익명 번호와 성사 시각 및 회차 식별자만 유지한다", async (t) => {
  requests(
    t,
    page([
      { ...past, venue: "비공개", contact: "비공개", closedReason: "비공개" },
    ]),
  );
  const result = await reportTargets({ ...member, role: "OWNER" }, signal);
  assert.deepEqual(result.items, [
    {
      caseId: id,
      id: past.roundId,
      matchNo: 482131,
      matchedAt: "2026-09-02 11:30",
    },
  ]);
});
test("회차 ID나 성사 시각을 임의로 보충하지 않고 반복 커서를 거절한다", async (t) => {
  const invalid = [
    { roundId: null },
    { caseId: 482131 },
    { matchedAt: "" },
    { matchedAt: "not a date" },
    { matchNo: 12 },
  ];
  requests(
    t,
    ...invalid.map((fields) => page([{ ...current, ...fields }])),
    page([past], current.roundId),
  );
  for (const fields of invalid)
    await assert.rejects(
      reportTargets(member, signal),
      { code: "INVALID_RESPONSE" },
      JSON.stringify(fields),
    );
  await assert.rejects(reportTargets(member, signal, current.roundId), {
    code: "INVALID_RESPONSE",
  });
});
test("일반 회원의 빈 이력은 정상 처리하고 운영자 요청은 보내지 않는다", async (t) => {
  const calls = requests(t, page([]));
  assert.deepEqual(await reportTargets(member, signal), {
    items: [],
    nextCursor: null,
  });
  assert.throws(
    () => reportTargets({ ...member, role: "OPERATOR" }, signal),
    TypeError,
  );
  assert.equal(calls.length, 1);
});
