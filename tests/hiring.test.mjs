import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, requests, id, signal } from "./member-api.mjs";
const api = await memberModule("hiring"),
  jobs = await memberModule("jobs"),
  owner = { id, role: "OWNER" },
  instructor = { id, role: "INSTRUCTOR" },
  op = { id, role: "OPERATOR" };
const row = {
  id,
  roundId: "33333333-3333-4333-8333-333333333333",
  status: "PENDING",
  confirmDueAt: null,
  confirmedAt: null,
  matchNo: 421324,
  message: "기록 전",
};
const jobRequestId = "22222222-2222-4222-8222-222222222222";
const ownerRow = { ...row, jobRequestId };
const waiting = { ...ownerRow, status: "AWAITING_CONFIRMATION" };
const job = {
  id: jobRequestId,
  academyId: id,
  publicNo: 1048,
  status: "OPEN",
  rowVersion: 3,
  conditionVersion: 1,
  details: jobs.freshJob("4719010100"),
  missingFields: [],
};
const reportPath = `/api/v1/interviews/${id}/hiring-result`;
const jobPath = `/api/v1/job-requests/${jobRequestId}`;

/** 충돌 응답마다 한 번만 읽을 수 있는 본문을 준비한다. */
function conflict() {
  return Response.json(
    { status: 409, code: "STATE_CONFLICT", detail: "변경된 공고입니다." },
    { status: 409 },
  );
}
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
test("목록에서 연결된 공고를 확인하고 공고 버전과 채용을 한 번에 보낸다", async (t) => {
  const calls = requests(
    t,
    Response.json({ items: [ownerRow], nextCursor: null }),
    Response.json(job),
    Response.json(waiting),
  );
  const { items } = await api.results(owner, signal);
  const review = await api.hiringJob(owner, items[0], signal);
  assert.deepEqual(review, { status: "OPEN", publicNo: 1048, rowVersion: 3 });
  const saved = await api.report(owner, id, "HIRED", "", signal, {
    closeJob: true,
    jobVersion: review.rowVersion,
  });
  assert.equal(saved.row.jobRequestId, jobRequestId);
  assert.equal(saved.row.status, "AWAITING_CONFIRMATION");
  assert.deepEqual(
    calls.map((c) => [c.method, c.url]),
    [
      ["GET", "/api/v1/interviews/hiring-results"],
      ["GET", jobPath],
      ["POST", reportPath],
    ],
  );
  assert.deepEqual(calls[2].body, {
    outcome: "HIRED",
    closeJob: true,
    jobVersion: 3,
  });
});
test("모집 유지와 이미 종료한 공고에는 버전을 보내지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json(waiting),
    Response.json({ ...job, status: "CLOSED" }),
    Response.json(waiting),
  );
  await api.report(owner, id, "HIRED", "", signal, { closeJob: false });
  const closed = await api.hiringJob(owner, ownerRow, signal);
  assert.equal(closed.status, "CLOSED");
  await api.report(owner, id, "HIRED", "", signal, { closeJob: false });
  assert.deepEqual(calls[0].body, { outcome: "HIRED", closeJob: false });
  assert.deepEqual(calls[2].body, calls[0].body);
});
test("409는 최신 결과와 중지된 공고만 조회하고 결정 사유를 담은 재제출은 직접 한다", async (t) => {
  const calls = requests(
    t,
    conflict(),
    Response.json({ ...ownerRow, status: "UNDECIDED" }),
    Response.json({ ...job, status: "PAUSED", rowVersion: 4 }),
    Response.json(waiting),
  );
  const reason = "  채용 결정  ";
  const fresh = await api.report(owner, id, "HIRED", reason, signal, {
    closeJob: true,
    jobVersion: 3,
  });
  assert.equal(fresh.conflict, true);
  assert.equal(fresh.job.status, "PAUSED");
  assert.deepEqual(
    calls.map((c) => [c.method, c.url]),
    [
      ["POST", reportPath],
      ["GET", reportPath],
      ["GET", jobPath],
    ],
  );
  await api.report(owner, id, "HIRED", reason, signal, {
    closeJob: true,
    jobVersion: fresh.job.rowVersion,
  });
  assert.deepEqual(calls[3].body, {
    outcome: "HIRED",
    closeJob: true,
    jobVersion: 4,
    reason: "채용 결정",
  });
});
test("충돌 후 이미 보고됐다면 모집을 다시 변경하지 않는다", async (t) => {
  const calls = requests(t, conflict(), Response.json(waiting));
  const latest = await api.report(owner, id, "HIRED", "", signal, {
    closeJob: false,
  });
  assert.equal(latest.row.status, "AWAITING_CONFIRMATION");
  assert.equal(latest.job, null);
  assert.deepEqual(
    calls.map((c) => c.method),
    ["POST", "GET"],
  );
});
test("잘못된 공고 연결과 초안, 선택이나 버전 누락은 저장하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json(row),
    Response.json({ ...job, id }),
    Response.json({ ...job, status: "DRAFT" }),
  );
  await assert.rejects(api.currentResult(owner, id, signal));
  await assert.rejects(api.hiringJob(owner, ownerRow, signal));
  await assert.rejects(api.hiringJob(owner, ownerRow, signal));
  await assert.rejects(api.report(owner, id, "HIRED", "", signal));
  await assert.rejects(
    api.report(owner, id, "HIRED", "", signal, { closeJob: true }),
  );
  assert.deepEqual(
    calls.map((c) => c.method),
    ["GET", "GET", "GET"],
  );
});
test("운영자 대리 기록과 미채용·결정 전은 모집 변경 필드를 제외한다", async (t) => {
  const calls = requests(
    t,
    Response.json(row),
    Response.json(ownerRow),
    Response.json(ownerRow),
  );
  await api.report(op, id, "HIRED", "변경 사유", signal);
  await api.report(owner, id, "NOT_HIRED", "", signal);
  await api.report(owner, id, "UNDECIDED", "", signal);
  assert.match(calls[0].url, /admin\/interviews/);
  assert.deepEqual(
    calls.map((c) => c.body),
    [
      { outcome: "HIRED", reason: "변경 사유" },
      { outcome: "NOT_HIRED" },
      { outcome: "UNDECIDED" },
    ],
  );
  await assert.rejects(
    api.report(op, id, "HIRED", "", signal, { closeJob: true, jobVersion: 3 }),
  );
  assert.equal(calls.length, 3);
});
test("강사 확인은 공고 ID를 보관하지 않고 채용 보고와 다른 경로로 보낸다", async (t) => {
  const calls = requests(
    t,
    Response.json(waiting),
    Response.json({ ...row, status: "HIRED" }),
  );
  const mine = await api.currentResult(instructor, id, signal);
  assert.equal("jobRequestId" in mine, false);
  await assert.rejects(api.hiringJob(instructor, ownerRow, signal));
  await assert.rejects(api.report(instructor, id, "HIRED", "", signal));
  await api.answer(instructor, id, "CONFIRM", signal);
  assert.equal(calls[1].url, `/api/v1/interviews/${id}/hiring-response`);
  assert.deepEqual(calls[1].body, { answer: "CONFIRM" });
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

test("원장의 결과 목록과 강사의 상세는 신고에 사용할 추천 회차를 보존한다", async (t) => {
  const other = { id, role: "INSTRUCTOR" };
  requests(
    t,
    Response.json({ items: [ownerRow], nextCursor: null }),
    Response.json(row),
    Response.json({ ...row, roundId: null }),
  );
  const [entry] = (await api.results(owner, signal)).items;
  assert.equal(entry.roundId, row.roundId);
  const detail = await api.currentResult(other, id, signal);
  assert.equal(detail.roundId, row.roundId);
  assert.notEqual(detail.roundId, detail.id);
  await assert.rejects(api.currentResult(other, id, signal), {
    code: "INVALID_RESPONSE",
  });
});
test("채용 결과를 확인한 강사의 신고에는 해당 회차와 매칭 ID만 연결한다", async (t) => {
  const safety = await memberModule("safety");
  const member = { id, role: "INSTRUCTOR" };
  const calls = requests(
    t,
    Response.json({ ...row, status: "HIRED" }),
    Response.json({ reportNo: "RPT-2026-0311" }),
  );
  const result = await api.currentResult(member, id, signal);
  const input = {
    caseId: result.id,
    roundId: result.roundId,
    requestId: "44444444-4444-4444-8444-444444444444",
    category: "OTHER",
    reportType: "NO_SHOW",
    reason: "면접 불참",
  };
  await safety.submitReport(member, input, signal);
  assert.deepEqual(
    calls.map((c) => c.url),
    [reportPath, "/api/v1/reports"],
  );
  assert.deepEqual(calls[1].body, input);
});
