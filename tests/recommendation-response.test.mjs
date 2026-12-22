import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const hooks = registerHooks({
  /** 프로젝트의 경로 별칭과 확장자 없는 TypeScript 가져오기를 테스트에서 해석한다. */
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers")
      return {
        url: "data:text/javascript,export const cookies=()=>({has:()=>false})",
        shortCircuit: true,
      };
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

const { roundStatus, roundId } =
  await import("../app/matches/_lib/condition-round.ts");
const { hasDisclosure, reviseInterview } =
  await import("../app/matches/_lib/interview-change.ts");
const { findParticipantMatch, matchDetail, submitIntent } =
  await import("../app/matches/_lib/match-store.ts");
const { isPast, formatMatchDeadline, anonymousTitle } =
  await import("../components/member/recommendations.ts");
hooks.deregister();

const match = { round: "first", deadline: "2026-12-09T06:00:00Z" };
const due = Date.parse(match.deadline);

test("기한 전 상대가 거절해도 본인의 응답 상태만 보이고 기한 뒤에는 미응답과 같은 결과다", () => {
  for (const role of ["instructor", "owner"]) {
    const other = role === "owner" ? "instructor" : "owner";
    for (const intents of [{}, { [other]: "decline" }, { [other]: "want" }]) {
      assert.equal(roundStatus(match, { intents }, role, due - 1), "required");
      assert.equal(roundStatus(match, { intents }, role, due), "unmatched");
    }
    assert.equal(
      roundStatus(
        match,
        { intents: { [other]: "decline", [role]: "want" } },
        role,
        due - 1,
      ),
      "waiting",
    );
    assert.equal(
      roundStatus(
        match,
        { intents: { instructor: "want", owner: "want" } },
        role,
        due,
      ),
      "matched",
    );
  }
});

test("같은 번호와 기한을 역할에 맞게 표시하고 응답 변경과 조건 변경 회차를 구분한다", () => {
  const item = { number: "482131", area: "구미시 인동동" };
  assert.equal(anonymousTitle({ ...item, role: "owner" }), "TC-482131");
  assert.equal(
    anonymousTitle({ ...item, role: "instructor" }),
    "AC-482131 · 구미시 인동동",
  );
  assert.equal(
    formatMatchDeadline(match.deadline),
    "12월 9일(수) 오후 3시까지",
  );
  assert.equal(
    roundId(match, { revision: 2 }),
    roundId(match, { revision: 1 }),
  );
  assert.notEqual(roundId(match, { number: 2 }), roundId(match, { number: 1 }));
  assert.equal(isPast({ status: "unmatched" }), true);
  assert.equal(isPast({ status: "waiting" }), false);
});

test("당사자가 아닌 계정은 없는 번호와 동일하게 상세 및 저장이 거부된다", async () => {
  const stranger = { role: "instructor", accountId: "not-a-participant" };
  for (const number of ["482131", "000000"]) {
    assert.equal(findParticipantMatch(number, stranger), undefined);
    assert.equal(await matchDetail(number, stranger), null);
    assert.equal(
      await submitIntent(stranger, number, "first", "instructor", "want"),
      null,
    );
  }
});

test("공개 후 수정한 양측 필수가 충돌하면 동의를 지우고 기존 불일치와 협의 조건은 유지한다", () => {
  const state = {
    revision: 2,
    stage: "confirmed",
    slots: [{ id: "a", enabled: true }],
    selection: "a",
    consents: { owner: true, instructor: true },
  };
  const conflict = {
    label: "급여",
    different: true,
    jobRule: "필수",
    teacherRule: "필수",
  };
  const edits = [{ label: "급여", before: "240", after: "280" }];
  assert.ok(hasDisclosure(state));
  assert.ok(
    hasDisclosure(
      reviseInterview(state, "owner", [{ label: "소개" }], [conflict]),
    ),
  );
  assert.ok(
    hasDisclosure(
      reviseInterview(state, "owner", edits, [
        { ...conflict, teacherRule: "협의 가능" },
      ]),
    ),
  );
  const ended = reviseInterview(state, "owner", edits, [conflict]);
  assert.equal(ended.change.mode, "ended");
  assert.deepEqual(ended.consents, {});
  assert.equal(hasDisclosure(ended), false);
  assert.equal(hasDisclosure({ ...state, consents: { owner: true } }), false);
});
