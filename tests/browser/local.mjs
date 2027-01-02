import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test, before, after } from "node:test";
import { chromium } from "playwright-core";
const server = createServer();
let app, browser, origin;
export const id = "11111111-1111-4111-8111-111111111111";

/** 공개 서버나 개발자 세션을 사용하지 않고 직전 빌드를 임의의 로컬 포트에 실행한다. */
async function start() {
  Object.assign(process.env, {
    NODE_ENV: "production",
    BATON_SIGNUP_ENABLED: "true",
    BATON_GOOGLE_ENABLED: "true",
    BATON_NAVER_ENABLED: "true",
  });
  const hostname = "127.0.0.1";
  const { default: next } = await import("next");
  server.listen(0, hostname);
  await once(server, "listening");
  const { port } = server.address();
  origin = "http://" + hostname + ":" + port;
  app = next({ dev: false, hostname, port });
  await app.prepare();
  server.on("request", app.getRequestHandler());
  browser = await chromium.launch({ channel: "chrome", headless: true });
}

/** 실패한 검증에서도 브라우저와 로컬 포트를 반환한다. */
async function stop() {
  await browser?.close();
  await server[Symbol.asyncDispose]();
  await app?.close();
}
before(start, { timeout: 30000 });
after(stop);

/** 화면별로 새 브라우저 세션을 만들고 허용한 모의 API만 사용한다. */
export function screenTest(title, scenario, { javaScriptEnabled = true } = {}) {
  for (const width of [320, 390, 1440]) {
    test(width + "px · " + title, { timeout: 45000 }, async (t) => {
      const context = await browser.newContext({
        viewport: { width, height: width < 768 ? 844 : 960 },
        hasTouch: width < 768,
        isMobile: width < 768,
        javaScriptEnabled,
        serviceWorkers: "block",
      });
      t.after(() => context.close());
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      const calls = [],
        unexpected = [],
        responses = [];
      page.on("pageerror", (e) => unexpected.push(e.name));
      await context.route("**/*", async (route) => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.origin !== origin) {
          unexpected.push("외부 요청");
          return route.abort();
        }
        if (!url.pathname.startsWith("/api/")) return route.continue();
        if (url.pathname === "/api/v1/auth/csrf")
          return route.fulfill({
            json: { token: "local-test", header: "X-CSRF" },
          });
        const path = req.method() + " " + url.pathname.slice("/api/v1".length);
        const step = responses.shift();
        if (
          !step ||
          step.path !== path ||
          (req.method() === "POST" && req.headers()["x-csrf"] !== "local-test")
        ) {
          unexpected.push(path);
          return route.abort();
        }
        calls.push(req.postData() ? req.postDataJSON() : null);
        await step.ready;
        await route.fulfill({
          status: step.status,
          ...(step.json ? { json: step.json } : { body: "" }),
        });
      });

      /** 요청 순서를 정확히 지정해 자동 제출과 재시도도 검출한다. */
      function reply(path, status, json, ready) {
        responses.push({ path, status, json, ready });
      }
      /** 해시 복귀도 새 문서를 여는 메일 링크와 같은 방식으로 검증한다. */
      async function open(path) {
        await page.goto(origin + path, { waitUntil: "domcontentloaded" });
        await page.getByRole("main").waitFor();
        await fits();
      }
      /** 상태 전환 후 페이지 단위 가로 스크롤을 확인한다. */
      async function fits() {
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          "화면 너비 초과",
        );
      }
      /** 실제 계정이나 토큰 없이 세션 확인이 필요한 요청만 재현한다. */
      async function sessionCookie() {
        await context.addCookies([
          {
            name: "__Host-baton-access",
            value: "local-only",
            url: origin.replace("http:", "https:") + "/",
            secure: true,
            httpOnly: true,
            sameSite: "Lax",
          },
        ]);
      }
      /** 존재 여부만 확인하는 로컬 쿠키와 서버의 현재 회원 응답을 별도로 준비한다. */
      async function member(role) {
        await sessionCookie();
        // 헤더의 알림 수는 본문과 병렬로 조회되며 본문 요청의 순서와 무관하다.
        await page.route(
          origin + "/api/v1/notifications/unread-count",
          (route) =>
            route.request().method() === "GET"
              ? route.fulfill({ json: { unreadCount: 0 } })
              : route.fallback(),
        );
        reply("GET /auth/me", 200, { id, role });
      }
      await scenario({ page, open, reply, calls, fits, member, sessionCookie });
      assert.deepEqual(unexpected, []);
      assert.deepEqual(
        responses.map((r) => r.path),
        [],
      );
      await fits();
    });
  }
}
