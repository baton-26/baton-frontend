import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";

const { listFailures, scheduleRetry } = await memberModule("email-failures");
const admin = { id, role: "OPERATOR" };
const base = "/api/v1/admin/email-deliveries";
const failure = {
  id,
  kind: "SLOT_SELECT_REQUEST",
  errorCode: "RETRY_EXHAUSTED",
  attemptCount: 4,
  failedAt: "2026-12-26T18:42:00Z",
};

test("실패 목록은 허용 필드만 읽고 처리한 행의 커서로 다음 목록을 조회한다", async (t) => {
  const next = id.slice(0, -1) + "2";
  const calls = requests(
    t,
    Response.json({
      items: [{ ...failure, receiver: "internal", body: "internal" }],
      nextCursor: id,
    }),
    new Response(null, { status: 202 }),
    Response.json({
      items: [{ ...failure, id: next, attemptCount: 5 }],
      nextCursor: null,
    }),
  );
  const page = await listFailures(admin, signal);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].url, base + "/failures");
  assert.doesNotMatch(JSON.stringify(page), /internal/);
  assert.ok(page.items[0].retryable);
  assert.equal(await scheduleRetry(admin, page.items[0], signal), undefined);
  assert.deepEqual(calls[1], {
    url: base + "/" + id + "/retry",
    method: "POST",
    body: { attemptCount: 4 },
  });
  const more = await listFailures(admin, signal, { ...page, items: [] });
  assert.equal(calls[2].url, base + "/failures?cursor=" + id);
  assert.equal(more.items[0].id, next);
  assert.ok(more.items[0].retryable);
});

test("영구 거부·접수 불명·알 수 없는 분류와 잘못된 시도 횟수는 재발송하지 않는다", async (t) => {
  const items = [
    { errorCode: "SMTP_REJECTED" },
    { errorCode: "ACCEPTANCE_UNKNOWN" },
    { errorCode: "UNCLASSIFIED" },
    { errorCode: "internal" },
    { kind: "internal" },
    { kind: "__proto__" },
    { attemptCount: 0 },
  ].map((patch, i) => ({ ...failure, ...patch, id: id.slice(0, -1) + i }));
  const calls = requests(t, Response.json({ items, nextCursor: null }));
  const page = await listFailures(admin, signal);
  assert.equal(page.items.length, items.length);
  assert.doesNotMatch(JSON.stringify(page), /internal|__proto__/);
  for (const item of page.items) {
    assert.equal(item.retryable, false);
    await assert.rejects(scheduleRetry(admin, item, signal), {
      code: "RETRY_NOT_ALLOWED",
    });
  }
  assert.equal(calls.length, 1);
});

test("원장과 강사, 유효하지 않은 식별자와 시도 횟수로는 요청하지 않는다", async (t) => {
  const calls = requests(t);
  const item = { id, retryable: true, attemptCount: 4 };
  for (const role of ["OWNER", "INSTRUCTOR"]) {
    const member = { id, role };
    await assert.rejects(listFailures(member, signal), { status: 403 });
    await assert.rejects(scheduleRetry(member, item, signal), { status: 403 });
  }
  await assert.rejects(
    scheduleRetry(admin, { ...item, id: "../invalid" }, signal),
  );
  await assert.rejects(
    scheduleRetry(admin, { ...item, attemptCount: 0 }, signal),
  );
  assert.equal(calls.length, 0);
});

test("상태 충돌 시 재예약하지 않고 202 외의 성공 응답도 접수로 처리하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json(
      { status: 409, code: "STATE_CONFLICT", detail: "확인 필요" },
      { status: 409 },
    ),
    new Response(null, { status: 204 }),
  );
  const item = { id, attemptCount: 5, retryable: true };
  await assert.rejects(scheduleRetry(admin, item, signal), { status: 409 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.attemptCount, 5);
  await assert.rejects(scheduleRetry(admin, item, signal), {
    code: "INVALID_RESPONSE",
  });
  assert.equal(calls.length, 2);
});
