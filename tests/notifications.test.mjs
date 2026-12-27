import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, id, signal, requests } from "./member-api.mjs";
const api = await memberModule("notifications"),
  user = { id, role: "INSTRUCTOR" },
  owner = { id, role: "OWNER" };
const notice = {
  id,
  category: "INTERVIEW",
  title: "면접",
  summary: "시간 확인",
  createdAt: "2030-12-03T05:00:00Z",
  readAt: null,
};

test("필터와 커서를 전달하고 조회만으로는 읽지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({ items: [notice], nextCursor: "a=b" }),
    Response.json({ items: [notice], nextCursor: null }),
    Response.json({ unreadCount: 12 }),
  );
  const first = await api.inbox(user, signal, "interview");
  assert.equal(first.items[0].read, false);
  const next = await api.inbox(user, signal, "interview", first);
  assert.equal(next.items.length, 1);
  assert.equal(await api.unreadCount(user, signal), 12);
  assert.deepEqual(
    calls.map((x) => x.url),
    [
      "/api/v1/notifications?filter=INTERVIEW",
      "/api/v1/notifications?filter=INTERVIEW&cursor=a%3Db",
      "/api/v1/notifications/unread-count",
    ],
  );
  assert.ok(calls.every((x) => x.method === "GET"));
  assert.equal(api.tabOf(["account"]), "all");
});
test("개별 읽음은 서버가 지정한 목적지, 전체 읽음은 본문 없는 204를 처리한다", async (t) => {
  const calls = requests(
    t,
    Response.json({
      id,
      readAt: notice.createdAt,
      destination: { screen: "RECOMMENDATION", resourceId: id },
    }),
    new Response(null, { status: 204 }),
  );
  assert.equal(await api.readNotice(user, id, signal), "/matches/" + id);
  await api.readAll(user, signal);
  assert.deepEqual(
    calls.map((x) => x.url),
    ["/api/v1/notifications/" + id + "/read", "/api/v1/notifications/read-all"],
  );
  assert.ok(calls.every((x) => x.method === "POST" && x.body === undefined));
});
test("다른 알림의 응답과 허용되지 않은 이동, 다른 역할의 업무를 거부한다", async (t) => {
  const calls = requests(
    t,
    Response.json({ id: "other", readAt: notice.createdAt, destination: null }),
  );
  await assert.rejects(api.readNotice(user, id, signal));
  await assert.rejects(api.readNotice(user, "../wrong", signal));
  assert.equal(calls.length, 1);
  assert.equal(api.destination(user, null), null);
  assert.equal(api.destination(user, { screen: "https://example.org" }), null);
  assert.equal(
    api.destination(user, { screen: "JOB_MANAGEMENT", resourceId: id }),
    null,
  );
  assert.throws(() =>
    api.destination(owner, {
      screen: "JOB_MANAGEMENT",
      resourceId: "../admin",
    }),
  );
  for (const [screen, target] of Object.entries({
    INTERVIEW: "/interviews?match=" + id,
    DISCLOSURE: "/interviews?match=" + id,
    HIRING_RESULT: "/interviews?result=" + id,
    ACADEMY_VERIFICATIONS: "/owner/academy?verification=" + id,
    JOB_MANAGEMENT: "/owner/jobs/" + id,
    ACCOUNT: "/account",
    ACCOUNT_PROTECTION: "/account/protection",
    RECOMMENDATIONS: "/proposals",
    INTERVIEWS: "/interviews",
  })) {
    assert.equal(api.destination(owner, { screen, resourceId: id }), target);
  }
});
