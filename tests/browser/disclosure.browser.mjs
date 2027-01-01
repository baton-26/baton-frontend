import assert from "node:assert/strict";
import { id, screenTest } from "./local.mjs";

const root = "GET /interviews/" + id;
const status = root + "/disclosure/status";
const raw = root + "/disclosure/counterpart";
const result = {
  id,
  roundId: "22222222-2222-4222-8222-222222222222",
  matchNo: 654321,
  status: "HIRED",
  message: "채용 확정",
  confirmDueAt: null,
  confirmedAt: "2027-01-01T01:00:00Z",
};
const access = {
  myConsent: true,
  bothConsented: true,
  canViewCounterpart: true,
  viewableUntil: null,
  disclosureVersion: "bundle1",
  venueRevision: "room1",
};
const academy = {
  academyName: "열람용 학원",
  academyContact: "가상 연락처",
  venue: "이전 면접실",
  disclosureVersion: "bundle1",
  venueRevision: "room1",
};

/** 모의 시계를 사용해 실제 기한이나 네트워크 속도와 무관하게 상태 조회를 진행한다. */
async function detail({ member, open, reply, page }, initial = access) {
  await page.clock.install({ time: new Date("2027-01-01T01:00:00Z") });
  await member("INSTRUCTOR");
  reply(root + "/hiring-result", 200, result);
  reply(status, 200, initial);
  await open("/interviews?result=" + id);
  const read = page.getByRole("button", { name: "상대 정보 열람" });
  await read.waitFor();
  return read;
}

/** 원문 필드 세 개가 DOM에서도 모두 사라졌는지 검사한다. */
async function hidden(page) {
  assert.equal(
    await page.getByText(/열람용 학원|가상 연락처|이전 면접실/).count(),
    0,
  );
}

screenTest(
  "장소 변경은 상태만 조회해 감지하고 다시 확인하기 전에는 원문을 요청하지 않는다",
  async (ctx) => {
    const { page, reply, calls, fits } = ctx;
    const read = await detail(ctx);
    assert.equal(calls.length, 3);
    await hidden(page);
    reply(raw, 200, academy);
    reply(status, 200, access);
    await read.press("Enter");
    await page.getByText(academy.venue).waitFor();
    await fits();

    const changed = { disclosureVersion: "bundle2", venueRevision: "room2" };
    reply(status, 200, { ...access, ...changed });
    await page.clock.fastForward(4100);
    await page.getByText(/면접 장소가 변경됐어요/).waitFor();
    await hidden(page);
    await page.clock.fastForward(9000);
    assert.equal(calls.length, 6);

    reply(raw, 200, { ...academy, ...changed, venue: "새 면접실" });
    reply(status, 200, { ...access, ...changed });
    await page.getByRole("button", { name: "상대 정보 다시 확인" }).click();
    await page.getByText("새 면접실").waitFor();
    reply(status, 503, { code: "UNAVAILABLE" });
    await page.clock.fastForward(4100);
    await page.getByText(/상대 정보를 확인하지 못했어요/).waitFor();
    await hidden(page);
    assert.equal(await page.getByText("새 면접실").count(), 0);
  },
);

screenTest(
  "확정으로 생긴 서버 기한에 맞춰 다음 상태 조회 전에도 열람을 종료한다",
  async (ctx) => {
    const { page, reply } = ctx;
    const read = await detail(ctx);
    const until = await page.evaluate(() =>
      new Date(Date.now() + 2500).toISOString(),
    );
    reply(raw, 200, academy);
    reply(status, 200, { ...access, viewableUntil: until });
    await read.click();
    await page.getByText(academy.venue).waitFor();
    assert.equal(
      await page
        .locator("time[datetime]")
        .filter({ hasText: /까지/ })
        .getAttribute("datetime"),
      until,
    );
    await page.clock.fastForward(3000);
    await page.getByText(/열람 기한이 지났어요/).waitFor();
    await hidden(page);
    assert.equal(await read.count(), 0);
  },
);

