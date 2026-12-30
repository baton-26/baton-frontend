import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = new URL("../", import.meta.url);
const headerModule =
  "data:text/javascript," +
  encodeURIComponent(`
  const jar = new Map();
  /** 테스트 요청의 쿠키만 메모리에서 관리한다. */
  export function cookies() {
    return {
      has: name => jar.has(name),
      get: name => jar.get(name),
      set: (name,value,options) => jar.set(name,{value,...options}),
      delete: name => jar.delete(name)
    };
  }
`);
const hooks = registerHooks({
  /** Node에서 접근 정책의 의존성만 프로젝트의 TypeScript 경로로 읽는다. */
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only")
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    if (specifier === "next/headers")
      return { url: headerModule, shortCircuit: true };
    if (specifier === "next/server")
      return nextResolve("next/server.js", context);
    // 외부 패키지 내부의 상대 경로에는 프로젝트의 .ts 확장자 규칙을 적용하지 않는다.
    const local =
      context.parentURL?.startsWith(base.href) &&
      !context.parentURL.includes("/node_modules/");
    if (local && (specifier.startsWith("./") || specifier.startsWith("../")) && !specifier.endsWith(".ts"))
      specifier += ".ts";
    if (local && specifier.startsWith("@/"))
      specifier = new URL(specifier.slice(2) + ".ts", base).href;
    const result = nextResolve(specifier, context);
    return result.url.startsWith(base.href) && result.url.endsWith(".ts")
      ? { ...result, format: "module-typescript" }
      : result;
  },
});
const { canVisit, pageLabel, privatePages, returnPath, roleHome } =
  await import("../app/_lib/access.ts");
const { rememberSocialReturn, socialReturn, clearSocialReturn, consumeSocialError } =
  await import("../app/_lib/social-return.ts");
const { sessionMessage, socialSignupMessage } =
  await import("../components/session-message.ts");
const { ApiError } = await import("../app/_lib/api/problem.ts");
const { DEFAULT_JOB, jobChanges } =
  await import("../components/job-conditions.ts");
const { selectLocalities } =
  await import("../components/member/region-selection.ts");

test("이름이 같은 읍·면·동도 코드로 구분하고 현재 시·군·구만 선택·해제한다", () => {
  const province = { id: "4700000000", name: "경상북도" };
  const city = { id: "4719000000", name: "구미시" };
  const town = { id: "4719010900", name: "형곡동", parentId: city.id };
  const other = {
    id: "9999910100",
    parentId: "9999900000",
    label: "테스트도 예시군 형곡동",
  };
  const selected = selectLocalities(
    [other],
    province,
    city,
    [town],
    [town.id, town.id, other.id],
  );
  assert.deepEqual(selected, [
    other,
    { id: town.id, parentId: city.id, label: "경상북도 구미시 형곡동" },
  ]);
  assert.deepEqual(selectLocalities(selected, province, city, [town], []), [
    other,
  ]);
});

test("구인 검토에는 저장한 공고와 달라진 조건만 남고 단기 종료일 삭제도 표시한다", () => {
  const original = {
    ...DEFAULT_JOB,
    duration: "단기 근무",
    endDate: "2027-03-31",
  };
  assert.deepEqual(jobChanges(original, structuredClone(original)), []);
  const changed = jobChanges(original, {
    ...DEFAULT_JOB,
    board: true,
    region: "경상북도 칠곡군 왜관읍",
    dayTimes: { ...DEFAULT_JOB.dayTimes, 수: { start: "13:00", end: "17:00" } },
  });
  assert.equal(changed.find((row) => row.label === "종료일")?.to, "없음");
  assert.equal(changed.find((row) => row.label === "게시판 공개")?.to, "공개");
  assert.match(changed.find((row) => row.label === "일정").to, /13:00/);
  assert.match(changed.find((row) => row.label === "근무 지역").from, /인동동/);
  assert.equal(
    changed.some((row) => row.label === "급여"),
    false,
  );
});

