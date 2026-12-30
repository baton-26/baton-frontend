import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, id, requests, signal } from "./member-api.mjs";
const api = await memberModule("interviews"),
  user = { id, role: "INSTRUCTOR" };
const item = {
  id,
  scheduleVersion: 2,
  state: "CONFIRMED",
  selectedSlotId: id,
  academyUnderReview: false,
  canCancel: true,
};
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

const review = {
  ...item,
  roundId: "22222222-2222-4222-8222-222222222222",
  academyUnderReview: true,
  subjects: ["MATH"],
  grades: ["M1"],
  workRegionId: "4719010100",
  matchNo: 482131,
  needsProposal: false,
  awaitingOwnerConfirmation: false,
  canReviewDisclosure: false,
  slots: [
    {
      id,
      startAt: "2031-01-02T00:00:00Z",
      endAt: "2031-01-02T01:00:00Z",
      available: false,
    },
  ],
};
test("재검수 중에도 선택한 시간은 보존하고 서버의 취소 권한을 확인한다", () => {
  const parsed = api.readInterview(review);
  assert.equal(parsed.selected.startAt, review.slots[0].startAt);
  assert.equal(parsed.review, false);
  assert.equal(parsed.academyUnderReview, true);
  assert.equal(parsed.canCancel, true);
  assert.throws(() => api.readInterview({ ...review, canCancel: "false" }));
  assert.throws(() =>
    api.readInterview({ ...review, academyUnderReview: null }),
  );
});
test("재검수 중 후보 변경은 전송하지 않고 기존 회차로 취소만 보낸다", async (t) => {
  const current = api.readInterview(review);
  const calls = requests(t, Response.json({ ...item, state: "CANCELLED" }));
  for (const kind of [
    "slots",
    "select-slot",
    "request-slots",
    "confirm",
    "reschedule",
  ]) {
    await assert.rejects(api.schedule(user, current, { kind }, signal), {
      status: 409,
    });
  }
  await api.schedule(user, current, { kind: "cancel" }, signal);
  assert.deepEqual(calls, [
    {
      url: "/api/v1/interviews/" + id + "/cancel",
      method: "POST",
      body: { scheduleVersion: 2, state: "CONFIRMED", selectedSlotId: id },
    },
  ]);
});
test("시작된 확정 면접은 재검수 여부와 관계없이 취소와 재조율을 막는다", async (t) => {
  const calls = requests(t);
  for (const academyUnderReview of [true, false]) {
    const locked = api.readInterview({
      ...review,
      academyUnderReview,
      canCancel: false,
    });
    for (const kind of ["cancel", "reschedule"])
      await assert.rejects(api.schedule(user, locked, { kind }, signal), {
        status: 409,
      });
  }
  assert.equal(calls.length, 0);
});
test("면접 신고 회차는 일정 재조율 횟수나 매칭 번호로 대체하지 않는다", () => {
  const item = api.readInterview({ ...review, scheduleVersion: 9 });
  assert.equal(item.roundId, review.roundId);
  assert.notEqual(item.roundId, item.id);
  assert.throws(() => api.readInterview({ ...review, roundId: undefined }));
  assert.throws(() => api.readInterview({ ...review, roundId: 9 }));
});