screenTest(
  "이전 버전의 원문을 표시하지 않고 재열람 뒤 동의가 유지돼도 권한 상실 시 지운다",
  async (ctx) => {
    const { page, reply } = ctx;
    const read = await detail(ctx);
    reply(raw, 200, { ...academy, disclosureVersion: "outdated" });
    reply(status, 200, access);
    await read.click();
    await page.getByText(/공개 정보가 변경됐어요/).waitFor();
    await hidden(page);
    reply(raw, 200, academy);
    reply(status, 200, access);
    await page.getByRole("button", { name: "상대 정보 다시 확인" }).click();
    await page.getByText(academy.venue).waitFor();
    reply(status, 200, { ...access, canViewCounterpart: false });
    await page.clock.fastForward(4100);
    await page.getByText(/열람할 수 없어요/).waitFor();
    await hidden(page);
    assert.equal(await read.count(), 0);
  },
);

screenTest(
  "결과 목록에서는 선택한 건만 확인하고 매칭을 바꾸면 늦은 응답을 폐기한다",
  async ({ page, member, reply, calls, open }) => {
    await member("OWNER");
    const first = {
      ...result,
      jobRequestId: id,
      status: "PENDING",
      confirmedAt: null,
    };
    const next = { ...first, id: result.roundId, matchNo: 123456 };
    reply("GET /interviews/hiring-results", 200, {
      items: [first, next],
      nextCursor: null,
    });
    await open("/interviews?tab=results");
    const select = page.getByRole("button", { name: "연락처 공개 상태 확인" });
    await select.first().waitFor();
    assert.equal(calls.length, 2);
    reply(status, 200, { ...access, venueRevision: null });
    await select.first().click();
    const hold = Promise.withResolvers();
    reply(
      raw,
      200,
      { name: "이전 매칭", phone: "가상 연락처", disclosureVersion: "bundle1" },
      hold.promise,
    );
    const request = page.waitForRequest((req) =>
      req.url().endsWith("/counterpart"),
    );
    await page.getByRole("button", { name: "상대 정보 열람" }).click();
    await request;
    reply(status.replace(id, next.id), 200, {
      ...access,
      canViewCounterpart: false,
    });
    const aborted = page.waitForEvent("requestfailed", (req) =>
      req.url().endsWith("/counterpart"),
    );
    await select.click();
    await page.getByText(/열람할 수 없어요/).waitFor();
    hold.resolve();
    await aborted;
    assert.equal(await page.getByText("상대 정보 확인 중…").count(), 0);
    assert.equal(await page.getByText(/이전 매칭|가상 연락처/).count(), 0);
    assert.equal(calls.length, 5);
  },
);

screenTest(
  "장소가 같아도 공개 묶음이 바뀌면 원문을 지우고 화면을 떠날 때 재열람도 종료한다",
  async (ctx) => {
    const { page, reply, calls } = ctx;
    const read = await detail(ctx);
    reply(raw, 200, academy);
    reply(status, 200, access);
    await read.click();
    await page.getByText(academy.venue).waitFor();
    const next = { ...access, disclosureVersion: "renewed" };
    reply(status, 200, next);
    await page.clock.fastForward(4100);
    await page.getByText(/공개 정보가 변경됐어요/).waitFor();
    await hidden(page);
    assert.equal(await page.getByText(/면접 장소가 변경/).count(), 0);
    reply(raw, 200, { ...academy, disclosureVersion: "renewed" });
    reply(status, 200, next);
    await page.getByRole("button", { name: "상대 정보 다시 확인" }).click();
    await page.getByText(academy.venue).waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.getByText("상대 정보를 닫았어요.").waitFor();
    await page.clock.fastForward(9000);
    await hidden(page);
    assert.equal(calls.length, 8);
  },
);
