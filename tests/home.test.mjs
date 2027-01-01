import { test } from "node:test";
import assert from "node:assert/strict";
import { memberModule } from "./member-api.mjs";
const { countLabel, upcoming, needsResult, homeJobs, pendingRecommendations } =
  await memberModule("home");

test("홈 목록 일부로 총 건수나 결과 없음을 단정하지 않는다", () => {
  const page = { items: [1, 2], nextCursor: "next" };
  assert.equal(countLabel(page), "2건 이상");
  assert.equal(
    countLabel(page, (x) => x > 2),
    "목록 확인",
  );
  assert.equal(
    countLabel({ ...page, nextCursor: null }, (x) => x > 2),
    "0건",
  );
});
test("면접 진행 후 결과를 처리할 역할을 구분한다", () => {
  assert.equal(needsResult("OWNER", "PENDING"), true);
  assert.equal(needsResult("INSTRUCTOR", "PENDING"), false);
  assert.equal(needsResult("INSTRUCTOR", "AWAITING_CONFIRMATION"), true);
  assert.equal(needsResult("OWNER", "AWAITING_CONFIRMATION"), false);
});
test("확정 전이나 이미 시작한 면접은 다음 일정에서 제외한다", () => {
  const slots = [8, 14, 11].map((h) => ({
    state: "CONFIRMED",
    selected: { startAt: new Date(3600000 * h).toISOString() },
  }));
  assert.deepEqual(
    upcoming([...slots, { ...slots[0], state: "SCHEDULING" }], 36000000),
    [slots[2], slots[1]],
  );
});

test("모든 역할의 홈 공고는 공개 요약만 서버 순서대로 세 건까지 제공한다", () => {
  const row = {
    city: "구미시",
    subjects: ["수학"],
    lesson: "정규 강의",
    pay: "월급 240만 원",
    daysLeft: 5,
  };
  const jobs = [8, 3, 7, 2].map((n) => ({
    ...row,
    id: "BT-" + n,
    teaching: { locality: "비공개", grades: ["중1"] },
    title: "자유 입력 제목",
  }));
  assert.deepEqual(
    homeJobs(jobs),
    [8, 3, 7].map((n) => ({ ...row, id: "BT-" + n })),
  );
  assert.deepEqual(homeJobs([]), []);
  assert.equal(homeJobs(jobs.slice(0, 1)).length, 1);
});

test("응답한 추천은 제외하고 페이지가 남아 있으면 미응답 0건으로 확정하지 않는다", () => {
  const answered = { id: 1, answered: true };
  const pending = { id: 2, answered: false };
  assert.deepEqual(
    pendingRecommendations({ items: [answered, pending], nextCursor: null }),
    {
      first: pending,
      count: 1,
      more: false,
    },
  );
  assert.deepEqual(
    pendingRecommendations({ items: [answered], nextCursor: "next" }),
    {
      first: undefined,
      count: 0,
      more: true,
    },
  );
  assert.deepEqual(pendingRecommendations({ items: [], nextCursor: null }), {
    first: undefined,
    count: 0,
    more: false,
  });
});
