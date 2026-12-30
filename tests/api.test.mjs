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
const { listRegions } = await import("../app/_lib/api/regions.ts");
const { login, logout, currentSession, memberRequest, startSocialLogin, completeSocialSignup } =
  await import("../app/_lib/api/session.ts");
const { signUp, resendVerification, confirmEmail } =
  await import("../app/_lib/api/signup.ts");
const { passwordHint, parseMailLink } =
  await import("../app/_lib/api/auth-input.ts");
const { requestPasswordReset, confirmPasswordReset } =
  await import("../app/_lib/api/password-reset.ts");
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

const owner = { id: "ea17cf2a-d61e-4e11-97e7-f61ff80deb53", role: "OWNER" };

const province = { id: "4700000000", name: "경상북도", level: "SIDO", parentId: null };
const city = { id: "4719000000", name: "구미시", level: "SIGUNGU", parentId: province.id };
const town = { id: "4719010900", name: "형곡동", level: "EUPMYEONDONG", parentId: city.id };

test("지역은 최상위부터 바로 위 코드로만 조회하고 서버 순서와 공개 필드를 유지한다", async (t) => {
  const second = { ...town, id: "4719010100", name: "원평동" };
  const requests = mockApi(
    t,
    Response.json({ items: [province], nextCursor: null }),
    Response.json({ items: [city], nextCursor: null }),
    Response.json({ items: [{ ...town, ignored: true }, second], nextCursor: null }),
  );
  assert.deepEqual(await listRegions(owner, null), [province]);
  assert.deepEqual(await listRegions(owner, province), [city]);
  assert.deepEqual(await listRegions(owner, city), [town, second]);
  assert.deepEqual(calls(requests), [
    "GET /regions",
    "GET /regions?parentId=4700000000",
    "GET /regions?parentId=4719000000",
  ]);
  assert.ok(requests.every((request) => request.cache === "no-store" && !request.body));
});

test("지원 지역이 없는 경우와 서버 장애를 구분하고 예시 지역으로 대체하지 않는다", async (t) => {
  mockApi(t, Response.json({ items: [], nextCursor: null }), problem(503, "UNAVAILABLE"));
  assert.deepEqual(await listRegions(owner, city), []);
  await assert.rejects(listRegions(owner, city), { status: 503 });
});

test("중복 코드, 잘못된 단계·부모·형식과 불완전한 지역 응답을 거부한다", async (t) => {
  const invalid = [
    null,
    { items: [town] },
    { items: [town], nextCursor: "next" },
    { items: {}, nextCursor: null },
    ...[
      [town, town],
      [{ ...town, id: 4719010900 }],
      [{ ...town, id: "47190109ab" }],
      [{ ...town, parentId: province.id }],
      [{ ...town, level: "SIGUNGU" }],
      [{ ...town, name: " " }],
    ].map((items) => ({ items, nextCursor: null })),
  ];
  mockApi(t, ...invalid.map((value) => Response.json(value)));
  for (const value of invalid)
    await assert.rejects(listRegions(owner, city), { code: "INVALID_RESPONSE" }, JSON.stringify(value));
});

test("잘못된 부모와 취소된 지역 요청은 서버에 보내지 않는다", async (t) => {
  const requests = mockApi(t);
  await assert.rejects(listRegions(owner, town), TypeError);
  await assert.rejects(listRegions(owner, { ...city, id: 4719000000 }), TypeError);
  await assert.rejects(listRegions(owner, { ...city, id: "구미시" }), TypeError);
  await assert.rejects(listRegions(owner, city, AbortSignal.abort()), { name: "AbortError" });
  assert.equal(requests.length, 0);
});

