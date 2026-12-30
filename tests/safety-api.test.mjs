import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, requests, id, signal } from "./member-api.mjs";
const api = await memberModule("safety"),
  ops = await memberModule("report-review");
const member = { id, role: "OWNER" },
  op = { id, role: "OPERATOR" };
test("차단 미리보기가 등록을 수행하지 않고 해제에는 차단 ID를 쓴다", async (t) => {
  const calls = requests(
    t,
    Response.json({ interviews: 1, recommendations: 2 }),
    Response.json({ blockId: id, startedAt: "2026-12-01T02:00:00Z" }),
    new Response(null, { status: 204 }),
  );
  await api.blockImpact(member, id, signal);
  assert.equal(calls.length, 1);
  const saved = await api.block(member, id, signal);
  await api.unblock(member, saved.id, signal);
  assert.deepEqual(
    calls.map((c) => c.method),
    ["GET", "POST", "DELETE"],
  );
  assert.deepEqual(calls[1].body, { caseId: id });
});
test("신고 재전송 시 같은 번호를 쓰며 답변과 내부 정보를 분리한다", async (t) => {
  const reportNo = "RPT-2026-0010",
    input = {
      requestId: id,
      caseId: id,
      roundId: id,
      category: "OTHER",
      reportType: "OTHER",
      reason: "사유",
    };
  const calls = requests(
    t,
    Response.json({ reportNo }),
    Response.json({ reportNo }),
    Response.json({
      reportNo,
      status: "RESOLVED",
      reporterReply: "완료",
      internalNote: "숨김",
    }),
  );
  for (let n = 0; n < 2; n++)
    await api.submitReport(member, { ...input, private: "제거" }, signal);
  assert.deepEqual(calls[0].body, input);
  assert.deepEqual(calls[1].body, input);
  const result = await api.reply(member, reportNo, signal);
  assert.ok(!("internalNote" in result));
  await assert.rejects(api.reply(member, "RPT-../../admin", signal));
});
test("접수 직후 결과 조회와 재시도는 신고를 다시 접수하지 않는다", async (t) => {
  const reportNo = "RPT-2026-0038";
  const calls = requests(
    t,
    Response.json({ reportNo }),
    Response.json({ status: 404, code: "RESOURCE_NOT_FOUND" }, { status: 404 }),
    Response.json({ reportNo, status: "NEW", reporterReply: null, internalNote: "내부" }),
  );
  const receipt = await api.submitReport(member, {
    requestId: id, caseId: id, roundId: id,
    category: "OTHER", reportType: "OTHER", reason: "사유",
  }, signal);
  await assert.rejects(api.reply(member, receipt, signal), { status: 404 });
  assert.deepEqual(await api.reply(member, receipt, signal), {
    reportNo, status: "NEW", reporterReply: null,
  });
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
    ["POST", "/api/v1/reports"],
    ["GET", "/api/v1/reports/" + reportNo],
    ["GET", "/api/v1/reports/" + reportNo],
  ]);
});
test("다른 번호의 회신은 현재 신고의 결과로 표시하지 않는다", async (t) => {
  requests(t, Response.json({ reportNo: "RPT-2026-0002", status: "RESOLVED", reporterReply: "답변" }));
  await assert.rejects(api.reply(member, "RPT-2026-0001", signal));
});
test("신고 검토와 조기 해제에는 서로 다른 동작과 본문을 쓴다", async (t) => {
  const calls = requests(
    t,
    Response.json({ id, status: "REVIEWING", version: 4 }),
    new Response(null, { status: 204 }),
  );
  const result = await ops.reviewReport(op, { id, version: 3 }, signal);
  assert.equal(result.version, 4);
  assert.deepEqual(calls[0].body, { version: 3 });
  await ops.revoke(op, id, " 근거 ", signal);
  assert.deepEqual(calls[1].body, { reason: "근거" });
});
test("탈퇴는 확인과 현재 비밀번호만 보내고 빈 성공 응답을 받는다", async (t) => {
  const calls = requests(t, new Response(null, { status: 204 }));
  await api.withdraw(member, "test-only", signal);
  assert.deepEqual(calls[0].body, { password: "test-only", confirmed: true });
});
test("공백과 길이 초과 신고는 보내지 않고 정확히 2000자인 사유를 허용한다", async (t) => {
  const calls = requests(t, Response.json({ reportNo: "RPT-2026-0010" }));
  const input = {
    caseId: id,
    roundId: id,
    requestId: id,
    category: "OTHER",
    reportType: "OTHER",
  };
  for (const reason of ["   ", "은".repeat(2001)]) {
    await assert.rejects(
      api.submitReport(member, { ...input, reason }, signal),
      { code: "REQUEST_INVALID" },
    );
  }
  await api.submitReport(
    member,
    { ...input, reason: "은".repeat(2000) },
    signal,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.reason.length, 2000);
});
