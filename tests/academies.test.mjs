import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("academies");
const user = { id, role: "OWNER" };
const details = {
  alias: null,
  name: "본원",
  regionId: "4719010100",
  address: "1층",
  contact: "01000000000",
  businessId: "1234567890",
  representativeName: "테스트",
  openedOn: "2020-01-01",
};
const view = {
  id,
  details,
  verificationStatus: "APPROVED",
  verificationVersion: 2,
  rowVersion: 6,
};

test("구인 목록과 편집에 필요한 모든 학원을 커서 순서대로 중복 없이 읽는다", async (t) => {
  const first = { id, name: "본원", alias: null, status: "APPROVED", rowVersion: 1 };
  const second = { ...first, id: "22222222-2222-4222-8222-222222222222", alias: "분원" };
  const calls = requests(
    t,
    Response.json({ items: [first], nextCursor: "next/2" }),
    Response.json({ items: [first, second], nextCursor: null }),
  );
  assert.deepEqual(await api.listAllAcademies(user, signal), [first, second]);
  assert.deepEqual(calls.map((call) => call.url), [
    "/api/v1/academies",
    "/api/v1/academies?cursor=next%2F2",
  ]);
});

test("신청 전 빈 입력, 형식 오류, 승인 후 주요 변경을 구분한다", () => {
  const input = {
    ...details,
    openedOn: null,
    alias: "별관",
    businessId: "123-45-67890",
  };
  const next = api.normalized(input);
  assert.deepEqual(api.checkDetails(next, false), {});
  assert.ok(api.checkDetails(next, true).openedOn);
  assert.ok(api.checkDetails({ ...details, contact: "123" }, false).contact);
  const saved = api.readAcademy(view);
  assert.equal(
    api.requiresReview(saved, {
      ...next,
      openedOn: details.openedOn,
      contact: "01011111111",
    }),
    false,
  );
  assert.equal(api.requiresReview(saved, { ...details, name: "별관" }), true);
  assert.throws(() =>
    api.readAcademy({ ...view, verificationStatus: "UNKNOWN" }),
  );
});

test("학원 생성·수정·신청·삭제에 서버가 발급한 버전을 전달한다", async (t) => {
  const calls = requests(
    t,
    Response.json(view, { status: 201 }),
    Response.json({
      ...view,
      rowVersion: 7,
      verificationStatus: "NOT_SUBMITTED",
    }),
    Response.json({
      id,
      roundNo: 1,
      submittedAt: "2026-01-01T10:00:00Z",
      academyVersion: 8,
    }),
    new Response(null, { status: 204 }),
  );
  const saved = await api.saveAcademy(user, null, details, signal);
  const next = await api.saveAcademy(user, saved, details, signal, true);
  const receipt = await api.submitVerification(user, next, signal);
  assert.equal(receipt.academyVersion, 8);
  await api.deleteDraft(user, next, signal);
  assert.deepEqual(
    calls.map((call) => call.body),
    [
      details,
      { rowVersion: 6, details, confirmReverification: true },
      { rowVersion: 7, verificationVersion: 2 },
      { rowVersion: 7 },
    ],
  );
  assert.equal(calls[2].url, "/api/v1/academies/" + id + "/verifications");
});

test("공개 결과에 원장용 사유 외의 운영 메모를 보관하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({
      items: [
        {
          id,
          roundNo: 2,
          submittedAt: "2026-02-01T00:00:00Z",
          status: "REJECTED",
          reason: "확인 필요",
          internalNote: "비공개",
        },
      ],
      nextCursor: null,
    }),
  );
  const { items } = await api.listResults(user, id, signal, "next/1");
  assert.equal("internalNote" in items[0], false);
  assert.match(calls[0].url, /cursor=next%2F1$/);
});

test("선택한 학원과 다른 응답을 편집 폼에 사용하지 않는다", async (t) => {
  const other = { ...view, id: "22222222-1111-4111-8111-111111111111" };
  requests(t, Response.json(other), Response.json(other));
  await assert.rejects(api.getAcademy(user, id, signal), {
    code: "INVALID_RESPONSE",
  });
  await assert.rejects(
    api.saveAcademy(user, api.readAcademy(view), details, signal),
    { code: "INVALID_RESPONSE" },
  );
});

test("인증 유형은 서버 값만 사용하고 구버전과 미지원 유형은 회차만 표시한다", async () => {
  const { readRound, outcomeLabel } = await memberModule("academy-data");
  for (const [verificationType, label] of [
    ["INITIAL", "최초 인증 "],
    ["REVERIFICATION", "재검수 "],
    ["REAPPLICATION", "반려 후 재신청 "],
    [undefined, ""],
    [null, ""],
    ["future", ""],
  ]) {
    const item = readRound({
      id,
      roundNo: 2,
      verificationType,
      submittedAt: "2026-01-01T00:00:00Z",
      status: "APPROVED",
    });
    assert.equal(outcomeLabel(item), label + "2차 · 승인");
  }
});
