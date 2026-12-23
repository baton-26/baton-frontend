import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("academy-reviews");
const user = { id, role: "OPERATOR" };
const snapshot = {
  alias: null,
  name: "신청 학원",
  regionId: "4719010100",
  address: "1층",
  contact: "01000000000",
  businessId: "1234567890",
  representativeName: "테스트",
  openedOn: "2020-01-01",
};
const review = {
  id,
  roundNo: 2,
  status: "PENDING",
  rowVersion: 4,
  submittedAt: "2026-02-04T00:00:00Z",
  snapshot,
  decision: null,
};
const approval = {
  status: "APPROVED",
  reason: " 확인 완료 ",
  internalNote: "  ",
  checkBasicInfo: true,
  checkBusiness: true,
  checkAuthority: true,
};

test("목록 조회는 신청서·이력을 열지 않고 신청 원문도 반환하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({ items: [review], nextCursor: null }),
  );
  const queue = await api.getQueue(user, signal);
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    "/api/v1/admin/academy-verifications?status=PENDING",
  );
  assert.equal("snapshot" in queue.items[0], false);
});

test("승인은 세 항목 모두 필요하며 보완과 반려도 사유 없이는 요청하지 않는다", () => {
  for (const key of Object.keys(api.checks))
    assert.ok(api.decisionError({ ...approval, [key]: false }));
  for (const status of api.decisions)
    assert.ok(api.decisionError({ ...approval, status, reason: "  " }));
  assert.equal(
    api.decisionError({
      ...approval,
      status: "SUPPLEMENT_REQUESTED",
      checkAuthority: false,
    }),
    undefined,
  );
  assert.throws(() =>
    api.decideReview(user, { ...review, status: "APPROVED" }, approval, signal),
  );
});

test("열람한 회차와 학원의 버전을 그대로 보내고 내부 메모를 분리한다", async (t) => {
  const calls = requests(
    t,
    Response.json({ review, academyVersion: 8 }),
    new Response(null, { status: 204 }),
  );
  const opened = await api.openReview(user, id, signal);
  await api.decideReview(user, opened, approval, signal);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], {
    method: "POST",
    url: "/api/v1/admin/academy-verifications/" + id + "/decide",
    body: {
      academyVersion: 8,
      rowVersion: 4,
      decision: { ...approval, reason: "확인 완료", internalNote: null },
    },
  });
});

test("다른 신청서의 응답을 표시하지 않고 오래된 결정은 다시 보내지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({
      review: { ...review, id: "22222222-1111-4111-8111-111111111111" },
      academyVersion: 0,
    }),
    Response.json(
      { status: 409, code: "STATE_CONFLICT", detail: "다시 확인해 주세요." },
      { status: 409 },
    ),
  );
  await assert.rejects(api.openReview(user, id, signal), {
    code: "INVALID_RESPONSE",
  });
  await assert.rejects(
    api.decideReview(user, { ...review, academyVersion: 0 }, approval, signal),
    { status: 409 },
  );
  assert.equal(calls.length, 2);
});
