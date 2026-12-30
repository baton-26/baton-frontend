import assert from "node:assert/strict";
import test from "node:test";
import { id, memberModule, requests, signal } from "./member-api.mjs";

const { socialAccount } = await memberModule("social-account");
const user = { id, role: "OWNER" };
const path = "/api/v1/accounts/me/notification-email";

test("소셜 계정의 알림 주소가 없거나 미인증이어도 가입한 수단을 표시한다", async (t) => {
  const cases = [
    { provider: "NAVER", email: null, verified: false },
    { provider: "GOOGLE", email: "unverified@example.test", verified: false },
    { provider: "GOOGLE", email: "verified@example.test", verified: true },
  ];
  const calls = requests(t, ...cases.map(value => Response.json({ ...value, ignored: true })));
  for (const value of cases) assert.deepEqual(await socialAccount(user, signal), value);
  assert.deepEqual(calls, cases.map(() => ({ url: path, method: "GET", body: undefined })));
});

test("활성 일반 회원의 전용 조회에서 정해진 거절만 이메일 회원을 의미한다", async (t) => {
  const cases = [[403, "AUTH_FORBIDDEN"], [403, "ACCOUNT_SUSPENDED"], [401, "AUTH_LOGIN_REQUIRED"], [503, "SERVICE_UNAVAILABLE"]];
  const calls = requests(t, ...cases.map(([status, code]) =>
    Response.json({ status, code, detail: "확인 실패" }, { status }),
  ));
  assert.equal(await socialAccount({ id, role: "INSTRUCTOR" }, signal), null);
  for (const [, code] of cases.slice(1))
    await assert.rejects(socialAccount(user, signal), { code });
  await assert.rejects(socialAccount({ id, role: "OPERATOR" }, signal), TypeError);
  assert.equal(calls.length, cases.length);
});

test("알 수 없는 제공자나 잘못된 응답을 비밀번호 계정으로 추측하지 않는다", async (t) => {
  const cases = [
    { provider: "KAKAO", email: null, verified: false },
    { provider: "NAVER", email: null, verified: true },
    { provider: "GOOGLE", email: null, verified: "false" },
    { provider: "GOOGLE", verified: true },
  ];
  requests(t, ...cases.map(value => Response.json(value)));
  for (let i = 0; i < cases.length; i++)
    await assert.rejects(socialAccount(user, signal), { code: "INVALID_RESPONSE" });
});
