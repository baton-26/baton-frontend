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
test("상태 재조회와 감사 대상 열람을 분리하고 상대 공개 필드만 반환한다", async (t) => {
  const calls = requests(
    t,
    Response.json(status),
    Response.json({
      ...own,
      academyName: "학원",
      academyContact: "1234",
      venue: "별관",
    }),
  );
  await api.consentStatus(user, id, signal);
  assert.equal(calls.length, 1);
  assert.equal(Object.keys(await api.counterpart(user, id, signal)).length, 3);
  assert.match(calls[1].url, /disclosure\/counterpart$/);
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
