import { test } from "node:test";
import assert from "node:assert/strict";
import { webModule } from "./member-api.mjs";
const {
  required,
  optional,
  choices,
  selectionState,
  setChoices,
  changedExample,
} = await webModule("components/consents/selection");

test("처리방침은 열람 전용이고 선택 두 항목 없이 필수만 확인할 수 있다", () => {
  assert.deepEqual(required, ["age", "terms", "collection"]);
  assert.deepEqual(optional, ["marketing", "email"]);
  assert.deepEqual(selectionState(new Set(required)), {
    all: false,
    some: true,
    missing: [],
  });
});
test("전체 선택 후 한 항목만 해제하고 모두 해제한다", () => {
  const all = setChoices(new Set(), choices, true);
  assert.equal(selectionState(all).all, true);
  const some = setChoices(all, ["collection"], false);
  assert.deepEqual(selectionState(some).missing, ["collection"]);
  assert.equal(all.size, 5);
  assert.equal(setChoices(some, choices, false).size, 0);
});
test("개정된 항목만 다시 묻고 선택 동의와 연령 확인은 유지한다", () => {
  const revised = setChoices(new Set(choices), changedExample, false);
  assert.deepEqual([...revised], ["age", "marketing", "email"]);
  assert.deepEqual(
    selectionState(setChoices(revised, ["terms"], true)).missing,
    ["collection"],
  );
});
