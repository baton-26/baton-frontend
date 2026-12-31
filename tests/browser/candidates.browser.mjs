import assert from "node:assert/strict";
import { id, screenTest } from "./local.mjs";

const path = "/owner/jobs/" + id + "/candidates";
screenTest(
  "원장은 서버가 확인한 공고와 전체 추천함을 구분한다",
  async ({ member, page, open, reply, calls }) => {
    await member("OWNER");
    reply("GET /job-requests/" + id, 200, {
      id,
      academyId: id,
      publicNo: 9876,
      status: "OPEN",
      rowVersion: 1,
      details: {
        title: "로컬 공고",
        headcount: 1,
        closesAt: null,
        boardVisible: false,
        dutyNote: null,
        extraNote: null,
        conditions: {
          subjects: [],
          grades: [],
          otherSubjectName: null,
          workType: null,
          workRegionId: "4719010100",
          slots: [],
          termType: null,
          startOn: null,
          endOn: null,
          startNegotiable: false,
          payUnit: null,
          payMin: null,
          payMax: null,
          minCareerMonths: null,
          extraDuties: [],
          adjustments: {},
        },
      },
      conditionVersion: 1,
      missingFields: [],
    });
    await open(path);
    await page.getByRole("heading", { name: "공고 BT-9876" }).waitFor();
    assert.equal(
      await page
        .getByRole("link", { name: "구인 상세로" })
        .getAttribute("href"),
      "/owner/jobs/" + id,
    );
    assert.equal(
      await page
        .getByRole("link", { name: "전체 추천 강사 보기" })
        .getAttribute("href"),
      "/proposals",
    );
    assert.equal(await page.getByText(/TC-\d{6}/).count(), 0);
    assert.equal(calls.length, 2);
  },
);
screenTest(
  "강사는 공고별 추천 주소에서 원장 공고를 조회하지 않는다",
  async ({ member, page, open, calls }) => {
    await member("INSTRUCTOR");
    await open(path);
    await page.getByText("접근 권한이 없어요").waitFor();
    assert.equal(calls.length, 1);
  },
);