test("세션이 만료되면 지역 조회도 기존 회원 확인 절차를 거쳐 같은 부모만 재조회한다", async (t) => {
  const requests = mockApi(
    t,
    expired(),
    Response.json(owner),
    Response.json({ items: [town], nextCursor: null }),
  );
  assert.deepEqual(await listRegions(owner, city), [town]);
  assert.deepEqual(calls(requests), [
    "GET /regions?parentId=4719000000",
    "GET /auth/me",
    "GET /regions?parentId=4719000000",
  ]);
});

/** 재발급이 허용된 유일한 오류다. */
function expired() {
  return problem(401, "AUTH_ACCESS_EXPIRED");
}

/** 요청 메서드, 순서와 횟수를 한꺼번에 확인한다. */
function calls(requests) {
  return requests.map(
    ({ method, url }) => method + " " + url.slice("/api/v1".length),
  );
}

test("로그인 유지 선택을 전달하고 현재 회원 조회로 확인한 필드만 반환한다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    Response.json(owner),
    Response.json({ ...owner, other: "ignored" }),
  );
  const input = {
    email: "  sample@example.com ",
    password: " fixture ",
    rememberMe: true,
  };
  assert.deepEqual(await login({ ...input, role: "INSTRUCTOR" }), owner);
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /auth/login",
    "GET /auth/me",
  ]);
  assert.deepEqual(JSON.parse(requests[1].body), {
    ...input,
    email: input.email.trim(),
  });
  assert.equal(requests[1].headers.get("X-Test-CSRF"), "first");
});

test("잘못된 자격 증명, 미인증, 정지, 시도 제한, 장애는 로그인 재요청 없이 전달한다", async (t) => {
  const cases = [
    [401, "AUTH_INVALID_CREDENTIALS"],
    [403, "AUTH_EMAIL_UNVERIFIED"],
    [403, "ACCOUNT_SUSPENDED"],
    [429, "AUTH_LOGIN_LIMITED"],
    [503, "SERVICE_UNAVAILABLE"],
  ];
  const requests = mockApi(
    t,
    ...cases.flatMap(([status, code]) => [csrf(), problem(status, code)]),
  );
  for (const [status, code] of cases) {
    await assert.rejects(
      login({
        email: "sample@example.com",
        password: "fixture",
        rememberMe: false,
      }),
      { status, code },
    );
  }
  assert.deepEqual(
    calls(requests),
    cases.flatMap(() => ["GET /auth/csrf", "POST /auth/login"]),
  );
});

test("현재 회원의 번호, 역할 또는 로그인한 계정이 다르면 거절한다", async (t) => {
  mockApi(
    t,
    Response.json({ ...owner, id: "invalid" }),
    Response.json({ ...owner, role: "UNKNOWN" }),
    csrf(),
    Response.json(owner),
    Response.json({ ...owner, role: "OPERATOR" }),
  );
  await assert.rejects(currentSession(), { code: "INVALID_RESPONSE" });
  await assert.rejects(currentSession(), { code: "INVALID_RESPONSE" });
  await assert.rejects(
    login({
      email: "sample@example.com",
      password: "fixture",
      rememberMe: false,
    }),
    { code: "AUTH_LOGIN_REQUIRED" },
  );
});

test("동시 조회와 업무 요청의 만료는 한 번만 갱신하고 원래 요청을 각각 한 번만 재시도한다", async (t) => {
  const requests = mockApi(
    t,
    expired(),
    expired(),
    expired(),
    csrf(),
    Response.json(owner),
    Response.json(owner),
    Response.json({ ok: 1 }),
    Response.json({ ok: 2 }),
  );
  const result = await Promise.all([
    memberRequest(owner, "/first"),
    memberRequest(owner, "/second"),
  ]);
  assert.deepEqual(result, [{ ok: 1 }, { ok: 2 }]);
  assert.deepEqual(calls(requests), [
    "GET /first",
    "GET /second",
    "GET /auth/me",
    "GET /auth/csrf",
    "POST /auth/refresh",
    "GET /auth/me",
    "GET /first",
    "GET /second",
  ]);
});

