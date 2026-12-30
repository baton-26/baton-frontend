import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("operator-work-items"),
  user = { id, role: "OPERATOR" };
const entries = [
  ["REPORT", "REPORT_DETAIL", "RPT-2026-0001"],
  ["VERIFICATION", "VERIFICATION_DETAIL", null],
  ["EMAIL_FAILURE", "FAILED_EMAILS", null],
  ["SCHEDULE_DELAYED", "MATCH_DETAIL", "482131"],
  ["RECOMMENDATION_WAITING", "JOB_DETAIL", "1048"],
  ["HIRING_DISPUTE", "HIRING_DISPUTES", "482131"],
];
const items = entries.map(([type, destination, number], index) => ({
  type,
  destination,
  id,
  number,
  waitingSince: "2026-12-29T02:00:00Z",
  urgentAt: "2026-12-29T03:00:00Z",
  urgent: index === 0,
  elapsedMinutes: 71,
  errorCode: type === "EMAIL_FAILURE" ? "RETRY_EXHAUSTED" : null,
  raw: "비공개",
}));
const countsByType = Object.fromEntries(
  items.map((row) => [
    row.type,
    { totalCount: 1, urgentCount: row.urgent ? 1 : 0 },
  ]),
);
const overview = {
  items,
  nextCursor: null,
  countsByType,
  totalCount: 6,
  urgentCount: 1,
};

test("목록에는 여섯 업무의 서버 순서와 건수만 유지하고 상세나 원문을 요청하지 않는다", async (t) => {
  const calls = requests(t, Response.json(overview));
  const page = await api.workItems(user, new URLSearchParams(), signal);
  assert.deepEqual(
    calls.map((c) => c.url),
    ["/api/v1/admin/work-items"],
  );
  assert.equal(page.urgent, 1);
  assert.equal(page.byType.length, 6);
  assert.equal(page.total, 6);
  assert.equal(page.items[1].urgent, false);
  assert.equal(page.items[2].reason, "자동 재시도 한도 소진");
  assert.deepEqual(
    page.items.map((i) => i.number),
    ["RPT-2026-0001", null, null, "매칭 482131", "BT-1048", "매칭 482131"],
  );
  assert.doesNotMatch(JSON.stringify(page), /비공개/);
});

test("공고 표시 번호에서 접두어를 제거하고 일반 업무와 같은 검색 조건의 커서만 보낸다", async (t) => {
  const calls = requests(
    t,
    Response.json({ ...overview, items: items.slice(0, 1), nextCursor: "a=b" }),
    Response.json(overview),
  );
  const query = new URLSearchParams({
    type: "RECOMMENDATION_WAITING",
    urgent: "false",
    q: " BT-1048 ",
    cursor: "ignored",
    other: "ignored",
  });
  const first = await api.workItems(user, query, signal);
  assert.equal(first.total, 6);
  const page = await api.workItems(user, query, signal, first.nextCursor);
  assert.equal(
    calls[0].url,
    "/api/v1/admin/work-items?type=RECOMMENDATION_WAITING&urgent=false&q=1048",
  );
  assert.equal(calls[1].url, calls[0].url + "&cursor=a%3Db");
  assert.equal(api.mergeWork(first.items, page.items).length, 6);
});

test("권한과 검색 범위를 검사하고 다른 유형의 처리 경로나 반복 커서를 거부한다", async (t) => {
  const calls = requests(
    t,
    Response.json({
      ...overview,
      items: [{ ...items[0], destination: "JOB_DETAIL" }],
    }),
    Response.json({ ...overview, nextCursor: "x" }),
  );
  const query = new URLSearchParams();
  await assert.rejects(
    api.workItems({ ...user, role: "OWNER" }, query, signal),
    { status: 403 },
  );
  for (const bad of [
    { type: "MISSING" },
    { urgent: "yes" },
    { q: "가".repeat(65) },
  ])
    await assert.rejects(api.workItems(user, new URLSearchParams(bad), signal));
  assert.equal(calls.length, 0);
  await assert.rejects(api.workItems(user, query, signal));
  await assert.rejects(api.workItems(user, query, signal, "x"));
  assert.equal(calls.length, 2);
});

test("대상 목록의 다음 페이지에서 정확한 ID를 찾고 이미 처리된 업무나 순환 커서는 중단한다", async () => {
  const calls = [];
  const row = await api.selectedRow(id, async (cursor) => {
    calls.push(cursor);
    return cursor
      ? { items: [{ id }], nextCursor: "more" }
      : { items: [{ id: "other" }], nextCursor: "second" };
  });
  assert.equal(row.id, id);
  assert.deepEqual(calls, [undefined, "second"]);
  await assert.rejects(
    api.selectedRow(id, async () => ({
      items: [{ id: "other" }],
      nextCursor: null,
    })),
    { status: 404 },
  );
  await assert.rejects(
    api.selectedRow(id, async () => ({ items: [], nextCursor: "same" })),
  );
});

test("발송 실패 원문은 표준 안내로 대체하고 잘못된 긴급 건수는 표시하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({
      ...overview,
      items: [{ ...items[2], errorCode: "원문 제외" }],
    }),
    Response.json({ ...overview, urgentCount: 7 }),
  );
  const query = new URLSearchParams({ urgent: "true", q: "매칭 482131" });
  const page = await api.workItems(user, query, signal);
  assert.equal(calls[0].url, "/api/v1/admin/work-items?urgent=true&q=482131");
  assert.equal(page.items[0].reason, "원인 확인 필요");
  assert.doesNotMatch(JSON.stringify(page), /원문 제외/);
  await assert.rejects(api.workItems(user, query, signal), {
    code: "INVALID_RESPONSE",
  });
});
