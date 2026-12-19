import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, test } from "node:test";

// 프로젝트의 모듈 설정을 바꾸지 않고 Node에서 Next.js의 확장자 없는 상대 경로를 읽는다.
const apiDirectory = new URL("../app/_lib/api/", import.meta.url);
const hooks = registerHooks({
  /** 웹 API 디렉터리의 TypeScript 파일만 ES 모듈로 해석한다. */
  resolve(specifier, context, nextResolve) {
    if (
      context.parentURL?.startsWith(apiDirectory.href) &&
      specifier.startsWith("./")
    ) {
      specifier += ".ts";
    }
    const result = nextResolve(specifier, context);
    return result.url.startsWith(apiDirectory.href) &&
      result.url.endsWith(".ts")
      ? { ...result, format: "module-typescript" }
      : result;
  },
});
const { apiRequest } = await import("../app/_lib/api/client.ts");
hooks.deregister();

beforeEach(() => {
  globalThis.window = {};
});
afterEach(() => {
  delete globalThis.window;
});

/** 실제 네트워크로 나가지 않고 요청 순서와 전송 내용을 확인한다. */
function mockApi(t, ...responses) {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ url, ...options, headers: new Headers(options.headers) });
    const response = responses.shift();
    if (response instanceof Error) throw response;
    return response;
  });
  return requests;
}

/** 실제 서버와 같은 미디어 타입으로 업무 오류를 만든다. */
function problem(status, code, errors) {
  return Response.json(
    { status, code, detail: "요청을 확인해 주세요.", errors },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

/** 응답마다 다른 CSRF 값과 헤더 이름을 테스트한다. */
function csrf(token = "first") {
  return Response.json({ header: "X-Test-CSRF", token });
}

test("GET은 쿼리를 유지하고 같은 출처의 쿠키만 보내며 응답을 캐시하지 않는다", async (t) => {
  const result = { items: [], nextCursor: null };
  const requests = mockApi(t, Response.json(result));
  assert.deepEqual(await apiRequest("/regions?parentId=4700000000"), result);
  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.equal(request.url, "/api/v1/regions?parentId=4700000000");
  assert.equal(request.method, "GET");
  assert.equal(request.credentials, "same-origin");
  assert.equal(request.mode, "same-origin");
  assert.equal(request.redirect, "error");
  assert.equal(request.cache, "no-store");
  assert.equal(request.body, undefined);
  assert.equal(request.headers.has("Content-Type"), false);
  assert.equal(request.headers.has("Authorization"), false);
});

test("POST·PUT·DELETE는 현재 CSRF 헤더와 JSON 본문을 전달한다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    Response.json({ id: "a1" }, { status: 201 }),
    csrf("second"),
    Response.json({ rowVersion: 2 }),
    csrf("third"),
    new Response(null, { status: 204 }),
  );
  const draft = { name: "학원" };
  const edit = { rowVersion: 1, details: draft };
  assert.deepEqual(
    await apiRequest("/academies", { method: "POST", body: draft }),
    { id: "a1" },
  );
  assert.deepEqual(
    await apiRequest("/academies/a1", { method: "PUT", body: edit }),
    { rowVersion: 2 },
  );
  assert.equal(
    await apiRequest("/academies/a1", {
      method: "DELETE",
      body: { rowVersion: 2 },
    }),
    undefined,
  );
  assert.deepEqual(
    requests.map(({ method }) => method),
    ["GET", "POST", "GET", "PUT", "GET", "DELETE"],
  );
  for (const [i, token] of ["first", "second", "third"].entries()) {
    assert.equal(requests[i * 2].url, "/api/v1/auth/csrf");
    const action = requests[i * 2 + 1];
    assert.equal(action.headers.get("X-Test-CSRF"), token);
    assert.equal(action.headers.get("Content-Type"), "application/json");
    assert.deepEqual(
      JSON.parse(action.body),
      [draft, edit, { rowVersion: 2 }][i],
    );
  }
});

test("본문이 없는 202와 JSON이 있는 202를 구분한다", async (t) => {
  mockApi(
    t,
    csrf(),
    new Response(null, { status: 202 }),
    csrf(),
    Response.json({ ok: true }, { status: 202 }),
  );
  /** 같은 주소에서 두 가지 성공 응답을 비교한다. */
  const send = () => apiRequest("/password-resets", { method: "POST" });
  assert.equal(await send(), undefined);
  assert.deepEqual(await send(), { ok: true });
});

test("서버가 반환한 입력란별 오류와 순서를 유지한다", async (t) => {
  const errors = [
    {
      field: "intro",
      code: "IDENTIFYING_TEXT",
      message: "연락처를 지워 주세요.",
    },
    { field: "intro", code: "INVALID", message: "길이를 확인해 주세요." },
  ];
  mockApi(t, csrf(), problem(400, "REQUEST_INVALID", errors));
  await assert.rejects(
    apiRequest("/instructors/me/profile", { method: "PUT", body: {} }),
    {
      name: "ApiError",
      status: 400,
      code: "REQUEST_INVALID",
      message: "요청을 확인해 주세요.",
      errors,
    },
  );
});

