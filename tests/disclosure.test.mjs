import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, requests, id, signal } from "./member-api.mjs";
const api = await memberModule("disclosure"),
  user = { id, role: "INSTRUCTOR" };
const preview = {
  scheduleVersion: 3,
  slotId: id,
  fields: ["NAME", "PHONE"],
  noticeVersion: "v1",
  accountInfoVersion: 2,
  academyInfoVersion: null,
  venueVersion: null,
  revision: 1,
};
const status = { myConsent: true, bothConsented: true },
  own = { name: "테스트", phone: "01000000000" };
const seen = api.readReview(user, {
  preview,
  own,
  complete: true,
  notice: "안내",
  status,
  counterpartFields: ["ACADEMY_NAME"],
});
test("동의 요청은 버전과 선택만 보내며 원문 열람을 자동 실행하지 않는다", async (t) => {
  const calls = requests(t, Response.json(status));
  await api.consent(user, id, seen, signal);
  assert.deepEqual(
    calls.map((c) => c.body),
    [{ agree: true, preview }],
  );
});
const access = {
  ...status,
  canViewCounterpart: true,
  viewableUntil: "2027-01-08T06:00:00Z",
  disclosureVersion: "v1",
  venueRevision: "room1",
};
test("열람 상태는 원문을 요청하지 않고 강사는 학원 공개 항목과 두 비교 값만 받는다", async (t) => {
  const calls = requests(
    t,
    Response.json({ ...access, ...own }),
    Response.json({
      ...own,
      academyName: "학원",
      academyContact: "1234",
      venue: "별관",
      disclosureVersion: "v2",
      venueRevision: "room2",
    }),
  );
  assert.deepEqual(await api.consentStatus(user, id, signal), access);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /disclosure\/status$/);
  assert.deepEqual(await api.counterpart(user, id, signal), {
    rows: { 학원명: "학원", "학원 연락처": "1234", "면접 장소": "별관" },
    disclosureVersion: "v2",
    venueRevision: "room2",
  });
  assert.match(calls[1].url, /disclosure\/counterpart$/);
});
test("원장에게는 장소 버전이 필요 없고 강사의 성명·전화번호만 표시한다", async (t) => {
  const owner = { id, role: "OWNER" };
  const allowed = { ...access, viewableUntil: null, venueRevision: null };
  requests(t, Response.json(allowed),
    Response.json({ ...own, disclosureVersion: "v1", venue: "잘못 포함된 장소" }));
  assert.deepEqual(await api.consentStatus(owner, id, signal), allowed);
  assert.deepEqual(await api.counterpart(owner, id, signal), {
    rows: { 성명: own.name, 전화번호: own.phone },
    disclosureVersion: "v1",
    venueRevision: null,
  });
});
test("동의가 유지돼도 열람 불가라면 버전과 기한을 보관하지 않는다", async (t) => {
  requests(t, Response.json({ ...access, canViewCounterpart: false }));
  assert.deepEqual(await api.consentStatus(user, id, signal), {
    ...status,
    canViewCounterpart: false,
  });
});
test("열람 권한이나 기한·버전을 검증하지 못하면 열람에 사용하지 않는다", async (t) => {
  const malformed = [
    status,
    { ...access, bothConsented: false },
    { ...access, viewableUntil: "invalid" },
    { ...access, viewableUntil: undefined },
    { ...access, disclosureVersion: " " },
    { ...access, venueRevision: null },
  ];
  requests(t, ...malformed.map((data) => Response.json(data)),
    Response.json({ ...access, venueRevision: undefined }),
    Response.json({ ...access, disclosureVersion: undefined }));
  for (let i = 0; i < malformed.length; i++) {
    await assert.rejects(api.consentStatus(user, id, signal));
  }
  await assert.rejects(api.counterpart(user, id, signal));
  await assert.rejects(api.counterpart({ id, role: "OWNER" }, id, signal));
});
test("변경 후 내 공개 정보 재확인은 새 버전만 읽고 동의나 상대 열람을 실행하지 않는다", async (t) => {
  const next = { ...preview, revision: 2, accountInfoVersion: 3 };
  const calls = requests(t, Response.json({
    preview: next, own, complete: true, notice: "새 안내",
    status: { myConsent: false, bothConsented: false },
    counterpartFields: ["ACADEMY_NAME"],
  }));
  const current = await api.review(user, id, signal);
  assert.equal(current.status.myConsent, false);
  assert.deepEqual(current.preview, next);
  assert.deepEqual(calls.map((call) => [call.method, call.url]), [
    ["GET", "/api/v1/interviews/" + id + "/disclosure"],
  ]);
});
test("불완전하거나 다른 역할의 필드는 동의할 수 없다", async () => {
  assert.throws(() => api.readReview({ ...user, role: "OWNER" }, { preview }));
  await assert.rejects(
    api.consent(user, id, { ...seen, complete: false }, signal),
  );
});
test("안내문이 바뀌면 동의를 자동 재시도하지 않고 새로 확인한 버전으로만 제출한다", async (t) => {
  const next = { ...preview, revision: 2, noticeVersion: "v2" };
  const calls = requests(t,
    Response.json({ status: 409, code: "STATE_CONFLICT", detail: "다시 확인" }, { status: 409 }),
    Response.json({
      preview: next, own, complete: true, notice: "채용 확정 후 최대 7일",
      status: { myConsent: false, bothConsented: false },
      counterpartFields: ["ACADEMY_NAME"],
    }),
    Response.json(status),
  );
  await assert.rejects(api.consent(user, id, seen, signal), { status: 409 });
  assert.equal(calls.length, 1);
  const updated = await api.review(user, id, signal);
  assert.equal(updated.notice, "채용 확정 후 최대 7일");
  assert.equal(updated.status.myConsent, false);
  assert.equal(calls.length, 2);
  await api.consent(user, id, updated, signal);
  assert.deepEqual(calls[2].body, { agree: true, preview: next });
  assert.deepEqual(calls.map((call) => call.method), ["POST", "GET", "POST"]);
});
