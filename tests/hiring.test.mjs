import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, requests, id, signal } from "./member-api.mjs";
const api = await memberModule("hiring"),
  owner = { id, role: "OWNER" },
  op = { id, role: "OPERATOR" };
const row = {
  id,
  status: "PENDING",
  confirmDueAt: null,
  confirmedAt: null,
  matchNo: 421324,
  message: "기록 전",
};
test("대리 기록은 별도 경로를 사용하고 진행함에 미진행 사유를 보내지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({ status: "HELD", next: null, scheduleVersion: 1 }),
  );
  await api.attend(op, { id, scheduleVersion: 1, slotId: id }, signal);
  assert.match(calls[0].url, /admin\/interviews/);
  assert.deepEqual(calls[0].body, {
    status: "HELD",
    scheduleVersion: 1,
    slotId: id,
  });
});
test("원장과 운영자의 채용 보고는 모집 유지 규칙을 구분한다", async (t) => {
  const calls = requests(t, Response.json(row), Response.json(row));
  await api.report(owner, id, "HIRED", "", signal);
  await api.report(op, id, "HIRED", "변경 사유", signal);
  assert.equal(calls[0].body.closeJob, false);
  assert.deepEqual(calls[1].body, { outcome: "HIRED", reason: "변경 사유" });
});
test("이의 처리 응답에서 내부 근거를 보관하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({ ...row, status: "UNDER_REVIEW" }),
    Response.json({ ...row, status: "NOT_HIRED", grounds: "비공개" }),
  );
  await api.answer({ ...owner, role: "INSTRUCTOR" }, id, "DISPUTE", signal);
  const result = await api.resolve(op, id, "NOT_HIRED", "양측 확인", signal);
  assert.deepEqual(calls[0].body, { answer: "DISPUTE" });
  assert.ok(calls[1].body.bothChecked);
  assert.equal("grounds" in result, false);
});
