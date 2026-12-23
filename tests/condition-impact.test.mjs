import { test } from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("condition-impact"),
  jobs = await memberModule("jobs");
const user = { id, role: "OWNER" };
const impact = {
  confirmation: id,
  reconfirm: 1,
  keep: 0,
  end: 0,
  cancel: 0,
  targets: [
    { matchNo: 142353, action: "RECONFIRM", expiresAt: "2026-12-30T10:11:00Z" },
  ],
};
test("영향 개수와 처리 대상이 다른 응답은 적용하지 않는다", () => {
  assert.throws(() => api.readImpact(user, { ...impact, end: 1 }));
  assert.throws(() => api.readImpact(user, { ...impact, confirmation: null }));
  assert.match(
    api.readImpact(user, impact).targets[0].text,
    /TC-142353.*재응답/,
  );
});
test("공고 저장은 확인한 양식과 서버 확인값을 함께 전송한다", async (t) => {
  const details = jobs.freshJob(null);
  const job = {
    id,
    academyId: id,
    publicNo: 10,
    status: "OPEN",
    conditionVersion: 5,
    rowVersion: 9,
    details,
    missingFields: [],
  };
  const calls = requests(
    t,
    Response.json({ impact, conditionVersion: 5, rowVersion: 9 }),
    Response.json(job),
  );
  const preview = await api.previewJob(user, job, details, signal);
  assert.equal(calls.length, 1);
  await api.applyJob(user, job, preview, signal);
  assert.deepEqual(calls[1].body, { ...calls[0].body, confirmation: id });
});
test("강사 미리보기에서 오래된 조건 버전을 거부한다", async (t) => {
  requests(t, Response.json({ impact, conditionVersion: 3, updatedAt: null }));
  await assert.rejects(
    api.previewProfile(
      { ...user, role: "INSTRUCTOR" },
      { conditionVersion: 4, updatedAt: null },
      {},
      signal,
    ),
  );
});
