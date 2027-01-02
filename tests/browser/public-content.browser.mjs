import assert from "node:assert/strict";
import { id, screenTest } from "./local.mjs";

screenTest(
  "스크립트 없이 첫 화면에서 홈과 역할별 이용 절차를 읽고 이동한다",
  async ({ page, open, fits }) => {
    await open("/");
    const main = page.getByRole("main");
    await main.getByRole("heading", { name: /좋은 만남은/ }).waitFor();
    await main.getByRole("table", { name: "조건 비교 예시" }).waitFor();
    await main.getByRole("link", { name: /전체 보기$/ }).waitFor();
    const footer = page.getByRole("contentinfo");
    for (const [role, first, other] of [
      ["owner", "학원 확인", "희망 조건 등록"],
      ["instructor", "희망 조건 등록", "학원 확인"],
    ]) {
      const href = "/guide?role=" + role;
      await footer.locator('a[href="' + href + '"]').click();
      await page.waitForURL("**" + href);
      await main.getByRole("heading", { name: first, exact: true }).waitFor();
      assert.equal(await main.getByRole("article").count(), 6);
      assert.equal(await main.getByRole("heading", { name: other }).count(), 0);
      await main.getByText("면접을 희망하면 채용이 확정되나요?").click();
      await main.getByText(/면접 의사를 표시하는 단계입니다/).waitFor();
      await fits();
    }
  },
  { javaScriptEnabled: false },
);

screenTest(
  "역할 전환과 뒤로 가기에서 표시 주소와 절차가 함께 복원된다",
  async ({ open, page, fits }) => {
    await open("/guide?role=owner");
    const menu = page.getByRole("navigation", { name: "이용 역할" });
    await menu.getByRole("link", { name: "강사님" }).click();
    await page.getByRole("heading", { name: "희망 조건 등록" }).waitFor();
    assert.ok(page.url().endsWith("/guide?role=instructor"));
    assert.equal(await page.getByRole("article").count(), 6);
    await fits();
    await page.goBack();
    await page.getByRole("heading", { name: "학원 확인" }).waitFor();
    assert.ok(page.url().endsWith("/guide?role=owner"));
    await fits();
  },
);

screenTest(
  "세션이 늦어도 안내를 읽을 수 있고 실패 시 다시 확인한 뒤에만 내 계정을 연다",
  async ({ page, open, reply, sessionCookie, fits }) => {
    await sessionCookie();
    const gate = Promise.withResolvers();
    reply("GET /auth/me", 503, {}, gate.promise);
    reply("GET /auth/me", 200, { id, role: "OWNER" });
    await open("/guide?role=instructor");
    const steps = page.getByRole("article");
    const account = page.getByRole("link", { name: "내 계정" });
    const guest = page.locator('a[href^="/auth"]');
    try {
      await page.getByRole("heading", { name: "희망 조건 등록" }).waitFor();
      assert.equal(await steps.count(), 6);
      assert.equal(await guest.count(), 0);
      assert.equal(await account.count(), 0);
    } finally {
      gate.resolve();
    }
    await page
      .getByRole("alert")
      .filter({ hasText: /서버에 연결/ })
      .waitFor();
    assert.equal(await steps.count(), 6);
    assert.equal(await guest.count(), 0);
    await fits();
    await page.getByRole("button", { name: "다시 시도" }).click();
    await account.waitFor();
    assert.equal(await guest.count(), 0);
    assert.equal(await steps.count(), 6);
    await fits();
  },
);

screenTest(
  "세션 확인 중 비회원 시작 버튼을 보이지 않고 만료 확인 후 공고를 한 번만 조회한다",
  async ({ page, open, reply, sessionCookie, calls, fits }) => {
    await sessionCookie();
    const gate = Promise.withResolvers();
    reply(
      "GET /auth/me",
      401,
      {
        status: 401,
        code: "AUTH_LOGIN_REQUIRED",
        detail: "다시 로그인",
      },
      gate.promise,
    );
    reply("GET /public-jobs", 200, { items: [], nextCursor: null });
    const requested = page.waitForRequest("**/api/v1/auth/me");
    await open("/");
    try {
      await requested;
      await page.getByText("로그인 상태를 확인하고 있어요.").waitFor();
      await page.getByRole("table", { name: "조건 비교 예시" }).waitFor();
      assert.equal(await page.locator('a[href^="/auth"]').count(), 0);
      assert.equal(calls.length, 1);
    } finally {
      gate.resolve();
    }
    await page.getByRole("link", { name: "학원으로 시작하기" }).waitFor();
    await page.getByText("아직 공개된 공고가 없어요.").waitFor();
    assert.equal(calls.length, 2);
    await fits();
  },
);

screenTest(
  "모바일과 데스크톱에서 세션·추천 응답 순서가 달라도 공고 시작 위치를 유지한다",
  async ({ page, open, reply, sessionCookie }) => {
    const me = Promise.withResolvers();
    const data = Promise.withResolvers();
    await sessionCookie();
    reply("GET /auth/me", 200, { id, role: "INSTRUCTOR" }, me.promise);
    await page.route("**/api/v1/notifications/unread-count", (route) =>
      route.fulfill({ json: { unreadCount: 0 } }),
    );
    await page.route("**/api/v1/interviews", (route) =>
      route.fulfill({ json: { items: [], nextCursor: null } }),
    );
    await page.route("**/api/v1/recommendations", async (route) => {
      await data.promise;
      await route.fulfill({ json: { items: [], nextCursor: null } });
    });
    await page.route("**/api/v1/public-jobs?size=3", (route) =>
      route.fulfill({ json: { items: [], nextCursor: null } }),
    );
    /** 글꼴이 준비된 뒤 같은 폭에서 공고 제목 위치를 비교한다. */
    async function jobsTop() {
      return page.locator("#home-jobs-title").evaluate(async (element) => {
        await document.fonts.ready;
        return element.getBoundingClientRect().top;
      });
    }
    await open("/");
    try {
      await page.getByText("로그인 상태를 확인하고 있어요.").waitFor();
      const before = await jobsTop();
      me.resolve();
      await page.getByText("추천 현황을 확인하고 있어요.").waitFor();
      await page.getByText("아직 공개된 공고가 없어요.").waitFor();
      assert.ok(Math.abs((await jobsTop()) - before) < 4);
      data.resolve();
      await page.getByRole("heading", { name: /추천이 없어요/ }).waitFor();
      assert.ok(Math.abs((await jobsTop()) - before) < 4);
    } finally {
      me.resolve();
      data.resolve();
    }
  },
);
