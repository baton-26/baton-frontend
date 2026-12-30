import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("operator-jobs"),
  user = { id, role: "OPERATOR" };
const summary = {
  id,
  publicNo: 1048,
  workRegionId: "4719010100",
  workType: "REGULAR",
  payUnit: "MONTHLY",
  payMin: 2000000,
  payMax: 2300000,
  subjects: ["MATH"],
  grades: ["M1"],
  closesAt: "2030-01-01T06:00:00Z",
  status: "WAITING",
  activeCount: 0,
  totalCount: 4,
  waitingSince: "2029-12-20T06:00:00Z",
  name: "비공개",
};
test("운영 공고는 표시 번호와 상태만 전송하고 상세 열람을 시작하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({ items: [summary], nextCursor: null }),
  );
  const page = await api.operatorJobs(
    user,
    new URLSearchParams("publicNo=BT-1048&status=WAITING&name=test"),
    signal,
    "a+b",
  );
  assert.deepEqual(
    calls.map((c) => c.url),
    ["/api/v1/admin/job-requests?publicNo=1048&status=WAITING&cursor=a%2Bb"],
  );
  assert.equal(page.items[0].subjects, "수학");
  assert.equal(page.items[0].total, 4);
  assert.equal(page.items[0].name, undefined);
});
test("공고 상세는 요청한 UUID의 조건과 허용된 진행 이력만 사용한다", async (t) => {
  const detail = {
    summary,
    slots: [{ weekday: 1, startMin: 600, endMin: 720 }],
    adjustments: { pay: "NEGOTIABLE" },
    termType: "LONG",
    startNegotiable: true,
    startOn: null,
    endOn: null,
    extraDuties: [],
    minCareerMonths: 12,
    conditionVersion: 3,
    history: [
      { type: "OPENED", occurredAt: summary.closesAt, message: "비공개" },
    ],
  };
  const calls = requests(t, Response.json(detail), Response.json(detail));
  const record = await api.operatorJob(user, id, signal);
  assert.equal(calls[0].url, "/api/v1/admin/job-requests/" + id);
  assert.match(record.facts["요일별 시간"], /10:00–12:00/);
  assert.doesNotMatch(JSON.stringify(record), /비공개/);
  await assert.rejects(api.operatorJob(user, id.replace(/^1/, "2"), signal));
});
