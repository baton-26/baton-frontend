import test from "node:test";
import assert from "node:assert/strict";
import { id, memberModule, requests, signal } from "./member-api.mjs";

const { getSettings, saveSettings } = await memberModule(
  "notification-settings",
);
const user = { id, role: "INSTRUCTOR" };
const initial = {
  rowVersion: 0,
  email: true,
  recommendations: true,
  interviews: false,
};
const off = { ...initial, email: false, rowVersion: 1 };
const path = "/api/v1/accounts/me/notification-settings";

test("전체 수신을 껐다 켤 때 세부 선택을 유지하고 다음 저장에 최신 버전을 쓴다", async (t) => {
  const calls = requests(
    t,
    Response.json(initial),
    Response.json(off),
    Response.json({ ...initial, rowVersion: 2 }),
  );
  const first = await getSettings(user, signal);
  const saved = await saveSettings(
    user,
    { ...first, email: false, accountId: id },
    signal,
  );
  assert.deepEqual(saved, off);
  const next = await saveSettings(user, { ...saved, email: true }, signal);
  assert.equal(next.rowVersion, 2);
  assert.deepEqual(calls, [
    { url: path, method: "GET", body: undefined },
    { url: path, method: "PUT", body: { ...initial, email: false } },
    { url: path, method: "PUT", body: { ...off, email: true } },
  ]);
});
test("누락한 선택과 잘못된 값은 수신 거부나 새 버전으로 해석하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json({ ...initial, interviews: undefined }),
    Response.json({ ...initial, email: "false" }),
  );
  await assert.rejects(getSettings(user, signal), { code: "INVALID_RESPONSE" });
  await assert.rejects(getSettings(user, signal), { code: "INVALID_RESPONSE" });
  await assert.rejects(saveSettings(user, { ...off, rowVersion: -1 }, signal));
  assert.equal(calls.length, 2);
});
test("버전 충돌에 자동으로 저장을 재시도하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json(
      { status: 409, code: "STATE_CONFLICT", detail: "변경됨" },
      { status: 409 },
    ),
  );
  await assert.rejects(saveSettings(user, off, signal), {
    status: 409,
    code: "STATE_CONFLICT",
  });
  assert.equal(calls.length, 1);
});