test("이미 다른 탭에서 갱신했다면 변경 요청에 새 CSRF만 받아 한 번 다시 보낸다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    expired(),
    Response.json(owner),
    csrf("next"),
    Response.json({ ok: true }),
  );
  await memberRequest(owner, "/academies", {
    method: "POST",
    body: { version: 2 },
  });
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /academies",
    "GET /auth/me",
    "GET /auth/csrf",
    "POST /academies",
  ]);
  assert.equal(requests[4].body, requests[1].body);
  assert.equal(requests[4].headers.get("X-Test-CSRF"), "next");
});

test("갱신을 기다리던 요청 하나가 취소돼도 다른 요청은 같은 세션으로 복구된다", async (t) => {
  const controller = new AbortController();
  const urls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    urls.push(url);
    if (url.endsWith("/auth/csrf")) return csrf();
    if (url.endsWith("/auth/refresh")) {
      controller.abort();
      return Response.json(owner);
    }
    if (urls.length <= 3) return expired();
    if (url.endsWith("/auth/me")) return Response.json(owner);
    return Response.json({ ok: true });
  });
  const stopped = memberRequest(owner, "/stopped", {
    signal: controller.signal,
  });
  const active = memberRequest(owner, "/active");
  await assert.rejects(stopped, { name: "AbortError" });
  assert.deepEqual(await active, { ok: true });
  assert.equal(urls.filter((url) => url.endsWith("/auth/refresh")).length, 1);
  assert.equal(urls.filter((url) => url.endsWith("/stopped")).length, 1);
  assert.equal(urls.filter((url) => url.endsWith("/active")).length, 2);
});

test("계정이 바뀌면 이전 회원의 요청을 다시 보내지 않는다", async (t) => {
  const requests = mockApi(
    t,
    expired(),
    Response.json({ ...owner, id: "ea17cf2a-d61e-4e11-97e7-f61ff80deb54" }),
  );
  await assert.rejects(memberRequest(owner, "/academies"), {
    code: "AUTH_LOGIN_REQUIRED",
  });
  assert.deepEqual(calls(requests), ["GET /academies", "GET /auth/me"]);
});

test("로그인 필요, 권한 없음, 503과 네트워크 오류는 갱신이나 로그아웃을 유발하지 않는다", async (t) => {
  const requests = mockApi(
    t,
    problem(401, "AUTH_LOGIN_REQUIRED"),
    problem(403, "AUTH_FORBIDDEN"),
    problem(503, "SERVICE_UNAVAILABLE"),
    new TypeError("offline"),
  );
  for (const code of [
    "AUTH_LOGIN_REQUIRED",
    "AUTH_FORBIDDEN",
    "SERVICE_UNAVAILABLE",
    "NETWORK_ERROR",
  ])
    await assert.rejects(currentSession(), { code });
  assert.deepEqual(calls(requests), Array(4).fill("GET /auth/me"));
});

test("재발급 503은 현재 요청들만 실패하고 사용자가 다시 조회하면 복구된다", async (t) => {
  const requests = mockApi(
    t,
    expired(),
    csrf(),
    problem(503, "SERVICE_UNAVAILABLE"),
    expired(),
    csrf(),
    Response.json(owner),
    Response.json(owner),
  );
  await Promise.all(
    [currentSession(), currentSession()].map((request) =>
      assert.rejects(request, { status: 503 }),
    ),
  );
  assert.equal(requests.length, 3);
  assert.deepEqual(await currentSession(), owner);
  assert.equal(requests.length, 7);
});

test("재발급과 재시도가 다시 만료돼도 반복하지 않는다", async (t) => {
  const requests = mockApi(
    t,
    expired(),
    csrf(),
    expired(),
    expired(),
    csrf(),
    Response.json(owner),
    expired(),
    expired(),
    Response.json(owner),
    expired(),
  );
  await assert.rejects(currentSession(), { code: "AUTH_ACCESS_EXPIRED" });
  assert.equal(requests.length, 3);
  await assert.rejects(currentSession(), { code: "AUTH_ACCESS_EXPIRED" });
  assert.equal(requests.length, 7);
  await assert.rejects(memberRequest(owner, "/one"), {
    code: "AUTH_ACCESS_EXPIRED",
  });
  assert.equal(requests.length, 10);
});

