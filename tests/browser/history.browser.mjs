import assert from "node:assert/strict";
import { id, screenTest } from "./local.mjs";

const results = "GET /interviews/hiring-results";
for (const role of ["OWNER", "INSTRUCTOR"]) {
  screenTest(
    role +
      " 지난 추천은 확정된 내 면접만 표시하고 이전 기록을 요청할 때 중복을 제거한다",
    async ({ open, member, page, calls, reply, fits }) => {
      await member(role);
      const row = {
        id,
        roundId: id,
        ...(role === "OWNER" ? { jobRequestId: id } : {}),
        matchNo: 654321,
        status: "HIRED",
        message: "확정",
        confirmDueAt: null,
        confirmedAt: "2026-12-18T00:00:00Z",
      };
      const waiting = {
        ...row,
        id: "22222222-2222-4222-8222-222222222222",
        matchNo: 123456,
        status: "AWAITING_CONFIRMATION",
        confirmedAt: null,
      };
      reply(results, 200, { items: [waiting], nextCursor: "first" });
      await open("/proposals?tab=past");
      await page.getByText(/지금까지 불러온 기록/).waitFor();
      assert.equal(calls.length, 2);
      const more = page.getByRole("button", { name: "이전 기록 더 보기" });
      reply(results, 200, { items: [row], nextCursor: "second" });
      await more.click();
      const name = (role === "OWNER" ? "TC-" : "AC-") + "654321";
      const link = page.getByRole("link", { name: name + " 면접 결과 보기" });
      await link.waitFor();
      assert.equal(await link.getAttribute("href"), "/interviews?result=" + id);
      await fits();
      reply(results, 200, { items: [row], nextCursor: null });
      await more.click();
      await more.waitFor({ state: "detached" });
      assert.equal(await link.count(), 1);
      assert.equal(await page.getByText(/123456/).count(), 0);
      assert.equal(calls.length, 4);
    },
  );
}
screenTest(
  "지난 추천이 비어 있으면 진행 중인 추천과 전체 면접 결과로 돌아갈 수 있다",
  async ({ member, open, page, reply }) => {
    await member("OWNER");
    reply(results, 200, { items: [], nextCursor: null });
    await open("/proposals?tab=past");
    await page.getByText("아직 결과가 확정된 매칭이 없어요.").waitFor();
    assert.equal(
      await page
        .getByRole("link", { name: "진행 중인 추천" })
        .getAttribute("href"),
      "/proposals",
    );
    assert.equal(
      await page
        .getByRole("link", { name: "전체 면접 결과" })
        .getAttribute("href"),
      "/interviews?tab=results",
    );
  },
);