const { adminMatchPreview } =
  await import("../components/admin/match-preview.ts");

test("운영자 대리 기록은 지정된 지난 면접에만 열리고 다른 매칭의 결과를 표시하지 않는다", () => {
  for (const [number, scenario] of [
    [null, null],
    ["482131", "scheduling"],
    ["482167", "operator-past"],
  ]) {
    const match = adminMatchPreview(number, scenario, "채용");
    assert.equal(match.canRecord, false);
    assert.equal(match.interview, null);
    assert.equal(match.result, undefined);
  }
  assert.equal(adminMatchPreview("000000", "operator-past"), null);
  const histories = [
    adminMatchPreview("482131", null),
    adminMatchPreview("482167", null),
    adminMatchPreview("482131", "operator-past"),
  ].map((match) => match.historySection);
  assert.equal(new Set(histories).size, histories.length);
  assert.equal(adminMatchPreview("482131", "operator-past").canRecord, true);
  assert.equal(
    adminMatchPreview("482131", "operator-past", "아직 결정 전").canRecord,
    true,
  );
  for (const result of ["채용", "미채용", "매칭 종료", "면접 일정 다시 잡기"]) {
    const match = adminMatchPreview("482131", "operator-past", result);
    assert.equal(match.result, result);
    assert.equal(match.canRecord, false);
  }
});

test("역할별 개인 화면과 공통 메뉴의 허용 범위가 일치한다", () => {
  for (const role of ["OWNER", "INSTRUCTOR", "OPERATOR"]) {
    const home = roleHome[role];
    for (const path of Object.keys(privatePages)) {
      const permitted =
        path === home ||
        path.startsWith(home + "/") ||
        path === "/account" ||
        (role !== "OPERATOR" &&
          [
            "/notifications",
            "/notifications/notices",
            "/proposals",
            "/matches/[matchId]",
            "/interviews",
            "/account/protection",
          ].includes(path));
      assert.equal(canVisit(role, path), permitted, role + " " + path);
    }
  }
  assert.equal(pageLabel("OWNER", "/proposals"), "추천된 강사");
  assert.equal(pageLabel("INSTRUCTOR", "/proposals"), "추천 공고");
  const subject = "11111111-1111-4111-8111-111111111111";
  const match = "/notifications/notices?caseId=" + subject;
  assert.equal(returnPath(match, "INSTRUCTOR"), match);
  assert.equal(returnPath(match, "OPERATOR"), "/admin");
  assert.equal(returnPath(match + "&jobRequestId=" + subject), undefined);
  const failures = "/admin/email-deliveries";
  assert.equal(returnPath(failures, "OPERATOR"), failures);
  assert.equal(returnPath(failures, "OWNER"), "/owner");
  assert.equal(returnPath(failures, "INSTRUCTOR"), "/instructor");
  assert.equal(returnPath(failures + "?role=operator"), undefined);
  assert.equal(canVisit("guest", "/account"), false);
  assert.equal(canVisit("OWNER", "/owner/unknown"), false);
});

test("로그인 복귀는 원래 경로를 보존하고 역할이 다르면 본인 홈을 연다", () => {
  for (const path of [
    "/owner/jobs/job-101",
    "/owner/jobs/BT-1048/candidates",
    "/owner/jobs/new",
    "/owner/academy",
  ]) {
    assert.equal(returnPath(path), path);
    assert.equal(returnPath(path, "OWNER"), path);
    assert.equal(returnPath(path, "INSTRUCTOR"), "/instructor");
  }
  assert.equal(returnPath("/admin", "INSTRUCTOR"), "/instructor");
  assert.equal(returnPath("/instructor/profile", "OWNER"), "/owner");
  assert.equal(returnPath("/notifications", "OPERATOR"), "/admin");
  assert.equal(returnPath("/proposals?role=owner", "INSTRUCTOR"), "/proposals");
  for (const path of [
    "/account?state=security",
    "/notifications?tab=unread",
    "/proposals?tab=past",
    "/jobs?subject=수학",
    "/jobs/BT-1048",
    "/jobs/BT-1",
    "/jobs/BT-2147483647?subject=ART&cursor=42",
  ])
    assert.equal(returnPath(path, "INSTRUCTOR"), path);
  for (const id of ["BT-0", "BT-01", "BT-2147483648", "BT-1/more", "job-101"])
    assert.equal(returnPath("/jobs/" + id), undefined);
});