test("로그아웃 장애는 자동 재전송하지 않고 직접 재시도한 204만 성공으로 처리한다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    problem(503, "SERVICE_UNAVAILABLE"),
    csrf(),
    new Response(null, { status: 204 }),
  );
  await assert.rejects(logout(), { status: 503 });
  assert.equal(requests.length, 2);
  await logout();
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /auth/logout",
    "GET /auth/csrf",
    "POST /auth/logout",
  ]);
});

test("인증 요청은 업무 API의 재시도 경로에 들어가지 않으며 SSR에서 세션을 갱신하지 않는다", async (t) => {
  const requests = mockApi(t);
  await assert.rejects(
    memberRequest(owner, "/auth/refresh", { method: "POST" }),
    TypeError,
  );
  delete globalThis.window;
  await assert.rejects(currentSession(), /브라우저/);
  assert.equal(requests.length, 0);
});

const registration = {
  role: "owner",
  email: " owner@example.com ",
  password: " 12345678 ",
  requiredConsent: true,
  updatesConsent: false,
};

for (const [provider, endpoint, other] of [
  ["google", "https://accounts.google.com/o/oauth2/v2/auth", "https://nid.naver.com/oauth2/authorize"],
  ["naver", "https://nid.naver.com/oauth2/authorize", "https://accounts.google.com/o/oauth2/v2/auth"],
]) {
  test(`${provider} 인증은 CSRF와 로그인 유지 여부만 보내고 서버의 인가 주소를 보존한다`, async (t) => {
    const authorizationUrl = endpoint + "?state=sample&scope=openid&extra=a%20b";
    const requests = mockApi(
      t,
      csrf(),
      Response.json({ authorizationUrl }),
      csrf(),
      Response.json({ authorizationUrl }),
    );
    for (const remember of [false, true])
      assert.equal(await startSocialLogin(provider, remember), authorizationUrl);
    assert.deepEqual(calls(requests), [
      "GET /auth/csrf",
      `POST /auth/social/${provider}/start`,
      "GET /auth/csrf",
      `POST /auth/social/${provider}/start`,
    ]);
    assert.equal(requests[1].headers.get("X-Test-CSRF"), "first");
    assert.deepEqual(JSON.parse(requests[1].body), { rememberMe: false });
    assert.deepEqual(JSON.parse(requests[3].body), { rememberMe: true });
  });

  test(`${provider} 복귀 주소는 같은 사이트의 해당 제공자 콜백만 허용한다`, async (t) => {
    window.location = { origin: "https://www.baton26.kr" };
    const path = "/api/v1/auth/social/" + provider + "/callback";
    const callback = window.location.origin + path;
    const target = endpoint + "?state=sample&redirect_uri=";
    const urls = [
      target + encodeURIComponent(callback),
      target + "https://example.invalid" + path,
      target + callback + "/other",
      target + callback + "&redirect_uri=" + callback,
    ];
    mockApi(
      t,
      ...urls.flatMap((authorizationUrl) => [csrf(), Response.json({ authorizationUrl })]),
    );
    assert.equal(await startSocialLogin(provider, false), urls[0]);
    for (const url of urls.slice(1))
      await assert.rejects(startSocialLogin(provider, false), { code: "INVALID_RESPONSE" }, url);
  });

  test(`${provider} 인증은 다른 제공자·잘못된 주소를 거부하고 비활성 응답을 재시도하지 않는다`, async (t) => {
    const { origin, pathname } = new URL(endpoint);
    const invalid = [
      "not an address",
      "javascript:void(0)",
      other + "?state=x",
      origin + "/?state=x",
      origin + ".example.org" + pathname + "?state=x",
      endpoint.replace("https:", "http:") + "?state=x",
      endpoint.replace("https://", "https://guest@") + "?state=x",
      endpoint,
      endpoint + "?state=%20",
      endpoint + "?state=x&state=y",
      endpoint + "?state=x#extra",
      null,
    ];
    const requests = mockApi(
      t,
      ...invalid.flatMap((authorizationUrl) => [
        csrf(),
        Response.json({ authorizationUrl }),
      ]),
      csrf(),
      problem(404, "AUTH_SOCIAL_UNAVAILABLE"),
    );
    for (const url of invalid)
      await assert.rejects(
        startSocialLogin(provider, false),
        { code: "INVALID_RESPONSE" },
        String(url),
      );
    await assert.rejects(startSocialLogin(provider, false), {
      code: "AUTH_SOCIAL_UNAVAILABLE",
    });
    assert.equal(requests.length, (invalid.length + 1) * 2);
  });
}

