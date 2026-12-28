import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("jobs"),
  user = { id, role: "OWNER" };
const details = api.freshJob("4719010100");
const job = {
  id,
  academyId: id,
  publicNo: 1048,
  status: "DRAFT",
  rowVersion: 7,
  details,
  conditionVersion: 1,
  missingFields: ["title"],
};
test("새 초안은 학원 지역만 복사하고 비어 있는 시간·숫자를 유지한다", () => {
  assert.deepEqual(api.readJob(job).details, details);
  assert.throws(() => api.readJob({ ...job, status: "UNKNOWN" }));
  assert.throws(() => api.slot({ weekday: 2, startMin: 5, endMin: 4 }));
  assert.equal(
    api.koreanTime(api.instant("2027-01-04T00:01")),
    "2027-01-04T00:01",
  );
});
test("작성과 수정은 학원과 버전을 구분하고 모집 중 덮어쓰기를 막는다", async (t) => {
  const calls = requests(
    t,
    Response.json(job, { status: 201 }),
    Response.json(job),
  );
  await api.saveDraft(user, id, details, null, signal);
  await api.saveDraft(user, id, details, job, signal);
  assert.equal(calls[0].body.academyId, id);
  assert.equal(calls[1].body.rowVersion, 7);
  await assert.rejects(
    api.saveDraft(user, id, details, { ...job, status: "OPEN" }, signal),
  );
  assert.equal(calls.length, 2);
});
test("구인 검토에 게시 여부와 구별되는 공개 설정값을 표시한다", () => {
  assert.equal(api.jobSummary(details)["게시판 공개 설정"], "꺼짐");
  const enabled = api.jobSummary({ ...details, boardVisible: true });
  assert.equal(enabled["게시판 공개 설정"], "켜짐");
  assert.equal(Object.hasOwn(enabled, "게시판 공개"), false);
});
test("게시판과 마감 변경은 PATCH, 모집 명령은 POST, 초안 삭제는 DELETE로 전송한다", async (t) => {
  const calls = requests(
    t,
    Response.json(job),
    Response.json(job),
    Response.json(job),
    new Response(null, { status: 204 }),
  );
  for (const cmd of ["visibility", "deadline", "open", "delete"])
    await api.manageJob(user, job, cmd, signal, "2027-02-03T00:00:00Z");
  assert.deepEqual(
    calls.map((c) => c.method),
    ["PATCH", "PATCH", "POST", "DELETE"],
  );
  assert.equal(calls[0].body.boardVisible, true);
  assert.ok(calls.every((c) => c.body.rowVersion === 7));
});
