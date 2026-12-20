import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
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
    if (context.parentURL?.startsWith(base.href) && specifier.startsWith("./"))
      specifier += ".ts";
    if (context.parentURL?.startsWith(base.href) && specifier.startsWith("@/"))
      specifier = new URL(specifier.slice(2) + ".ts", base).href;
    const result = nextResolve(specifier, context);
    return result.url.startsWith(base.href) && result.url.endsWith(".ts")
      ? { ...result, format: "module-typescript" }
      : result;
  },
});
const { canVisit, pageLabel, privatePages, returnPath, roleHome } =
  await import("../app/_lib/access.ts");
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
          ["/notifications", "/proposals"].includes(path));
      assert.equal(canVisit(role, path), permitted, role + " " + path);
    }
  }
  assert.equal(pageLabel("OWNER", "/proposals"), "추천된 강사");
  assert.equal(pageLabel("INSTRUCTOR", "/proposals"), "추천 공고");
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
  ])
    assert.equal(returnPath(path, "INSTRUCTOR"), path);
});

test("외부 주소, 역할 위조, 미등록 경로와 당사자 전용 상세를 로그인 복귀에서 제외한다", () => {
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

test("실제 세션과 운영 빌드에서는 개발용 세션 발급과 조회를 모두 차단한다", async (t) => {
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
  assert.ok(boardPreviewRoot.startsWith(directory));
  const jar = cookies();
  assert.equal(await signInBoardExample("admin"), null);
  assert.equal(await signInBoardExample("constructor"), null);
  assert.equal(await signInBoardExample("owner"), "owner");
  const first = jar.get(sessionCookie);
  assert.equal(first.httpOnly, true);
  assert.equal((await currentPreview()).role, "owner");
  for (const key of ["__Host-baton-access", "__Host-baton-refresh"]) {
    jar.set(key, "example");
    assert.equal((await currentPreview()).role, "guest");
    assert.equal(await signInBoardExample("operator"), null);
    jar.delete(key);
  }
  process.env.NODE_ENV = "production";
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
  await signOutBoardExample();
  assert.equal(jar.has(sessionCookie), false);
  assert.equal((await readSession(last.value)).role, "guest");
});