test("미지원 로그인 수단은 인증 요청을 보내지 않는다", async (t) => {
  const requests = mockApi(t);
  for (const provider of ["kakao", "other", "constructor"])
    await assert.rejects(startSocialLogin(provider, false), TypeError);
  assert.equal(requests.length, 0);
});

test("소셜 가입은 역할과 동의한 약관만 보내고 쿠키로 같은 회원을 확인한다", async (t) => {
  const teacher = { ...owner, role: "INSTRUCTOR" };
  const requests = mockApi(
    t,
    csrf(),
    Response.json(owner, { status: 201 }),
    Response.json(owner),
    csrf(),
    Response.json(teacher, { status: 201 }),
    Response.json(teacher),
  );
  const required = [
    { type: "SERVICE_TERMS", version: "0.1" },
    { type: "PRIVACY_POLICY", version: "0.1" },
  ];
  // 이메일 가입 객체를 넘겨도 자격 증명과 제공자 정보가 전송되어서는 안 된다.
  assert.deepEqual(
    await completeSocialSignup({ ...registration, provider: "GOOGLE" }),
    owner,
  );
  assert.deepEqual(
    await completeSocialSignup({
      ...registration,
      provider: "NAVER",
      role: "instructor",
      updatesConsent: true,
    }),
    teacher,
  );
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /accounts/social",
    "GET /auth/me",
    "GET /auth/csrf",
    "POST /accounts/social",
    "GET /auth/me",
  ]);
  assert.deepEqual(JSON.parse(requests[1].body), {
    role: "OWNER",
    agreedTerms: required,
  });
  assert.deepEqual(JSON.parse(requests[4].body), {
    role: "INSTRUCTOR",
    agreedTerms: [...required, { type: "MARKETING_EMAIL", version: "0.1" }],
  });
});

test("소셜 가입은 잘못된 역할·미동의를 차단하고 만료·가입 중지·중복·응답 유실 때 자동 제출하지 않는다", async (t) => {
  const failures = [
    [400, "REQUEST_INVALID"],
    [400, "AUTH_SOCIAL_INVALID"],
    [403, "ACCOUNT_SIGNUP_DISABLED"],
    [409, "ACCOUNT_SOCIAL_ALREADY_REGISTERED"],
    [503, "SERVICE_UNAVAILABLE"],
  ];
  const requests = mockApi(
    t,
    ...failures.flatMap(([status, code]) => [csrf(), problem(status, code)]),
    csrf(),
    new Error("offline"),
  );
  await assert.rejects(
    completeSocialSignup({ ...registration, role: "operator" }),
    TypeError,
  );
  await assert.rejects(
    completeSocialSignup({ ...registration, requiredConsent: false }),
    TypeError,
  );
  assert.equal(requests.length, 0);
  for (const [status, code] of failures)
    await assert.rejects(completeSocialSignup(registration), { status, code });
  await assert.rejects(completeSocialSignup(registration), {
    code: "NETWORK_ERROR",
  });
  assert.equal(requests.length, (failures.length + 1) * 2);
});

