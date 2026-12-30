import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("operator-matches"),
  user = { id, role: "OPERATOR" };
const row = {
  id,
  jobRequestId: id,
  publicNo: 1048,
  matchNo: 482131,
  roundNo: 1,
  stage: "CONFIRMED",
  scheduleVersion: 2,
  slotId: id,
  startAt: "2026-12-01T00:00:00Z",
  endAt: "2026-12-01T01:00:00Z",
  heldStatus: null,
  hiringOutcome: null,
  waitingSince: null,
  delayed: false,
  past: true,
  canRecordAttendance: true,
  canReportHiring: false,
  recording: "ATTENDANCE",
  venue: "미공개",
};
test("매칭 검색은 두 상태 필터를 분리해 전송하고 응답과 면접 장소를 제외한다", async (t) => {
  const calls = requests(t, Response.json({ items: [row], nextCursor: null }));
  const page = await api.operatorMatches(
    user,
    new URLSearchParams(
      "matchNo=482131&publicNo=BT-1048&delayed=false&past=true&stage=CONFIRMED",
    ),
    signal,
  );
  assert.equal(
    calls[0].url,
    "/api/v1/admin/matches?publicNo=1048&matchNo=482131&stage=CONFIRMED&delayed=false&past=true",
  );
  assert.doesNotMatch(JSON.stringify(page), /미공개/);
  assert.deepEqual(page.items[0].meeting, {
    id,
    slotId: id,
    scheduleVersion: 2,
  });
});
test("대리 기록은 서버 권한과 종류가 일치해야 하고 이의 검토 중에는 닫힌다", () => {
  assert.equal(
    api.matchRow({ ...row, canRecordAttendance: false }).meeting,
    null,
  );
  const hiring = {
    ...row,
    stage: "HIRING",
    canReportHiring: true,
    recording: "FINAL_DECISION",
  };
  assert.equal(api.matchRow(hiring).canHire, true);
  assert.equal(
    api.matchRow({ ...hiring, recording: "UNDER_REVIEW" }).canHire,
    false,
  );
  assert.equal(api.matchRow({ ...hiring, stage: "CLOSED" }).canHire, false);
});
test("현재 조율 회차의 중첩 후보 시각을 읽고 다른 매칭 상세를 거부한다", async (t) => {
  const detail = {
    summary: {
      ...row,
      stage: "SCHEDULING",
      recording: "NOT_CONFIRMED",
      slotId: null,
    },
    slots: [{ id, time: row }],
    history: [],
  };
  requests(t, Response.json(detail), Response.json(detail));
  assert.match(
    (await api.operatorMatch(user, id, signal)).slots[0],
    /09:00.*10:00/,
  );
  await assert.rejects(api.operatorMatch(user, id.replace(/^1/, "3"), signal));
});