test("동시에 요청하면 진행 중인 CSRF 발급만 공유한다", async (t) => {
  const requests = mockApi(t, csrf(), Response.json({}), Response.json({}));
  await Promise.all([
    apiRequest("/academies", { method: "POST", body: {} }),
    apiRequest("/instructors/me/profile", { method: "PUT", body: {} }),
  ]);
  assert.equal(requests.length, 3);
  assert.equal(requests[0].url, "/api/v1/auth/csrf");
  assert.ok(
    requests.slice(1).every((r) => r.headers.get("X-Test-CSRF") === "first"),
  );
});

test("발급 실패나 잘못된 헤더로는 로그인 요청을 보내지 않고 다음 시도에 다시 발급한다", async (t) => {
  const requests = mockApi(
    t,
    problem(503, "SERVICE_UNAVAILABLE"),
    Response.json({ header: "Authorization", token: "invalid" }),
    csrf(""),
    csrf("valid"),
    problem(401, "AUTH_INVALID_CREDENTIALS"),
  );
  /** 사용자 입력으로 로그인 요청을 새로 시작하는 상황을 재현한다. */
  const login = () => apiRequest("/auth/login", { method: "POST", body: {} });
  await assert.rejects(login(), { code: "SERVICE_UNAVAILABLE" });
  await assert.rejects(login(), { code: "INVALID_RESPONSE" });
  await assert.rejects(login(), { code: "INVALID_RESPONSE" });
  await assert.rejects(login(), { code: "AUTH_INVALID_CREDENTIALS" });
  assert.deepEqual(
    requests.map(({ method }) => method),
    ["GET", "GET", "GET", "GET", "POST"],
  );
});

test("취소된 요청은 CSRF를 기다리던 다른 요청에 영향을 주지 않는다", async (t) => {
  const requests = mockApi(t, csrf(), new Response(null, { status: 204 }));
  const controller = new AbortController();
  const first = apiRequest("/auth/login", {
    method: "POST",
    signal: controller.signal,
  });
  const second = apiRequest("/auth/logout", { method: "POST" });
  controller.abort();
  await assert.rejects(first, { name: "AbortError" });
  assert.equal(await second, undefined);
  assert.deepEqual(
    requests.map(({ url }) => url),
    ["/api/v1/auth/csrf", "/api/v1/auth/logout"],
  );
});

test("인증·충돌·장애 응답을 구분하고 변경 요청을 자동 반복하지 않는다", async (t) => {
  for (const [status, code] of [
    [401, "AUTH_ACCESS_EXPIRED"],
    [403, "AUTH_FORBIDDEN"],
    [409, "STATE_CONFLICT"],
    [503, "SERVICE_UNAVAILABLE"],
  ]) {
    const requests = mockApi(t, csrf(), problem(status, code));
    await assert.rejects(
      apiRequest("/academies/a1", { method: "PUT", body: {} }),
      {
        status,
        code,
        errors: [],
      },
    );
    assert.equal(requests.length, 2);
  }
});

test("네트워크 실패에는 원문을 포함하지 않고 저장을 반복하지 않는다", async (t) => {
  const requests = mockApi(t, csrf(), new TypeError("private test value"));
  await assert.rejects(apiRequest("/academies", { method: "POST", body: {} }), {
    name: "ApiError",
    status: null,
    code: "NETWORK_ERROR",
    message: /^서버에 연결할 수 없어요/,
  });
  assert.equal(requests.length, 2);
});

test("HTML, 깨진 JSON, 잘못된 공통 오류를 정상 응답으로 쓰지 않는다", async (t) => {
  mockApi(
    t,
    new Response("<html>unexpected</html>", {
      status: 404,
      headers: { "Content-Type": "text/html" },
    }),
    new Response("{", { headers: { "Content-Type": "application/json" } }),
    problem(400, "REQUEST_INVALID", [{ message: "missing field" }]),
  );
  for (const status of [404, 200, 400]) {
    await assert.rejects(apiRequest("/auth/me"), {
      status,
      code: "INVALID_RESPONSE",
    });
  }
});

test("서버 렌더링, 외부 경로, 앱 인증에는 요청을 보내지 않는다", async (t) => {
  const requests = mockApi(t);
  for (const path of [
    "https://example.com",
    "//example.com",
    "/../admin",
    "/%2e%2e/admin",
    "/app/auth/login",
  ]) {
    await assert.rejects(apiRequest(path, { method: "POST" }), TypeError);
  }
  delete globalThis.window;
  await assert.rejects(apiRequest("/auth/me"), /브라우저/);
  assert.equal(requests.length, 0);
});