test("소셜 가입 응답이 201이 아니거나 요청 역할·쿠키 계정이 다르면 이동하지 않는다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    Response.json(owner),
    csrf(),
    Response.json({ ...owner, role: "OPERATOR" }, { status: 201 }),
    csrf(),
    Response.json(owner, { status: 201 }),
    Response.json({ ...owner, role: "INSTRUCTOR" }),
    csrf(),
    Response.json(owner, { status: 201 }),
    problem(401, "AUTH_LOGIN_REQUIRED"),
  );
  for (const code of [
    "INVALID_RESPONSE",
    "INVALID_RESPONSE",
    "AUTH_LOGIN_REQUIRED",
    "AUTH_LOGIN_REQUIRED",
  ])
    await assert.rejects(completeSocialSignup(registration), { code });
  assert.equal(requests.length, 10);
});

test("원장과 강사 가입은 항목별 약관과 버전만 보내고, 가입 직후 로그인하지 않는다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    Response.json({ id: owner.id }, { status: 201 }),
    csrf(),
    Response.json({ id: owner.id }, { status: 201 }),
  );
  assert.equal(await signUp(registration), undefined);
  await signUp({ ...registration, role: "instructor", updatesConsent: true });
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /accounts",
    "GET /auth/csrf",
    "POST /accounts",
  ]);
  const terms = [
    { type: "SERVICE_TERMS", version: "0.1" },
    { type: "PRIVACY_POLICY", version: "0.1" },
  ];
  const input = {
    role: "OWNER",
    email: "owner@example.com",
    password: registration.password,
    agreedTerms: terms,
  };
  assert.deepEqual(JSON.parse(requests[1].body), input);
  assert.deepEqual(JSON.parse(requests[3].body), {
    ...input,
    role: "INSTRUCTOR",
    agreedTerms: [...terms, { type: "MARKETING_EMAIL", version: "0.1" }],
  });
});

test("운영자 가입과 필수 동의 없는 가입은 전송하지 않는다", async (t) => {
  const requests = mockApi(t);
  await assert.rejects(
    signUp({ ...registration, role: "operator" }),
    TypeError,
  );
  await assert.rejects(
    signUp({ ...registration, requiredConsent: false, updatesConsent: true }),
    TypeError,
  );
  assert.equal(requests.length, 0);
});

test("가입과 재설정 비밀번호는 UTF-16 기준 8자 이상이고 UTF-8 기준 72바이트 이하다", () => {
  assert.match(passwordHint("a".repeat(7)), /8자/);
  assert.equal(passwordHint("a".repeat(8)), undefined);
  assert.equal(passwordHint("가".repeat(24)), undefined);
  assert.match(passwordHint("가".repeat(24) + "a"), /72바이트/);
  assert.equal(passwordHint("🍎".repeat(4)), undefined);
  assert.match(passwordHint("🍎".repeat(19)), /72바이트/);
});

test("가입은 회원 번호가 포함된 201만 성공이며 중복과 약관 검증 오류는 유지한다", async (t) => {
  const errors = [
    { field: "agreedTerms", code: "INVALID", message: "약관을 확인해 주세요." },
  ];
  const requests = mockApi(
    t,
    csrf(),
    Response.json({ id: owner.id }),
    csrf(),
    Response.json({ id: 3 }, { status: 201 }),
    csrf(),
    problem(409, "ACCOUNT_EMAIL_ALREADY_REGISTERED"),
    csrf(),
    problem(400, "REQUEST_INVALID", errors),
  );
  await assert.rejects(signUp(registration), {
    code: "INVALID_RESPONSE",
    status: 200,
  });
  await assert.rejects(signUp(registration), {
    code: "INVALID_RESPONSE",
    status: 201,
  });
  await assert.rejects(signUp(registration), {
    code: "ACCOUNT_EMAIL_ALREADY_REGISTERED",
    status: 409,
  });
  await assert.rejects(signUp(registration), {
    code: "REQUEST_INVALID",
    errors,
  });
  assert.equal(requests.length, 8);
});

