import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("operator-candidates"),
  user = { id, role: "OPERATOR" },
  key = id.replace(/^1/, "2");
const summary = {
  candidateId: key,
  alias: "강사 22111111",
  careerMonths: 36,
  jobVersion: 2,
  instructorVersion: 5,
  recommendable: true,
  grade: "PAY_NEAR",
  differences: [{ reason: "PAY_WITHIN_TEN_PERCENT", blocking: false }],
  expectedExpiresAt: "2026-12-30T08:00:00Z",
  accountId: "제외",
};
const common = {
  slots: [{ weekday: 1, startMin: 900, endMin: 1100 }],
  period: { type: "LONG", start: null, end: null, flexibleStart: true },
  duties: ["NONE"],
  contact: "제외",
};
const offer = {
  ...common,
  subjects: ["MATH"],
  grades: ["M1"],
  workType: "REGULAR",
  region: "4719010100",
  payUnit: "MONTHLY",
  payMin: 2000000,
  payMax: 2300000,
  minCareerMonths: 12,
  adjustments: { pay: "REQUIRED" },
};
const preference = {
  ...common,
  teaching: [{ subject: "MATH", grade: "M1" }],
  regions: ["4719010100"],
  workTypes: ["REGULAR"],
  minimumPay: { MONTHLY: 2400000, HOURLY: 33000 },
  careerMonths: 36,
  adjustments: { pay: "NEGOTIABLE" },
};
test("공고의 임시 후보는 목록 조회와 상세 열람을 분리한다", async (t) => {
  const calls = requests(
    t,
    Response.json({ items: [summary], nextCursor: null }),
    Response.json({ summary, offer, preference }),
  );
  const page = await api.candidates(user, id, signal);
  assert.equal(calls.length, 1);
  const row = await api.compareCandidate(user, id, page.items[0].id, signal);
  assert.equal(
    calls[1].url,
    "/api/v1/admin/job-requests/" + id + "/candidates/" + key,
  );
  assert.equal(row.preference["희망 하한"], "2,400,000원");
  assert.match(row.offer["협의 여부"], /급여 필수/);
  assert.match(row.preference["협의 여부"], /급여 협의 가능/);
  assert.doesNotMatch(JSON.stringify(row), /제외|33,000/);
});
test("차단 후보는 사유와 함께 표시하되 등급이나 응답 기한을 만들지 않는다", async (t) => {
  const blocked = {
    ...summary,
    recommendable: false,
    grade: null,
    expectedExpiresAt: null,
    differences: [{ reason: "PAY_ABOVE_TEN_PERCENT", blocking: true }],
  };
  requests(
    t,
    Response.json({ items: [blocked], nextCursor: null }),
    Response.json({ summary: blocked, offer, preference }),
  );
  const row = (await api.candidates(user, id, signal)).items[0];
  assert.equal(row.allowed, false);
  assert.equal(row.expires, null);
  await assert.rejects(api.compareCandidate(user, id, id, signal));
});
test("직접 추천은 두 버전과 임시 ID, 요청 번호만 전달하고 재시도 결과는 서버 기한을 사용한다", async (t) => {
  const candidate = {
    id: key,
    jobVersion: 2,
    instructorVersion: 5,
    allowed: true,
    differences: [],
    alias: "비공개",
  };
  const receipt = {
    caseId: id,
    matchNo: 482131,
    roundNo: 2,
    roundId: key,
    expiresAt: "2026-12-31T07:00:00Z",
  };
  const calls = requests(
    t,
    Response.json(receipt, { status: 201 }),
    Response.json(receipt, { status: 201 }),
  );
  const requestId = crypto.randomUUID();
  const row = await api.recommend(user, id, candidate, requestId, signal);
  await api.recommend(user, id, candidate, requestId, signal);
  assert.equal(
    calls[0].url,
    "/api/v1/admin/job-requests/" + id + "/recommendations",
  );
  assert.deepEqual(calls[0].body, {
    requestId,
    candidateId: key,
    jobVersion: 2,
    instructorVersion: 5,
  });
  assert.deepEqual(calls[0], calls[1]);
  assert.equal(row.matchNo, 482131);
  assert.match(row.expires, /오후 4시/);
});
test("필수 충돌과 권한 불일치는 보내지 않고 409에는 자동 재시도하지 않는다", async (t) => {
  const candidate = {
    id: key,
    jobVersion: 2,
    instructorVersion: 5,
    allowed: true,
    differences: [],
  };
  const calls = requests(
    t,
    Response.json(
      { status: 409, code: "STATE_CONFLICT", detail: "조건 변경" },
      { status: 409 },
    ),
  );
  await assert.rejects(
    api.recommend(user, id, { ...candidate, allowed: false }, id, signal),
  );
  await assert.rejects(
    api.recommend({ ...user, role: "OWNER" }, id, candidate, id, signal),
  );
  await assert.rejects(api.recommend(user, id, candidate, id, signal), {
    status: 409,
  });
  assert.equal(calls.length, 1);
});
