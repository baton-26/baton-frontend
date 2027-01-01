import assert from "node:assert/strict";
import { id, screenTest } from "./local.mjs";

const job = {
  districtId: "4719000000",
  districtName: "구미시",
  subjects: ["MATH"],
  workType: "REGULAR",
  payUnit: "MONTHLY",
  payMin: 2200000,
  payMax: 2500000,
  daysLeft: 9,
};
const homePath = "public-jobs?size=3";
const teaching = {
  workRegionId: "4719010100",
  locality: "상세동",
  grades: ["M1"],
  slots: [{ weekday: 2, startMin: 900, endMin: 1020 }],
  minCareerMonths: 0,
  startOn: null,
  startNegotiable: true,
};
const item = {
  id,
  roundId: id,
  matchNo: 123456,
  grade: "EXACT",
  subjects: ["MATH"],
  grades: ["M1"],
  matched: ["REGION"],
  adjustments: [],
  myIntent: null,
  expiresAt: "2027-12-09T06:00:00Z",
  workRegionId: teaching.workRegionId,
};

/** 회원별 병렬 요청 순서와 무관하게 지정한 조회 경로에만 응답한다. */
async function list(page, path, items, nextCursor = null) {
  await page.route("**/api/v1/" + path, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    return route.fulfill({ json: { items, nextCursor } });
  });
}

/** 실제 게시판의 공개 번호 순서와 열람 가능한 필드만 홈에서 확인한다. */
async function publicJobs(page) {
  await list(
    page,
    homePath,
    [55, 44, 33, 22].map((publicNo) => ({
      ...job,
      publicNo,
      title: "미공개 학원명",
      teaching,
    })),
  );
}

/** 상단 바로가기는 사라져도 하단의 이용 안내와 기존 앵커는 유지한다. */
async function checkHomeNavigation(page) {
  const menu = page.getByRole("navigation", { name: "주요 메뉴" });
  await menu.getByRole("link", { name: /공고 (둘러)?보기/ }).waitFor();
  assert.equal(await menu.getByText("이용 방법", { exact: true }).count(), 0);
  assert.equal(await menu.locator('a[href="#how"]').count(), 0);

  const guide = page.locator("#how");
  await guide.getByText("바톤 이용 방법", { exact: true }).waitFor();
  await guide.getByRole("table", { name: "조건 비교 예시" }).waitFor();
  await guide
    .getByRole("heading", { name: "내 정보는 언제 공개되나요?" })
    .waitFor();
}

/** 회원이 상세를 열기 전까지 닫혀 있어야 하는 조건을 검사한다. */
async function checkCards(page) {
  const cards = page.locator(".bh-card");
  await cards.first().waitFor();
  assert.equal(await cards.first().locator("p").innerText(), "월 220–250만 원");
  assert.deepEqual(
    await cards.evaluateAll((links) =>
      links.map((link) => link.getAttribute("href")),
    ),
    ["/jobs/BT-55", "/jobs/BT-44", "/jobs/BT-33"],
  );
  assert.doesNotMatch(
    await page.locator(".bh-board").textContent(),
    /상세동|미공개 학원명|중등|요일별|BT-22/,
  );
}

screenTest(
  "공고를 불러오는 동안 빈 결과를 표시하지 않고 선택한 공개 번호의 상세를 연다",
  async ({ page, open, reply }) => {
    const gate = Promise.withResolvers();
    const row = { ...job, publicNo: 55 };
    reply(
      "GET /public-jobs",
      200,
      { items: [row], nextCursor: null },
      gate.promise,
    );
    await open("/");
    await page.getByText("공고를 불러오고 있어요.").waitFor();
    assert.equal(await page.locator(".bh-card").count(), 0);
    assert.doesNotMatch(
      await page.locator(".bh-board").innerText(),
      /아직 공개된 공고/,
    );
    gate.resolve();
    await page.locator(".bh-card").waitFor();
    reply("GET /public-jobs/55", 200, row);
    await page.locator(".bh-card").click();
    await page.waitForURL("**/jobs/BT-55");
    await page.getByText("모집 조건", { exact: true }).first().waitFor();
  },
);

screenTest(
  "공고 전체 보기와 역할별 로그인에서 뒤로 가면 메인 주소와 본문이 함께 복원된다",
  async ({ page, open }) => {
    await list(page, homePath, []);
    await list(page, "public-jobs", []);
    await open("/");
    const homeUrl = page.url();
    for (const [link, heading] of [
      [/전체 보기$/, "아직 등록된 공고가 없어요"],
      ["학원으로 시작하기", "바톤에 로그인"],
      ["강사로 시작하기", "바톤에 로그인"],
    ]) {
      await page.getByRole("link", { name: link }).click();
      await page.getByRole("heading", { name: heading }).waitFor();
      await page.goBack();
      await page.getByRole("heading", { name: /좋은 만남은/ }).waitFor();
      assert.equal(page.url(), homeUrl);
    }
  },
);

