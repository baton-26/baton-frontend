import { test } from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";
const api = await memberModule("disclosure");
const teacher = { id, role: "INSTRUCTOR" };
const data = { name: "시험 강사", phone: "01000000000", infoVersion: 2 };

test("본인 조회와 변경은 사용자 ID를 전송하지 않고 응답의 최신 버전을 사용한다", async (t) => {
  const calls = requests(
    t,
    Response.json({ name: null, phone: null, infoVersion: 1 }),
    Response.json(data),
  );
  const first = await api.personal(teacher, signal);
  assert.equal(first.phone, "");
  const result = await api.updateContact(
    teacher,
    { ...data, infoVersion: first.infoVersion },
    signal,
  );
  assert.deepEqual(result, data);
  assert.deepEqual(
    calls.map((c) => c.method),
    ["GET", "PATCH"],
  );
  assert.equal(calls[1].url, "/api/v1/accounts/me/contact");
  assert.deepEqual(calls[1].body, { ...data, infoVersion: 1 });
});
test("성명 공백, 전화번호 구분자와 길이를 확인한다", () => {
  assert.deepEqual(
    api.cleanContact({ ...data, name: " 시험 강사 ", phone: "010-0000 0000" }),
    data,
  );
  for (const name of [" ", "가".repeat(81)])
    assert.ok(api.contactErrors({ ...data, name }).name);
  for (const phone of ["1234567", "123456789012", "010ABCD1234"])
    assert.ok(api.contactErrors({ ...data, phone }).phone);
  assert.equal(
    api.contactErrors({ ...data, phone: "1234-5678" }).phone,
    undefined,
  );
});
test("정보 공개 동의를 다시 받아야 하는 실제 변경과 표기 차이를 구분한다", () => {
  assert.equal(api.contactChanged(data, {
    ...data, name: " 시험 강사 ", phone: "010-0000-0000",
  }), false);
  assert.equal(api.contactChanged(data, { ...data, name: "수정 강사" }), true);
  assert.equal(api.contactChanged(data, { ...data, phone: "01000000001" }), true);
});

test("저장 충돌 시 이전 버전으로 자동 재전송하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json(
      { status: 409, code: "STATE_CONFLICT", detail: "충돌" },
      { status: 409 },
    ),
  );
  await assert.rejects(api.updateContact(teacher, data, signal), {
    status: 409,
  });
  assert.equal(calls.length, 1);
});
