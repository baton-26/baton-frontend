import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";

const { startSocialLogin, completeSocialSignup, currentSession, logout } =
  await memberModule("session");
const { getSettings, saveSettings } = await memberModule("notification-settings");

const providers = {
  google: "https://accounts.google.com/o/oauth2/v2/auth",
  naver: "https://nid.naver.com/oauth2/authorize",
};
const initial = {
  rowVersion: 1,
  email: true,
  recommendations: true,
  interviews: false,
};

/** 외부 인증을 마친 시점의 응답만 모의하며 제공자에 연결하지 않는다. */
function authorization(provider, state) {
  return Response.json({ authorizationUrl: providers[provider] + "?state=" + state });
}

for (const provider of Object.keys(providers)) {
  for (const role of ["owner", "instructor"]) {
    test(provider + " " + role + " 가입 후 알림 설정을 저장하고 같은 계정으로 재로그인한다", async (t) => {
      const member = { id, role: role.toUpperCase() };
      const saved = { ...initial, rowVersion: 2, email: false };
      const calls = requests(
        t,
        authorization(provider, "signup"),
        Response.json(member, { status: 201 }),
        Response.json(member),
        Response.json(initial),
        Response.json(saved),
        new Response(null, { status: 204 }),
        authorization(provider, "login"),
        Response.json(member),
        Response.json(saved),
      );

      await startSocialLogin(provider, false);
      const user = await completeSocialSignup({
        role,
        requiredConsent: true,
        updatesConsent: false,
      });
      const settings = await getSettings(user, signal);
      await saveSettings(user, { ...settings, email: false }, signal);
      await logout();
      await startSocialLogin(provider, true);
      const returning = await currentSession();
      assert.deepEqual(returning, user);
      assert.deepEqual(await getSettings(returning, signal), saved);

      const start = "POST /api/v1/auth/social/" + provider + "/start";
      const preferences = "/api/v1/accounts/me/notification-settings";
      assert.deepEqual(calls.map(({ method, url }) => method + " " + url), [
        start,
        "POST /api/v1/accounts/social",
        "GET /api/v1/auth/me",
        "GET " + preferences,
        "PUT " + preferences,
        "POST /api/v1/auth/logout",
        start,
        "GET /api/v1/auth/me",
        "GET " + preferences,
      ]);
      assert.deepEqual(calls[0].body, { rememberMe: false });
      assert.deepEqual(calls[6].body, { rememberMe: true });
      assert.deepEqual(Object.keys(calls[1].body).sort(), ["agreedTerms", "role"]);
      assert.deepEqual(calls[4].body, { ...initial, email: false });
    });
  }

  test(provider + " 가입 서버 오류 후 가입을 반복하지 않고 재인증으로 복구한다", async (t) => {
    const member = { id, role: "OWNER" };
    const calls = requests(
      t,
      authorization(provider, "first"),
      Response.json({ status: 503, code: "SERVICE_UNAVAILABLE", detail: "일시 장애" }, { status: 503 }),
      authorization(provider, "second"),
      Response.json(member),
    );
    await startSocialLogin(provider, false);
    await assert.rejects(
      completeSocialSignup({ role: "owner", requiredConsent: true, updatesConsent: false }),
      { status: 503 },
    );
    assert.equal(calls.length, 2);
    await startSocialLogin(provider, false);
    assert.deepEqual(await currentSession(), member);
    assert.equal(calls.filter(call => call.url === "/api/v1/accounts/social").length, 1);
  });
}

test("다른 탭에서 계정이 바뀌면 이전 회원이 수정하던 알림 설정을 재전송하지 않는다", async (t) => {
  const first = { id, role: "INSTRUCTOR" };
  const next = { ...first, id: "22222222-2222-4222-8222-222222222222" };
  const calls = requests(
    t,
    Response.json(first),
    Response.json(initial),
    Response.json({ status: 401, code: "AUTH_ACCESS_EXPIRED", detail: "만료" }, { status: 401 }),
    Response.json(next),
  );
  const user = await currentSession();
  const settings = await getSettings(user, signal);
  await assert.rejects(
    saveSettings(user, { ...settings, email: false }, signal),
    { code: "AUTH_LOGIN_REQUIRED" },
  );
  assert.equal(calls.filter(call => call.method === "PUT").length, 1);
  assert.equal(calls.at(-1).url, "/api/v1/auth/me");
});