for (const [role, label, selected] of [
  ["owner", "학원으로 시작하기", "학원 원장님"],
  ["instructor", "강사로 시작하기", "강사님"],
]) {
  screenTest(
    "메인에서 " + label + " → 로그인 → 회원가입 역할 유지",
    async ({ page, open, fits }) => {
      await publicJobs(page);
      await open("/");
      await checkCards(page);
      await checkHomeNavigation(page);
      await fits();
      const link = page.getByRole("link", { name: label });
      await link.focus();
      await page.keyboard.press("Enter");
      await page.waitForURL("**/auth?mode=login&role=" + role);
      await page.getByRole("link", { name: "회원가입", exact: true }).click();
      await page.waitForURL("**/auth?mode=signup&role=" + role);
      await page
        .getByRole("button", { name: new RegExp(selected), pressed: true })
        .waitFor();
    },
  );
}

for (const role of ["OWNER", "INSTRUCTOR"]) {
  const owner = role === "OWNER";
  screenTest(
    role + " 응답할 추천과 내 활동, 공고 요약 확인",
    async ({ page, member, open, fits }) => {
      await member(role);
      await publicJobs(page);
      await list(page, "recommendations", [
        item,
        { ...item, myIntent: "WANT" },
      ]);
      await list(page, "interviews", [
        {
          ...item,
          state: "SCHEDULING",
          academyUnderReview: false,
          canCancel: true,
          scheduleVersion: 1,
          needsProposal: false,
          awaitingOwnerConfirmation: false,
          canReviewDisclosure: false,
          selectedSlotId: null,
          slots: [
            {
              id,
              startAt: "2027-12-10T01:00:00Z",
              endAt: "2027-12-10T02:00:00Z",
              available: true,
            },
          ],
        },
      ]);
      if (owner)
        await list(page, "job-requests?status=OPEN", [
          {
            id,
            academyId: id,
            publicNo: 12,
            status: "OPEN",
            rowVersion: 1,
            title: "모집 중인 수학 수업",
            closesAt: null,
            boardVisible: false,
          },
        ]);
      await open("/");
      await checkCards(page);
      await checkHomeNavigation(page);
      await page.getByText(owner ? "1명" : "1건", { exact: true }).waitFor();
      const activity = page.locator(".bh-tasks");
      await activity
        .getByText(owner ? "면접 일정 조율" : "면접 일정 선택")
        .waitFor();
      assert.equal(
        await activity.locator(".bh-task").first().getAttribute("href"),
        "/interviews?match=" + id,
      );
      assert.equal(
        await activity.locator(".bh-task").nth(1).getAttribute("href"),
        owner ? "/owner" : "/matches/" + id,
      );
      assert.equal(
        await page.locator(".bh-actions a").last().getAttribute("href"),
        owner ? "/owner/jobs/new" : "/instructor/profile",
      );
      await fits();
      if (!owner && page.viewportSize().width < 721) {
        const trigger = page.getByRole("button", {
          name: "강사 서비스 메뉴 열기",
        });
        await trigger.click();
        await page
          .getByRole("dialog")
          .getByRole("link", { name: "내 계정" })
          .waitFor();
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").waitFor({ state: "hidden" });
        assert.ok(
          await trigger.evaluate(
            (element) => element === document.activeElement,
          ),
        );
      }
    },
  );

  screenTest(
    role + " 응답할 추천과 공개 공고가 없을 때",
    async ({ page, member, open }) => {
      await member(role);
      await list(page, homePath, []);
      await list(page, "recommendations", [{ ...item, myIntent: "WANT" }]);
      await list(page, "interviews", []);
      if (owner) await list(page, "job-requests?status=OPEN", []);
      await open("/");
      await page.getByText("아직 공개된 공고가 없어요.").waitFor();
      await page
        .getByRole("heading", { level: 1, name: /추천이 없어요/ })
        .waitFor();
      const primary = page.locator(".bh-actions a").first();
      assert.equal(
        await primary.getAttribute("href"),
        owner ? "/owner" : "/proposals",
      );
      assert.equal(await page.locator(".bh-card").count(), 0);
    },
  );
}

screenTest(
  "조회 실패와 빈 목록을 구분하고 재시도하면 추천과 공고를 복구한다",
  async ({ page, member, open }) => {
    await member("INSTRUCTOR");
    await list(page, "interviews", []);
    await publicJobs(page);
    await list(page, "recommendations", [item], "next");
    for (const path of [homePath, "recommendations"]) {
      await page.route(
        "**/api/v1/" + path,
        (route) => route.fulfill({ status: 503, json: {} }),
        { times: 1 },
      );
    }
    await open("/");
    await page.getByRole("heading", { name: /다시 만나/ }).waitFor();
    assert.doesNotMatch(
      await page.getByRole("main").innerText(),
      /추천이 없어요|아직 공개된 공고/,
    );
    await page.getByRole("button", { name: "추천 다시 시도" }).click();
    await page.getByText("1건 이상", { exact: true }).waitFor();
    await page.getByRole("button", { name: "다시 시도", exact: true }).click();
    await checkCards(page);
  },
);

screenTest(
  "운영자는 개인 추천·면접을 조회하지 않는다",
  async ({ page, member, open }) => {
    await member("OPERATOR");
    await publicJobs(page);
    await open("/");
    await page.getByRole("heading", { name: /다시 만나/ }).waitFor();
    await checkCards(page);
    assert.equal(await page.locator(".bh-activity").count(), 0);
  },
);