/** 현재 탭의 임시 저장소를 테스트별로 분리하고 끝나면 복원한다. */
function mockSocialStorage(t) {
  const previous = Object.getOwnPropertyDescriptor(
    globalThis,
    "sessionStorage",
  );
  const values = new Map();
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      setItem: values.set.bind(values),
      getItem: values.get.bind(values),
      removeItem: values.delete.bind(values),
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "sessionStorage", previous);
    else delete globalThis.sessionStorage;
  });
  return values;
}

test("소셜 복귀 정보에는 마지막으로 선택한 제공자와 화면만 남고 서버가 확인한 역할이 우선한다", (t) => {
  const values = mockSocialStorage(t);
  rememberSocialReturn({ mode: "signup", provider: "google", role: "instructor", returnTo: "/instructor" });
  assert.equal(socialReturn().provider, "google");
  assert.equal(socialReturn(["naver"]), undefined);
  assert.equal(socialReturn([]), undefined);
  assert.equal(socialReturn(["google"]).role, "instructor");
  rememberSocialReturn({ mode: "login", provider: "naver", role: "owner", returnTo: "/owner/jobs/new" });
  assert.deepEqual(socialReturn(), {
    mode: "login",
    provider: "naver",
    role: "owner",
    returnTo: "/owner/jobs/new",
  });
  assert.equal(
    returnPath(socialReturn().returnTo, "INSTRUCTOR"),
    "/instructor",
  );
  const [key] = values.keys();
  assert.deepEqual(Object.keys(JSON.parse(values.get(key))).sort(), [
    "mode",
    "provider",
    "returnTo",
    "role",
    "savedAt",
  ]);
  values.set(
    key,
    JSON.stringify({
      provider: "naver",
      role: "operator",
      returnTo: "//external.invalid",
      savedAt: Date.now(),
    }),
  );
  assert.deepEqual(socialReturn(), {
    mode: "login",
    provider: "naver",
    role: "owner",
    returnTo: undefined,
  });
  for (const provider of ["kakao", "toString", undefined]) {
    values.set(key, JSON.stringify({ provider, savedAt: Date.now() }));
    assert.equal(socialReturn(), undefined);
  }
  values.set(
    key,
    JSON.stringify({ provider: "naver", returnTo: "/account", savedAt: Date.now() - 600000 }),
  );
  assert.equal(socialReturn(), undefined);
  values.set(key, "invalid");
  assert.equal(socialReturn(), undefined);
  clearSocialReturn();
  assert.equal(values.size, 0);
});

test("소셜 인증 취소는 현재 탭의 가입 화면만 한 번 복원하고 외부 주소를 무시한다", (t) => {
  const values = mockSocialStorage(t);
  rememberSocialReturn({
    mode: "signup", provider: "naver", role: "instructor", returnTo: "/account?state=alerts",
  });
  const cancel = new URLSearchParams("action=social-error&reason=cancelled");
  assert.deepEqual(consumeSocialError(cancel), {
    cancelled: true,
    href: "/auth?mode=signup&role=instructor&returnTo=%2Faccount%3Fstate%3Dalerts",
    label: "회원가입으로 돌아가기",
  });
  assert.equal(values.size, 0);
  assert.equal(consumeSocialError(cancel).href, "/auth?mode=login");
  rememberSocialReturn({
    mode: "login", provider: "google", role: "owner", returnTo: "//external.invalid",
  });
  assert.equal(consumeSocialError(cancel).href, "/auth?mode=login&role=owner");
});

