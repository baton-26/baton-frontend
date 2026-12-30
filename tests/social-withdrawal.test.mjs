import assert from "node:assert/strict";
import test from "node:test";
import { id, memberModule, requests, signal } from "./member-api.mjs";

const { startWithdrawal, confirmWithdrawal } = await memberModule("social-withdrawal");
const user = { id, role: "OWNER" };
const base = "/api/v1/accounts/me/withdraw/social/";
const google = "https://accounts.google.com/o/oauth2/v2/auth?state=sample";
const naver = "https://nid.naver.com/oauth2/authorize?state=sample";

for (const [provider, authorizationUrl, other] of [
  ["GOOGLE", google, naver],
  ["NAVER", naver, google],
]) {
  test(provider + " 재인증은 빈 객체만 보내고 다른 제공자 복귀 주소는 열지 않는다", async (t) => {
    const calls = requests(t, Response.json({ authorizationUrl }), Response.json({ authorizationUrl: other }));
    assert.equal(await startWithdrawal(user, provider, signal), authorizationUrl);
    assert.deepEqual(calls, [{ url: base + "start", method: "POST", body: {} }]);
    await assert.rejects(startWithdrawal(user, provider, signal), { code: "INVALID_RESPONSE" });
  });

  for (const disconnected of [true, false])
    test(provider + " 탈퇴 확정 후 외부 연결 해제 결과 " + disconnected, async (t) => {
      const result = { provider, disconnected };
      const calls = requests(t, Response.json(user), Response.json(result));
      assert.deepEqual(await confirmWithdrawal(user, provider, signal), result);
      assert.deepEqual(calls, [
        { url: "/api/v1/auth/me", method: "GET", body: undefined },
        { url: base + "confirm", method: "POST", body: { confirmed: true } },
      ]);
    });
}

test("재인증 후 현재 계정이 변경되면 탈퇴를 전송하지 않는다", async (t) => {
  const calls = requests(t, Response.json({ ...user, role: "INSTRUCTOR" }));
  await assert.rejects(confirmWithdrawal(user, "NAVER", signal), { code: "AUTH_LOGIN_REQUIRED" });
  assert.equal(calls.length, 1);
});

test("만료, 다른 계정, 오류 혹은 응답 유실 후 탈퇴 확정을 자동 재시도하지 않는다", async (t) => {
  const causes = [
    [400, "AUTH_SOCIAL_INVALID"],
    [401, "AUTH_ACCESS_EXPIRED"],
    [503, "SERVICE_UNAVAILABLE"],
  ];
  const calls = requests(t, ...causes.flatMap(([status, code]) => [
    Response.json(user), Response.json({ status, code, detail: "확인 실패" }, { status }),
  ]), Response.json(user), Response.error());
  for (const [, code] of causes)
    await assert.rejects(confirmWithdrawal(user, "GOOGLE", signal), { code });
  await assert.rejects(confirmWithdrawal(user, "GOOGLE", signal));
  assert.equal(calls.length, 8);
});

test("제공자 불일치나 잘못된 해제 결과를 완료로 표시하지 않는다", async (t) => {
  requests(t, Response.json(user), Response.json({ provider: "GOOGLE", disconnected: true }),
    Response.json(user), Response.json({ provider: "NAVER", disconnected: "true" }));
  for (let i = 0; i < 2; i++)
    await assert.rejects(confirmWithdrawal(user, "NAVER", signal), { code: "INVALID_RESPONSE" });
});
