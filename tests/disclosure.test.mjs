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
test("불완전하거나 다른 역할의 필드는 동의할 수 없다", async () => {
  assert.throws(() => api.readReview({ ...user, role: "OWNER" }, { preview }));
  await assert.rejects(
    api.consent(user, id, { ...seen, complete: false }, signal),
  );
});
