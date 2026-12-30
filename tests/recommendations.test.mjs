import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("recommendations"),
  user = { id, role: "OWNER" };
const item = {
  id,
  roundId: id,
  matchNo: 123456,
  grade: "PAY_NEAR",
  subjects: ["MATH"],
  grades: ["M1"],
  matched: ["REGION"],
  adjustments: [{ field: "PAY", reasons: ["PAY_WITHIN_TEN_PERCENT"] }],
  myIntent: null,
  expiresAt: "2026-12-09T06:00:00Z",
  workRegionId: "4719010100",
  phone: "private",
};
test("같은 번호를 역할별로 표시하며 응답 기한은 서버 시각을 변환한다", () => {
  assert.equal(api.matchNumber(user, 123456), "TC-123456");
  assert.equal(api.matchNumber({ role: "INSTRUCTOR" }, 123456), "AC-123456");
  const summary = api.summary(item);
  assert.equal(summary.expires, "12월 9일(수) 오후 3시까지");
  assert.equal(summary.grade, "확인 필요 · 급여 근접");
  assert.ok(!("phone" in summary));
});
test("회차와 내 의사만 보내며 이전 회차 결과를 사용하지 않는다", async (t) => {
  const response = { id, roundId: id, myIntent: "WANT", state: "RESPONDING" };
  const calls = requests(
    t,
    Response.json(response),
    Response.json({ ...response, roundId: "changed" }),
  );
  assert.equal(await api.respond(user, item, "WANT", signal), "RESPONDING");
  assert.deepEqual(calls[0].body, { roundId: id, intent: "WANT" });
  await assert.rejects(api.respond(user, item, "WANT", signal));
});
test("당사자 외 요청과 존재하지 않는 추천에 같은 빈 결과를 사용한다", async (t) => {
  const calls = requests(
    t,
    Response.json({ code: "RESOURCE_NOT_FOUND" }, { status: 404 }),
    Response.json({ code: "RESOURCE_NOT_FOUND" }, { status: 404 }),
  );
  for (const role of ["OWNER", "INSTRUCTOR"]) {
    assert.equal(await api.recommendation({ ...user, role }, id, signal), null);
  }
  assert.ok(calls.every((call) => call.method === "GET"));
});
test("추천 서버 장애는 빈 결과로 처리하지 않고 다시 시도할 수 있게 전달한다", async (t) => {
  const calls = requests(t, Response.json({ code: "SERVER_ERROR" }, { status: 500 }));
  await assert.rejects(api.recommendation(user, id, signal), { status: 500 });
  assert.equal(calls.length, 1);
});