const challenge = {
  action: "verify-email",
  challengeId: owner.id,
  token: "a".repeat(41) + "-_",
};
const fragment =
  "#action=verify-email&challengeId=" +
  challenge.challengeId +
  "&token=" +
  challenge.token;

test("메일 링크를 열 때 중복·손상 값과 알 수 없는 목적은 거절하고 서버에 보내지 않는다", (t) => {
  const requests = mockApi(t);
  assert.deepEqual(parseMailLink(fragment), challenge);
  for (const bad of [
    "",
    fragment.slice(1),
    fragment.replace("#", "?"),
    fragment.replace("verify-email", "unknown"),
    fragment.replace(owner.id, "bad"),
    fragment.slice(0, -1),
    fragment + "_",
    fragment.replace("-_", "+/"),
    fragment + "&token=other",
    fragment + "&action=verify-email",
    fragment + "&challengeId=" + owner.id,
  ])
    assert.equal(parseMailLink(bad), null);
  assert.equal(requests.length, 0);
});

test("재발송과 명시적 인증은 각각 정해진 값만 본문에 보내고 204에서 종료한다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    new Response(null, { status: 204 }),
    csrf(),
    new Response(null, { status: 204 }),
  );
  assert.equal(await resendVerification(registration.email), undefined);
  assert.equal(await confirmEmail(challenge), undefined);
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /email-verifications/resend",
    "GET /auth/csrf",
    "POST /email-verifications/confirm",
  ]);
  assert.deepEqual(JSON.parse(requests[1].body), {
    email: "owner@example.com",
  });
  assert.deepEqual(JSON.parse(requests[3].body), {
    challengeId: challenge.challengeId,
    token: challenge.token,
  });
  assert.equal(requests[3].headers.get("X-Test-CSRF"), "first");
});

test("비정상 성공과 만료·일시 장애는 자동 재전송하거나 성공으로 처리하지 않는다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    new Response(null, { status: 202 }),
    csrf(),
    Response.json({}),
    csrf(),
    problem(400, "ACCOUNT_EMAIL_VERIFICATION_INVALID"),
    csrf(),
    problem(503, "SERVICE_UNAVAILABLE"),
  );
  await assert.rejects(resendVerification(registration.email), {
    code: "INVALID_RESPONSE",
    status: 202,
  });
  await assert.rejects(confirmEmail(challenge), {
    code: "INVALID_RESPONSE",
    status: 200,
  });
  await assert.rejects(confirmEmail(challenge), {
    code: "ACCOUNT_EMAIL_VERIFICATION_INVALID",
    status: 400,
  });
  await assert.rejects(confirmEmail(challenge), { status: 503 });
  assert.equal(requests.length, 8);
});

const resetFragment = fragment.replace("verify-email", "reset-password");
const resetChallenge = { ...challenge, action: "reset-password" };

test("메일 링크를 읽어도 서버로 요청하지 않고 가입 인증과 재설정의 목적을 바꿔 쓸 수 없다", async (t) => {
  const requests = mockApi(t);
  assert.deepEqual(parseMailLink(resetFragment), resetChallenge);
  for (const broken of [
    resetFragment.slice(1),
    resetFragment.replace("#", "?"),
    resetFragment + "&action=verify-email",
    resetFragment + "&token=other",
    resetFragment.replace(owner.id, ""),
    resetFragment.slice(0, -1),
    resetFragment + "&extra=1",
  ])
    assert.equal(parseMailLink(broken), null);
  await assert.rejects(confirmEmail(resetChallenge), TypeError);
  await assert.rejects(
    confirmPasswordReset(challenge, registration.password),
    TypeError,
  );
  assert.equal(requests.length, 0);
});

