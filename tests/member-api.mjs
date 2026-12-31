import { registerHooks } from "node:module";
import assert from "node:assert/strict";
import { beforeEach, afterEach } from "node:test";

/** 공통 API 폴더에서 이름으로 회원 API를 불러온다. */
export function memberModule(name) {
  return webModule("app/_lib/api/" + name);
}

/** 의존성을 추가하지 않고 프론트 모듈의 경로 별칭과 확장자 없는 상대 import를 해석한다. */
export async function webModule(name) {
  const base = new URL("../", import.meta.url);
  const hooks = registerHooks({
    /** 테스트 대상 외의 모듈에는 Node 기본 해석을 적용한다. */
    resolve(specifier, context, next) {
      const local =
        context.parentURL?.startsWith(base.href) &&
        !context.parentURL.includes("/node_modules/");
      if (local && specifier.startsWith("@/"))
        specifier = new URL(specifier.slice(2) + ".ts", base).href;
      if (local && specifier.startsWith("./") && !specifier.endsWith(".ts"))
        specifier += ".ts";
      const result = next(specifier, context);
      return result.url.startsWith(base.href) && result.url.endsWith(".ts")
        ? { ...result, format: "module-typescript" }
        : result;
    },
  });
  try {
    return await import(new URL(name + ".ts", base));
  } finally {
    hooks.deregister();
  }
}
beforeEach(() => {
  globalThis.window = {};
});
afterEach(() => {
  delete globalThis.window;
});
export const id = "11111111-1111-4111-8111-111111111111";
export const signal = new AbortController().signal;

/** 테스트별 응답을 한 번씩만 사용하고 실제로 전송된 업무 요청을 수집한다. */
export function requests(t, ...responses) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url === "/api/v1/auth/csrf")
      return Response.json({ header: "X-CSRF", token: "test" });
    if (init.method !== "GET") assert.equal(init.headers["X-CSRF"], "test");
    calls.push({
      url,
      method: init.method,
      body: init.body ? JSON.parse(init.body) : undefined,
    });
    const response = responses.shift();
    assert.ok(response, "예상하지 않은 추가 요청");
    return response;
  });
  return calls;
}
