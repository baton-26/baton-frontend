import { test } from "node:test";
import assert from "node:assert/strict";
import { memberModule } from "./member-api.mjs";
const { countLabel, upcoming, needsResult } = await memberModule("home");

test("홈 목록 일부로 총 건수나 결과 없음을 단정하지 않는다", () => {
  const page = { items: [1, 2], nextCursor: "next" };
  assert.equal(countLabel(page), "2건 이상");
  assert.equal(
    countLabel(page, (x) => x > 2),
    "목록 확인",
  );
  assert.equal(
    countLabel({ ...page, nextCursor: null }, (x) => x > 2),
    "0건",
  );
});
test("면접 진행 후 결과를 처리할 역할을 구분한다", () => {
  assert.equal(needsResult("OWNER", "PENDING"), true);
  assert.equal(needsResult("INSTRUCTOR", "PENDING"), false);
  assert.equal(needsResult("INSTRUCTOR", "AWAITING_CONFIRMATION"), true);
  assert.equal(needsResult("OWNER", "AWAITING_CONFIRMATION"), false);
});
test("확정 전이나 이미 시작한 면접은 다음 일정에서 제외한다", () => {
  const slots = [8, 14, 11].map((h) => ({
    state: "CONFIRMED",
    selected: { startAt: new Date(3600000 * h).toISOString() },
  }));
  assert.deepEqual(
    upcoming([...slots, { ...slots[0], state: "SCHEDULING" }], 36000000),
    [slots[2], slots[1]],
  );
});
