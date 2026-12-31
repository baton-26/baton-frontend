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
const { afterConfirmation, initialRecord } = await webModule("components/consents/record");

test("선택 동의의 철회와 재동의는 별도로 처리하고 기존 기록은 그대로 둔다", () => {
  const revoked = afterConfirmation(initialRecord, { item: "marketing", agree: false }, "철회일");
  assert.deepEqual(revoked.marketing, { agreed: false, date: "철회일" });
  assert.equal(initialRecord.marketing.agreed, true);
  assert.deepEqual(revoked.email, { agreed: false });
  const added = afterConfirmation(revoked, { item: "email", agree: true }, "동의일");
  assert.deepEqual(added.email, { agreed: true, date: "동의일" });
  assert.deepEqual(added.marketing, revoked.marketing);
  const changed = afterConfirmation(added, { item: "renewal" }, "재동의일");
  assert.deepEqual(changed, { ...added, renewedOn: "재동의일" });
  assert.equal(added.renewedOn, undefined);
});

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
