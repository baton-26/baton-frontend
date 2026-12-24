import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, id, requests, signal } from "./member-api.mjs";
const api = await memberModule("interviews"),
  user = { id, role: "INSTRUCTOR" };
const item = { id, scheduleVersion: 2, state: "CONFIRMED", selectedSlotId: id };
test("반시간 단위 인접은 허용하고 과거·역전·겹침을 거절한다", () => {
  const slots = ["09:00", "09:30", "10:00", "11:00"].map(
    (t) => "2030-01-04T" + t,
  );
  const ranges = slots.slice(1).map((end, i) => ({ start: slots[i], end }));
  assert.deepEqual(api.rangeErrors(ranges, 0), ["", "", ""]);
  assert.ok(api.rangeErrors(ranges, Date.parse("2031-01-01")).every(Boolean));
  assert.ok(api.rangeErrors([ranges[1], ranges[1]], 0).every(Boolean));
  assert.ok(api.rangeErrors([{ start: slots[2], end: slots[0] }], 0)[0]);
});
test("후보 선택과 재조율에 현재 회차를 명시한다", async (t) => {
  const calls = requests(
    t,
    Response.json(item),
    Response.json({ ...item, scheduleVersion: 3, state: "SCHEDULING" }),
  );
  await api.schedule(user, item, { kind: "select-slot", slotId: id }, signal);
  await api.schedule(user, item, { kind: "reschedule" }, signal);
  assert.deepEqual(calls[0].body, { slotId: id, scheduleVersion: 2 });
  assert.deepEqual(calls[1].body, {
    selectedSlotId: id,
    state: "CONFIRMED",
    scheduleVersion: 2,
  });
});
test("다른 회차의 선택을 확정으로 표시하지 않는다", () => {
  assert.throws(() => api.readInterview({ ...item, slots: [] }));
});
