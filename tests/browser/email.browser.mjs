import assert from "node:assert/strict";
import { screenTest, id } from "./local.mjs";

const email = "member@example.test";
const token = "x".repeat(43);
const link = "#action=verify-email&challengeId=" + id + "&token=" + token;

screenTest(
  "가입 실패 후 수정하고 필수만 동의한 계정의 인증 메일을 다시 요청한다",
  async ({ page, open, reply, calls, fits }) => {
    await open("/auth?mode=signup&role=instructor");
    const submit = page.locator("form button[type=submit]");
    const address = page.locator("input[type=email]");
    await address.fill(email);
    await page.locator("input[type=password]").fill("local-test-only");
    await submit.click();
    await page.getByText(/가입을 계속하려면 필수 약관/).waitFor();
    assert.equal(calls.length, 0);
    await page.getByRole("checkbox", { name: /필수.*이용약관/ }).check();
    reply("POST /accounts", 409, {
      status: 409,
      code: "ACCOUNT_EMAIL_ALREADY_REGISTERED",
      detail: "이미 가입된 이메일",
    });
    await submit.click();
    await page.getByText(/이미 가입된 이메일입니다/).waitFor();
    await fits();
    const corrected = "corrected@example.test";
    await address.fill(corrected);
    reply("POST /accounts", 201, { id });
    await submit.click();
    await page.getByRole("heading", { name: /인증 메일을 확인/ }).waitFor();
    assert.equal(calls[1].role, "INSTRUCTOR");
    assert.deepEqual(
      calls[1].agreedTerms.map((item) => item.type),
      ["SERVICE_TERMS", "PRIVACY_POLICY"],
    );
    assert.equal(await page.locator("input[type=password]").count(), 0);
    const resend = page.getByRole("button", { name: "인증 메일 다시 보내기" });
    reply("POST /email-verifications/resend", 204);
    await resend.click();
    await page.getByText(/인증이 필요한 계정이면/).waitFor();
    assert.deepEqual(calls[2], { email: corrected });
  },
);

screenTest(
  "인증 링크는 확인 시 한 번만 사용하며 일시 실패 후 직접 재시도한다",
  async ({ page, open, reply, calls }) => {
    await open("/auth" + link);
    const confirm = page.getByRole("button", { name: "이메일 인증하기" });
    await confirm.waitFor();
    assert.equal(new URL(page.url()).hash, "");
    assert.equal(calls.length, 0);
    // 응답 전 두 번 클릭해야 서버의 응답 속도와 무관하게 중복 제출을 검사할 수 있다.
    const gate = Promise.withResolvers();
    reply(
      "POST /email-verifications/confirm",
      503,
      {
        status: 503,
        code: "SERVICE_UNAVAILABLE",
        detail: "점검 중",
      },
      gate.promise,
    );
    try {
      await confirm.dblclick();
      assert.ok(
        await page.getByRole("button", { name: "인증 중…" }).isDisabled(),
      );
    } finally {
      gate.resolve();
    }
    await page.getByRole("button", { name: "다시 시도" }).waitFor();
    assert.equal(calls.length, 1);
    reply("POST /email-verifications/confirm", 204);
    await page.getByRole("button", { name: "다시 시도" }).click();
    await page.getByRole("heading", { name: /이메일 인증이 완료/ }).waitFor();
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1], { challengeId: id, token });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "로그인", exact: true }).waitFor();
    assert.equal(await confirm.count(), 0);
  },
);

screenTest(
  "재설정 요청과 링크 제출을 분리하고 비밀번호 불일치 시 전송하지 않는다",
  async ({ page, open, reply, calls, fits }) => {
    await open("/auth?mode=reset");
    await page.locator("input[type=email]").fill(email);
    reply("POST /password-resets", 202);
    await page.getByRole("button", { name: "재설정 메일 보내기" }).click();
    await page.getByText(/재설정 요청을 접수/).waitFor();
    await open("/auth" + link.replace("verify-email", "reset-password"));
    await page
      .getByLabel("새 비밀번호", { exact: true })
      .fill("example-only-new");
    const save = page.getByRole("button", { name: "비밀번호 변경하기" });
    await save.click();
    await fits();
    assert.equal(calls.length, 1);
    assert.equal(new URL(page.url()).hash, "");
    await page
      .getByLabel("새 비밀번호 확인", { exact: true })
      .fill("example-only-new");
    reply("POST /password-resets/confirm", 204);
    await save.click();
    await page.getByText(/비밀번호를 변경했어요/).waitFor();
    assert.equal(calls.length, 2);
    assert.deepEqual(Object.keys(calls[1]).sort(), [
      "challengeId",
      "password",
      "token",
    ]);
  },
);

screenTest(
  "만료된 비밀번호 링크는 다시 제출하지 않고 새 링크를 안내한다",
  async ({ page, open, reply, calls }) => {
    await open("/auth" + link.replace("verify-email", "reset-password"));
    await page.getByRole("heading", { name: /새 비밀번호를 입력/ }).waitFor();
    for (const field of await page.locator("input[type=password]").all())
      await field.fill("example-only-new");
    reply("POST /password-resets/confirm", 400, {
      status: 400,
      code: "AUTH_RESET_INVALID",
      detail: "만료",
    });
    await page.getByRole("button", { name: "비밀번호 변경하기" }).click();
    await page.getByRole("link", { name: "재설정 다시 요청하기" }).click();
    await page
      .getByRole("heading", { name: /비밀번호를 잊으셨나요/ })
      .waitFor();
    assert.equal(calls.length, 1);
  },
);
