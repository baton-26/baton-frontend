import { registerHooks } from "node:module";
import assert from "node:assert/strict";
import { beforeEach, afterEach } from "node:test";

/** 실제 웹 클라이언트를 Node에서 읽을 수 있도록 API 폴더 내부의 상대 import만 해석한다. */
export async function memberModule(name) {
  const base = new URL("../app/_lib/api/", import.meta.url);
  const hooks = registerHooks({
    /** 테스트 대상 외의 모듈에는 Node 기본 해석을 적용한다. */
    resolve(specifier, context, next) {
      const relative =
        context.parentURL?.startsWith(base.href) && specifier.startsWith("./");
      const result = next(relative ? specifier + ".ts" : specifier, context);
      return result.url.startsWith(base.href)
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
    if (init.method !== "GET") assert.equal(init.headers.get("X-CSRF"), "test");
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
