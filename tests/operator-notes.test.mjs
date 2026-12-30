import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("operator-notes"),
  notifications = await memberModule("notifications");
const user = { id, role: "OPERATOR" },
  owner = { id, role: "OWNER" },
  subject = { kind: "jobRequestId", id },
  receipt = { id, occurredAt: "2026-12-29T05:00:00Z" };
test("안내와 메모는 별도 경로에 한 대상만 전송하고 동일한 본문만 요청 번호를 재사용한다", async (t) => {
  const calls = requests(
    t,
    ...[1, 2].map(() => Response.json(receipt, { status: 201 })),
  );
  const first = api.prepareNote(" 공고 안내 ");
  assert.deepEqual(api.prepareNote("공고 안내", first), first);
  const other = api.prepareNote("내부 메모", first);
  assert.notEqual(first.requestId, other.requestId);
  await api.writeNote(user, subject, false, first, signal);
  await api.writeNote(user, { kind: "caseId", id }, true, other, signal);
  assert.deepEqual(
    calls.map((c) => [c.url, c.body]),
    [
      ["/api/v1/admin/notices", { jobRequestId: id, ...first }],
      ["/api/v1/admin/internal-memos", { caseId: id, ...other }],
    ],
  );
});
test("운영 기록 입력 제한과 알림 이동의 대상별 권한을 확인한다", () => {
  for (const value of [" ", "\u200b", "<b>", "내용\u0001", "가".repeat(1001)])
    assert.ok(api.noteError(value));
  assert.equal(api.noteError("가".repeat(1000)), undefined);
  const dest = { screen: "JOB_NOTICES", resourceId: id };
  assert.equal(
    notifications.destination(owner, dest),
    "/notifications/notices?jobRequestId=" + id,
  );
  assert.equal(
    notifications.destination({ ...owner, role: "INSTRUCTOR" }, dest),
    null,
  );
  assert.equal(
    notifications.destination(owner, { ...dest, screen: "MATCH_NOTICES" }),
    "/notifications/notices?caseId=" + id,
  );
  assert.equal(
    api.noticeSubject(new URLSearchParams({ jobRequestId: id, caseId: id })),
    null,
  );
});
test("다른 매칭의 메시지와 잘못된 수신 범위를 표시하지 않는다", async (t) => {
  const message = {
    ...receipt,
    jobRequestId: id,
    caseId: null,
    message: "안내",
    internal: "내부",
  };
  const calls = requests(
    t,
    Response.json({ items: [message], nextCursor: null }),
    Response.json({ items: [message], nextCursor: null }),
  );
  const data = await api.receivedNotices(owner, subject, signal);
  assert.equal(calls[0].url, "/api/v1/operator-notices?jobRequestId=" + id);
  assert.doesNotMatch(JSON.stringify(data), /내부/);
  await assert.rejects(
    api.receivedNotices(owner, { kind: "caseId", id }, signal),
  );
  await assert.rejects(api.receivedNotices(user, subject, signal));
  assert.equal(calls.length, 2);
});
