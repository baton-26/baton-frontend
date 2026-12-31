import assert from "node:assert/strict";
import { screenTest, id } from "./local.mjs";

const providers = [
  {
    key: "google",
    name: "Google",
    url: "https://accounts.google.com/o/oauth2/v2/auth?state=local",
    role: "instructor",
  },
  {
    key: "naver",
    name: "네이버",
    url: "https://nid.naver.com/oauth2/authorize?state=local",
    role: "owner",
  },
];

/** 인증 제공자 화면은 네트워크에 보내지 않고 같은 탭의 로컬 복귀로 대체한다. */
async function returnFromProvider({ page, reply }, provider, action, member) {
  const { origin } = new URL(page.url());
  await page.route(
    provider.url,
    (route) =>
      route.fulfill({
        status: 302,
        headers: { location: origin + "/auth#action=social-" + action },
      }),
    { times: 1 },
  );
  reply("POST /auth/social/" + provider.key + "/start", 200, {
    authorizationUrl: provider.url,
  });
  if (member) reply("GET /auth/me", 200, member);
  await page
    .getByRole("button", { name: provider.name + "로 계속하기" })
    .click();
}

/** 로그인 이후의 업무 화면은 별도 검사 대상으로 두고, 확인된 역할의 목적지까지만 검증한다. */
async function expectHome(page, role) {
  const target = new URL("/" + role, page.url()).href;
  await page.route(target, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<main>Member home</main>",
    }),
  );
  return () => page.getByText("Member home").waitFor();
}

for (const provider of providers) {
  const { role, name, key } = provider;
  const signup = "/auth?mode=signup&role=" + role;
  const member = { id, role: role.toUpperCase() };
  screenTest(
    name + " 신규 가입은 선택한 역할과 동의만 전송하고 세션 확인 후 이동한다",
    async (ctx) => {
      const { page, open, calls, reply, fits } = ctx;
      await open(signup);
      await returnFromProvider(ctx, provider, "signup");
      await page
        .getByRole("heading", { name: name + " 계정으로 가입하기" })
        .waitFor();
      assert.equal(new URL(page.url()).hash, "");
      assert.equal(
        await page.locator("input[type=password],input[type=email]").count(),
        0,
      );
      const submit = page.getByRole("button", { name: "가입 완료하기" });
      await submit.click();
      await page.getByText(/가입을 계속하려면 필수 약관/).waitFor();
      assert.equal(calls.length, 1);
      await fits();
      const arrived = await expectHome(page, role);
      await page.getByRole("checkbox", { name: /필수.*이용약관/ }).check();
      reply("POST /accounts/social", 201, member);
      reply("GET /auth/me", 200, member);
      await submit.click();
      await arrived();
      assert.deepEqual(Object.keys(calls[0]), ["rememberMe"]);
      assert.deepEqual(calls[1], {
        role: member.role,
        agreedTerms: [
          { type: "SERVICE_TERMS", version: "0.1" },
          { type: "PRIVACY_POLICY", version: "0.1" },
        ],
      });
      assert.equal(calls.length, 3);
    },
  );

  screenTest(
    name + " 가입 인증 만료 후 자동 재전송을 막고 로그인으로 안내한다",
    async (ctx) => {
      const { page, open, reply, calls } = ctx;
      await open(signup);
      await returnFromProvider(ctx, provider, "signup");
      await page
        .getByRole("heading", { name: name + " 계정으로 가입하기" })
        .waitFor();
      await page.getByRole("checkbox", { name: /필수.*이용약관/ }).check();
      reply("POST /accounts/social", 409, {
        status: 409,
        code: "AUTH_SOCIAL_INVALID",
        detail: "expired",
      });
      const submit = page.getByRole("button", { name: "가입 완료하기" });
      await submit.click();
      await page.getByText(/가입 인증이 만료/).waitFor();
      await page
        .getByRole("link", { name: "로그인 화면으로", exact: true })
        .waitFor();
      assert.equal(await submit.count(), 0);
      assert.equal(calls.length, 2);
    },
  );
  screenTest(
    name + " 로그인은 인증 시작 실패 후 재시도하며 서버의 역할을 따른다",
    async (ctx) => {
      const { page, open, reply, calls } = ctx;
      await open("/auth?mode=login");
      reply("POST /auth/social/" + key + "/start", 503, {
        status: 503,
        code: "AUTH_SOCIAL_UNAVAILABLE",
        detail: "unavailable",
      });
      await page.getByRole("button", { name: name + "로 계속하기" }).click();
      await page.getByText(/서버에 연결할 수 없어요/).waitFor();
      const arrived = await expectHome(page, role);
      await returnFromProvider(ctx, provider, "login", member);
      await arrived();
      assert.equal(calls.length, 3);
    },
  );

  screenTest(
    name + " 취소와 실패는 인증 정보를 남기지 않고 원래 가입 화면으로 돌아간다",
    async (ctx) => {
      const { page, open, calls, fits } = ctx;
      await open(signup);
      for (const reason of ["cancelled", "failed"]) {
        await returnFromProvider(ctx, provider, "error&reason=" + reason);
        await page
          .getByText(
            reason === "cancelled"
              ? "소셜 인증을 취소했습니다."
              : "소셜 인증을 완료하지 못했습니다.",
          )
          .waitFor();
        assert.equal(new URL(page.url()).hash, "");
        const back = page.getByRole("link", { name: "회원가입으로 돌아가기" });
        assert.equal(await back.getAttribute("href"), signup);
        await fits();
        await back.click();
        await page.getByRole("heading", { name: "바톤 시작하기" }).waitFor();
      }
      assert.equal(calls.length, 2);
    },
  );
}

screenTest(
  "소셜 탈퇴 복귀만으로 자동 탈퇴하지 않고 계정 유지 경로를 제공한다",
  async ({ open, page, reply }) => {
    const member = { id, role: "OWNER" };
    reply("GET /auth/me", 200, member);
    reply("GET /accounts/me/notification-email", 200, {
      provider: "NAVER",
      email: null,
      verified: false,
    });
    await open("/auth#action=social-withdrawal");
    const keep = page.getByRole("link", { name: "취소하고 계정 유지" });
    await keep.waitFor();
    assert.equal(await keep.getAttribute("href"), "/account/protection");
    assert.equal(new URL(page.url()).hash, "");
  },
);
