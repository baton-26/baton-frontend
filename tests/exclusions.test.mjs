import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const hooks = registerHooks({
  /** 프로젝트의 경로 별칭과 확장자 없는 TypeScript 가져오기를 테스트에서 해석한다. */
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only")
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    const local =
      context.parentURL?.startsWith(root.href) &&
      !context.parentURL.includes("/node_modules/");
    if (local && specifier.startsWith("@/"))
      specifier = new URL(specifier.slice(2) + ".ts", root).href;
    if (local && /^\.\.?\//.test(specifier) && !specifier.endsWith(".ts"))
      specifier += ".ts";
    const result = nextResolve(specifier, context);
    return result.url.startsWith(root.href) && result.url.endsWith(".ts")
      ? { ...result, format: "module-typescript" }
      : result;
  },
});

const { checkProfile } =
  await import("../app/instructor/_lib/profile-validation.ts");
const { homeSummary, SAMPLE_PROFILE } =
  await import("../components/instructor/profile.ts");
hooks.deregister();

const school = { name: "가상수학학원", municipality: "구미시", phone: "" };
test("이전 제외 목록에 지역이 없으면 추정하지 않고 선택을 요청한다", () => {
  const { errors } = checkProfile({
    ...SAMPLE_PROFILE,
    excluded: [{ name: " ", phone: "" }],
  });
  assert.ok(errors["excluded.0.name"]);
  assert.ok(errors["excluded.0.municipality"]);
  assert.ok(!errors["excluded.0.phone"]);
  const invalid = checkProfile({
    ...SAMPLE_PROFILE,
    excluded: [{ ...school, municipality: "인동동", phone: "12" }],
  });
  assert.ok(invalid.errors["excluded.0.municipality"]);
  assert.ok(invalid.errors["excluded.0.phone"]);
});
test("본인 목록의 같은 이름과 소재 시군만 중복으로 안내한다", () => {
  const { errors } = checkProfile({
    ...SAMPLE_PROFILE,
    excluded: [
      school,
      { ...school, name: "가상 수학교습소", phone: "054-000-0000" },
    ],
  });
  assert.deepEqual(Object.keys(errors), ["excluded.1.name"]);
});
test("시군이 다르면 저장하고 익명 요약에는 제외 목록이나 연락처를 포함하지 않는다", () => {
  const { errors, value } = checkProfile({
    ...SAMPLE_PROFILE,
    excluded: [
      school,
      { ...school, municipality: "칠곡군", phone: "054-000-0000" },
    ],
  });
  assert.deepEqual(errors, {});
  assert.equal(value.excluded.length, 2);
  assert.deepEqual(homeSummary(value, ""), homeSummary(SAMPLE_PROFILE, ""));
  assert.doesNotMatch(
    JSON.stringify(homeSummary(value, "")),
    /가상수학|054-000|칠곡군/,
  );
});
test("단기 종료 가능일은 선택이며 시작일 전이거나 담당 과목이 중복이면 저장하지 않는다", () => {
  const profile = {
    ...SAMPLE_PROFILE,
    duration: "단기",
    startFlexible: false,
    startDate: "2027-03-02",
  };
  assert.deepEqual(checkProfile(profile).errors, {});
  const { errors } = checkProfile({
    ...profile,
    endDate: "2027-03-01",
    teaching: [...profile.teaching, ...profile.teaching],
  });
  assert.ok(errors.endDate);
  assert.ok(errors["teaching.1.subject"]);
});
