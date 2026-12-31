import assert from "node:assert/strict";
import test from "node:test";
import { webModule } from "./member-api.mjs";

const { observeBoard } = await webModule("app/jobs/_lib/board-refresh");

/** 브라우저의 탭 전환과 1분 간격을 실제 대기 없이 재현한다. */
function browser(t) {
  const tab = new EventTarget();
  globalThis.document = tab;
  t.mock.timers.enable({ apis: ["setInterval"] });
  window.setInterval = globalThis.setInterval;
  window.clearInterval = globalThis.clearInterval;
  t.after(() => {
    delete globalThis.document;
  });
  /** 탭 공개 여부가 바뀔 때 브라우저와 같은 이벤트를 보낸다. */
  return (hidden) => {
    tab.hidden = hidden;
    tab.dispatchEvent(new Event("visibilitychange"));
  };
}

test("비회원은 탭 복귀 시 한 번 갱신하고 그 시각부터 다시 1분을 센다", (t) => {
  const hide = browser(t);
  const load = t.mock.fn();
  const stop = observeBoard("visible", load);
  t.mock.timers.tick(59000);
  hide(true);
  t.mock.timers.tick(61000);
  assert.equal(load.mock.callCount(), 0);
  hide(false);
  t.mock.timers.tick(1000);
  assert.equal(load.mock.callCount(), 1);
  t.mock.timers.tick(59000);
  assert.equal(load.mock.callCount(), 2);
  stop();
  hide(true);
  hide(false);
  t.mock.timers.tick(60000);
  assert.equal(load.mock.callCount(), 2);
});

test("회원 복귀 시 이전 세션으로 조회하지 않고 새 세션에서 정기 조회를 재개한다", (t) => {
  const hide = browser(t);
  const previous = t.mock.fn();
  const stop = observeBoard("session", previous);
  t.mock.timers.tick(60000);
  assert.equal(previous.mock.callCount(), 1);
  hide(true);
  hide(false);
  t.mock.timers.tick(60000);
  assert.equal(previous.mock.callCount(), 1);
  stop();
  const next = t.mock.fn();
  const finish = observeBoard("session", next);
  t.mock.timers.tick(60000);
  assert.equal(next.mock.callCount(), 1);
  finish();
});

test("지역 필터는 타이머나 탭 전환으로 다시 읽지 않는다", (t) => {
  const hide = browser(t);
  const load = t.mock.fn();
  const stop = observeBoard("manual", load);
  hide(true);
  hide(false);
  t.mock.timers.tick(60000);
  stop();
  assert.equal(load.mock.callCount(), 0);
});