test("재설정 메일 요청은 이메일만 담고 발송 여부와 무관하게 빈 202를 접수로 처리한다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    new Response(null, { status: 202 }),
    csrf(),
    new Response(null, { status: 202 }),
  );
  for (const email of [registration.email, "unknown@example.com"]) {
    assert.equal(await requestPasswordReset(email), undefined);
    const post = requests.at(-1);
    assert.deepEqual(JSON.parse(post.body), { email: email.trim() });
    assert.equal(post.headers.get("X-Test-CSRF"), "first");
  }
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /password-resets",
    "GET /auth/csrf",
    "POST /password-resets",
  ]);
});

test("완료는 명시적 제출로만 일어나며 비밀번호 공백을 보존하고 자동 로그인하지 않는다", async (t) => {
  const requests = mockApi(t, csrf(), new Response(null, { status: 204 }));
  await confirmPasswordReset(
    { ...resetChallenge, email: registration.email },
    registration.password,
  );
  assert.deepEqual(calls(requests), [
    "GET /auth/csrf",
    "POST /password-resets/confirm",
  ]);
  assert.deepEqual(JSON.parse(requests[1].body), {
    challengeId: owner.id,
    token: challenge.token,
    password: registration.password,
  });
  assert.equal(requests[1].headers.get("X-Test-CSRF"), "first");
  assert.equal(requests[1].cache, "no-store");
  assert.equal(requests[1].credentials, "same-origin");
});

test("재설정은 규격에 맞지 않는 응답을 접수나 변경 성공으로 표시하지 않는다", async (t) => {
  const requests = mockApi(
    t,
    csrf(),
    new Response(null, { status: 204 }),
    csrf(),
    Response.json({ sent: true }, { status: 202 }),
    csrf(),
    new Response(null, { status: 202 }),
  );
  await assert.rejects(requestPasswordReset(registration.email), {
    code: "INVALID_RESPONSE",
    status: 204,
  });
  await assert.rejects(requestPasswordReset(registration.email), {
    code: "INVALID_RESPONSE",
    status: 202,
  });
  await assert.rejects(
    confirmPasswordReset(resetChallenge, registration.password),
    { code: "INVALID_RESPONSE", status: 202 },
  );
  assert.equal(requests.length, 6);
});

test("재설정의 이메일·비밀번호 오류, 링크 만료와 전송 장애를 보존하고 재시도하지 않는다", async (t) => {
  const emailErrors = [
    { field: "email", code: "EMAIL", message: "이메일을 확인해 주세요." },
  ];
  const passwordErrors = [
    { field: "password", code: "SIZE", message: "길이를 확인해 주세요." },
  ];
  const requests = mockApi(
    t,
    csrf(),
    problem(400, "REQUEST_INVALID", emailErrors),
    csrf(),
    problem(400, "REQUEST_INVALID", passwordErrors),
    csrf(),
    problem(400, "AUTH_RESET_INVALID"),
    csrf(),
    problem(503, "SERVICE_UNAVAILABLE"),
    csrf(),
    new Error("테스트 전송 실패"),
  );
  await assert.rejects(requestPasswordReset("invalid"), {
    errors: emailErrors,
  });
  await assert.rejects(confirmPasswordReset(resetChallenge, "short"), {
    errors: passwordErrors,
  });
  await assert.rejects(
    confirmPasswordReset(resetChallenge, registration.password),
    { status: 400, code: "AUTH_RESET_INVALID" },
  );
  await assert.rejects(requestPasswordReset(registration.email), {
    status: 503,
  });
  await assert.rejects(
    confirmPasswordReset(resetChallenge, registration.password),
    { code: "NETWORK_ERROR" },
  );
  assert.equal(requests.length, 10);
});
