import assert from "node:assert/strict";
import test from "node:test";
import { id, memberModule, requests, signal } from "./member-api.mjs";

const { requestNotificationEmail, confirmNotificationEmail } =
  await memberModule("notification-email");
const { parseMailLink } = await memberModule("auth-input");
const user = { id, role: "INSTRUCTOR" };
const path = "/api/v1/accounts/me/notification-email";
const token = "x".repeat(43);
const hash = "#action=verify-notification-email&challengeId=" + id + "&token=" + token;

test("알림 이메일 발송과 재요청은 주소만, 인증은 본인 링크의 두 값만 보낸다", async (t) => {
  const calls = requests(t, ...[1, 2, 3].map(() => new Response(null, { status: 204 })));
  const email = "member@example.test";
  await requestNotificationEmail(user, " " + email + " ", signal);
  await requestNotificationEmail(user, email, signal);
  const challenge = parseMailLink(hash);
  assert.equal(calls.length, 2);
  await confirmNotificationEmail(user, { ...challenge, email, provider: "NAVER" }, signal);
  const send = { url: path + "/verifications", method: "POST", body: { email } };
  assert.deepEqual(calls, [send, send, {
    url: path + "/confirm", method: "POST", body: { challengeId: id, token },
  }]);
});

test("다른 목적의 링크, 누락 및 중복 입력으로 주소를 인증하지 않는다", async (t) => {
  const calls = requests(t);
  for (const action of ["reset-password", "verify-email"])
    await assert.rejects(confirmNotificationEmail(user, { action, challengeId: id, token }, signal), TypeError);
  for (const value of [hash.slice(0, -1), hash + "&action=verify-email", hash + "&token=" + token, hash.replace(id,"x")])
    assert.equal(parseMailLink(value), null);
  assert.equal(calls.length, 0);
});

test("만료 또는 다른 소셜 회원의 링크는 자동으로 다시 제출하지 않는다", async (t) => {
  const code = "ACCOUNT_EMAIL_VERIFICATION_INVALID";
  const calls = requests(t, Response.json({ status: 400, code, detail: "만료" }, { status: 400 }));
  await assert.rejects(confirmNotificationEmail(user, parseMailLink(hash), signal), {code});
  assert.equal(calls.length, 1);
});