test("실패, 미정, 중복 사유와 혼합된 메일 링크는 모두 일반 소셜 실패로 처리한다", (t) => {
  mockSocialStorage(t);
  for (const suffix of [
    "", "&reason=failed", "&reason=unknown", "&reason=cancelled&reason=failed",
    "&action=verify-email&reason=cancelled", "&reason=cancelled&token=unused",
  ]) {
    const error = consumeSocialError(new URLSearchParams("action=social-error" + suffix));
    assert.equal(error.cancelled, false);
    assert.equal(error.href, "/auth?mode=login");
  }
});

test("탈퇴 재인증 실패는 회원 보호로 연결하며 다른 복귀나 만료된 정보와 섞이지 않는다", (t) => {
  const values = mockSocialStorage(t);
  rememberSocialReturn({ mode: "withdrawal" });
  assert.equal(socialReturn(), undefined);
  for (const action of ["verify-email", "reset-password", "verify-notification-email", "social-login", "social-signup", "social-withdrawal"]) {
    assert.equal(consumeSocialError(new URLSearchParams({ action })), undefined);
  }
  const failed = new URLSearchParams("action=social-error&reason=failed");
  assert.deepEqual(consumeSocialError(failed), {
    cancelled: false, href: "/account/protection", label: "회원 보호로 돌아가기",
  });
  assert.equal(values.size, 0);
  rememberSocialReturn({ mode: "withdrawal" });
  const [key] = values.keys();
  values.set(key, JSON.stringify({ mode: "withdrawal", savedAt: Date.now() - 600000 }));
  assert.equal(consumeSocialError(failed).href, "/auth?mode=login");
  assert.equal(values.size, 0);
});

test("소셜 오류는 선택한 로그인 수단으로 안내하고 서버의 원문은 노출하지 않는다", () => {
  for (const name of ["Google", "네이버"]) {
    for (const code of ["AUTH_SOCIAL_UNAVAILABLE", "AUTH_SOCIAL_CANCELLED"]) {
      const message = sessionMessage(new ApiError(400, code, "private"), name);
      assert.ok(message.includes(name));
      assert.doesNotMatch(message, /private/);
    }
    for (const code of ["AUTH_SOCIAL_INVALID", "ACCOUNT_SOCIAL_ALREADY_REGISTERED", "NETWORK_ERROR"]) {
      const message = socialSignupMessage(new ApiError(400, code, "private"), name);
      assert.ok(message.includes(name));
      assert.doesNotMatch(message, /private/);
    }
  }
});

test("회원의 추천·면접 주소는 보존하고 운영자는 본인 홈으로 보낸다", () => {
  const id = "73e3e07a-c03b-4361-894f-d8149c86bc0e";
  for (const path of [
    "/matches/" + id,
    "/interviews?match=" + id,
    "/interviews?result=" + id,
    "/interviews?tab=results",
  ]) {
    assert.equal(returnPath(path), path);
    assert.equal(returnPath(path, "OWNER"), path);
    assert.equal(returnPath(path, "INSTRUCTOR"), path);
    assert.equal(returnPath(path, "OPERATOR"), "/admin");
  }
  for (const path of [
    "/matches/" + id + "/result",
    "/matches/" + id + "?role=owner",
    "/matches/[matchId]",
    "/interviews?match=482131",
    "/interviews?result=482131",
    "/owner/academy?verification=123",
    "/interviews?match=" + id + "&match=" + id,
    "/interviews?match=" + id + "&tab=results",
    "/interviews?tab=results&role=owner",
    "/interviews?tab=unknown",
  ])
    assert.equal(returnPath(path), undefined, path);
});

