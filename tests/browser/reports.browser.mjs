import assert from "node:assert/strict";
import { screenTest } from "./local.mjs";

/** 보호 화면의 기본 요청과 소셜 계정 표시를 실제 계정과 격리한다. */
async function openSafety({ member, reply, open, page }, role) {
  await member(role);
  reply("GET /blocks", 200, { items: [], nextCursor: null });
  reply("GET /accounts/me/notification-email", 200, {
    provider: "GOOGLE",
    verified: false,
    email: null,
  });
  await open("/account/protection");
  await page.getByRole("heading", { name: "내 신고 처리 결과" }).waitFor();
  return {
    field: page.getByRole("textbox", { name: /접수 번호/ }),
    submit: page.getByRole("button", { name: "처리 결과 조회", exact: true }),
  };
}
const first = "RPT-2026-0042";
const second = "RPT-2026-0044";
for (const role of ["INSTRUCTOR", "OWNER"]) {
  screenTest(
    role + " 신고 결과는 직접 조회한 번호만 다시 확인하고 지난 답변은 지운다",
    async (ctx) => {
      const { field, submit } = await openSafety(ctx, role);
      const { page, reply, fits } = ctx;
      await field.fill(first.toLowerCase());
      reply("GET /reports/" + first, 200, {
        reportNo: first,
        status: "RESOLVED",
        reporterReply: "처리 결과 안내",
      });
      await submit.click();
      await page.getByText("처리 결과 안내", { exact: true }).waitFor();
      await field.fill(second);
      assert.equal(
        await page.getByText("처리 결과 안내", { exact: true }).count(),
        0,
      );
      reply("GET /reports/" + second, 200, {
        reportNo: second,
        status: "REVIEWING",
        reporterReply: null,
      });
      await submit.click();
      await page.getByText(second + " · 검토 중").waitFor();
      const again = page.getByRole("button", { name: first + " 다시 조회" });
      await fits();
      reply("GET /reports/" + first, 200, {
        reportNo: first,
        status: "RESOLVED",
        reporterReply: "파기됨",
      });
      await again.click();
      await page.getByText("현재 확인할 수 있는 답변 원문이 없어요.").waitFor();
      assert.equal(await again.count(), 1);
      assert.equal(await field.inputValue(), first);
      await page.getByRole("button", { name: "조회 기록 지우기" }).click();
      assert.equal(await again.count(), 0);
      assert.equal(await field.inputValue(), "");
      assert.equal(await page.getByText(/답변 원문이 없어요/).count(), 0);
    },
  );
}

screenTest(
  "조회 실패 또는 응답 번호 불일치 시 내역을 만들지 않는다",
  async (ctx) => {
    const { field, submit } = await openSafety(ctx, "OWNER");
    const { page, reply } = ctx;
    await field.fill(first);
    reply("GET /reports/" + first, 200, {
      reportNo: second,
      status: "RESOLVED",
      reporterReply: "다른 답변",
    });
    await submit.click();
    await page.getByRole("alert").first().waitFor();
    assert.equal(await page.getByText("다른 답변").count(), 0);
    assert.equal(
      await page.getByRole("button", { name: /다시 조회/ }).count(),
      0,
    );
  },
);