test("외부 주소, 역할 위조, 미등록 경로와 예시 상세를 로그인 복귀에서 제외한다", () => {
  for (const path of [
    null,
    ["/admin"],
    "//example.com",
    "https://example.com/owner",
    "/\\example.com",
    "/%2Fexample.com",
    "/admin/../owner",
    "/owner/jobs/[jobId]",
    "/owner/jobs/other",
    "/owner?role=owner",
    "/account?state=security&role=operator",
    "/jobs#private",
    "/jobs?\n",
    "/jobs?" + "x".repeat(2000),
    "/matches/482131",
    "/owner/jobs/job-101/candidates/teacher-482131",
  ])
    assert.equal(returnPath(path), undefined, String(path));
});

test("실제 세션과 운영 빌드에서는 개발용 세션과 예시 공고를 차단한다", async (t) => {
  // 쿠키 인터페이스만 대체하고 실제 세션 파일은 별도 임시 디렉터리에 만든다.
  const directory = await mkdtemp(join(tmpdir(), "baton-access-test-"));
  const env = {
    TMPDIR: process.env.TMPDIR,
    TEMP: process.env.TEMP,
    NODE_ENV: process.env.NODE_ENV,
  };
  t.after(async () => {
    hooks.deregister();
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(directory, { recursive: true, force: true });
  });
  process.env.TMPDIR = directory;
  process.env.TEMP = directory;
  process.env.NODE_ENV = "development";
  const { cookies } = await import("next/headers");
  const { signInBoardExample, signOutBoardExample } =
    await import("../app/jobs/_lib/actions.ts");
  const { currentPreview, readSession, sessionCookie, boardPreviewRoot } =
    await import("../app/jobs/_lib/preview-store.ts");
  const { publishedJobs } = await import("../app/jobs/_lib/published-jobs.ts");
  assert.ok(boardPreviewRoot.startsWith(directory));
  const jar = cookies();
  const now = Date.now();
  const live = { status: "live", canPreview: false };

  await t.test(
    "개발 서버의 비회원은 미리보기를 직접 열어야 공개 요약만 받는다",
    async () => {
      assert.deepEqual(await publishedJobs("guest", now), {
        status: "live",
        canPreview: true,
      });
      const preview = await publishedJobs("guest", now, "preview");
      assert.equal(preview.status, "preview");
      assert.ok(preview.jobs.some((job) => job.id === "BT-1046"));
      assert.ok(preview.jobs.every((job) => !("teaching" in job)));
      for (const id of ["BT-1042", "BT-1041", "BT-1040", "BT-1039", "BT-1038"])
        assert.ok(!preview.jobs.some((job) => job.id === id), id);
    },
  );

  assert.equal(await signInBoardExample("admin"), null);
  assert.equal(await signInBoardExample("constructor"), null);
  assert.equal(await signInBoardExample("owner"), "owner");
  const first = jar.get(sessionCookie);
  assert.equal(first.httpOnly, true);
  assert.equal((await currentPreview()).role, "owner");
  const owner = await publishedJobs("owner", now);
  assert.ok(owner.jobs.length > 0);
  assert.ok(owner.jobs.every((job) => !("teaching" in job)));
  for (const key of ["__Host-baton-access", "__Host-baton-refresh"]) {
    jar.set(key, "example");
    assert.equal((await currentPreview()).role, "guest");
    assert.equal(await signInBoardExample("operator"), null);
    for (const role of ["guest", "owner", "instructor"])
      assert.deepEqual(await publishedJobs(role, now, "preview"), live);
    jar.delete(key);
  }
  process.env.NODE_ENV = "production";
  await t.test("상세 응답 전에 쿠키 없이 공개 여부를 확인하고 비공개·마감·미존재만 동일한 404로 처리한다", async (t) => {
    const { NextRequest } = await import("next/server.js");
    const { proxy } = await import("../proxy.ts");
    const requests = [];
    const statuses = [404, 404, 404, 200, 503, null];
    t.mock.method(globalThis, "fetch", async (url, init) => {
      requests.push({ url, init });
      const status = statuses.shift();
      if (!status) throw new Error("연결 실패");
      return new Response("{}", { status });
    });
    for (const no of [1048, 1047, 1046, 7, 6, 5]) {
      const response = await proxy(new NextRequest(
        "https://board.example/jobs/BT-" + no + "?role=instructor",
        { headers: { Cookie: "__Host-baton-access=test" } },
      ));
      const { url, init } = requests.at(-1);
      assert.equal(url.pathname, "/api/v1/public-jobs/" + no);
      assert.equal(url.search, "");
      assert.notEqual(url.hostname, "board.example");
      assert.equal(init.credentials, "omit");
      assert.equal(new Headers(init.headers).has("cookie"), false);
      assert.equal(init.cache, "no-store");
      assert.match(response.headers.get("cache-control"), /no-store/);
      if (no > 1000) {
        assert.equal(response.status, 404);
        assert.equal(response.headers.get("x-middleware-rewrite"), "https://board.example/jobs/unavailable");
      } else {
        assert.equal(response.status, 200);
        assert.equal(response.headers.has("x-middleware-rewrite"), false);
      }
    }
    assert.equal(requests.length, 6);
  });
  for (const role of ["guest", "owner", "instructor"]) {
    assert.deepEqual(await publishedJobs(role, now), live);
    assert.deepEqual(await publishedJobs(role, now, "preview"), live);
  }
  assert.equal((await currentPreview()).role, "guest");
  assert.equal(await signInBoardExample("operator"), null);
  process.env.NODE_ENV = "development";
  assert.equal(await signInBoardExample("operator"), "operator");
  assert.equal((await readSession(first.value)).role, "guest");
  assert.equal((await currentPreview()).role, "operator");
  assert.equal((await readSession(jar.get(sessionCookie).value)).role, "guest");
  assert.equal(await signInBoardExample("time"), "instructor");
  const last = jar.get(sessionCookie);
  assert.equal((await currentPreview()).accountId, "instructor-time");
  const instructor = await publishedJobs("instructor", now);
  assert.ok(instructor.jobs.find((job) => job.id === "BT-1046")?.teaching);
  await signOutBoardExample();
  assert.equal(jar.has(sessionCookie), false);
  assert.equal((await readSession(last.value)).role, "guest");

  await t.test(
    "시연 저장소의 오류를 빈 결과나 예시 공고로 대체하지 않는다",
    async () => {
      const catalog = join(boardPreviewRoot, "recruitment");
      await mkdir(catalog, { recursive: true });
      await writeFile(join(catalog, "1.json"), "{");
      await assert.rejects(publishedJobs("guest", now, "preview"), SyntaxError);
      process.env.NODE_ENV = "production";
      assert.deepEqual(await publishedJobs("guest", now, "preview"), live);
    },
  );
});

test("계정과 알림의 탭만 복원하며 외부 역할과 예시 매칭·운영 기록은 제외한다", () => {
  for (const tab of ["safety", "alerts", "security"]) {
    const account = "/account?state=" + tab;
    assert.equal(returnPath(account, "INSTRUCTOR"), account);
    assert.equal(returnPath(account + "&role=operator", "OWNER"), undefined);
  }
  for (const tab of ["unread", "interview", "recommendation", "account"]) {
    const notifications = "/notifications?tab=" + tab;
    assert.equal(returnPath(notifications, "OWNER"), notifications);
    assert.equal(returnPath(notifications, "OPERATOR"), "/admin");
  }
  for (const path of [
    "/matches/482131/result",
    "/matches/482131/disclosure",
    "/admin/matches?review=482131",
    "/admin/matches/482131/result?state=operator-past",
  ]) {
    assert.equal(returnPath(path, "INSTRUCTOR"), undefined);
  }
});
