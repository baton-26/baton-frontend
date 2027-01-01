import assert from "node:assert/strict";
import { test } from "node:test";
import { id, memberModule, requests, signal } from "./member-api.mjs";

const { boardSearch, listHomeJobs, listPublicJobs, getPublicJob } =
  await memberModule("public-jobs");
const instructor = { id, role: "INSTRUCTOR" };
const filters = {
  districtId: "4719000000",
  subject: "ART",
  workRegionId: "4719010100",
  grade: "M1",
  weekday: "2",
  cursor: "19",
  role: "INSTRUCTOR",
  mode: "preview",
};
const summary = {
  publicNo: 7,
  daysLeft: 0,
  districtId: filters.districtId,
  districtName: "구미시",
  subjects: ["ART", "OTHER"],
  workType: "REGULAR",
  payUnit: "HOURLY",
  payMin: 22000,
  payMax: 30000,
};
const teaching = {
  workRegionId: filters.workRegionId,
  locality: "원평동",
  grades: ["M1", "H1"],
  slots: [
    { weekday: 2, startMin: 900, endMin: 1020 },
    { weekday: 7, startMin: 1380, endMin: 1440 },
  ],
  minCareerMonths: 0,
  startOn: null,
  startNegotiable: true,
};

test("강사 홈은 공고 세 건의 공개 요약만 읽고 급여를 반올림하지 않는다", async (t) => {
  const items = [
    { ...summary, teaching },
    {
      ...summary,
      publicNo: 6,
      payUnit: "PER_LESSON",
      payMin: 80000,
      payMax: 80000,
    },
    { ...summary, publicNo: 5, payMin: 22550 },
  ];
  const calls = requests(t, Response.json({ items, nextCursor: "5" }));
  const cards = await listHomeJobs(instructor, signal);
  assert.equal(calls[0].url, "/api/v1/public-jobs?size=3");
  assert.equal("teaching" in cards[0], false);
  assert.deepEqual(
    cards.map((job) => job.pay),
    ["시급 2.2–3만 원", "회당 8만 원", "시급 22,550원–30,000원"],
  );
});

test("비회원·원장·운영자는 강사용 필터와 추가 응답 필드를 사용하지 않는다", async (t) => {
  const raw = {
    ...summary,
    teaching,
    id,
    title: "비공개 제목",
    academyName: "비공개",
    otherSubjectName: "직접 입력",
  };
  const users = [null, { id, role: "OWNER" }, { id, role: "OPERATOR" }];
  const calls = requests(
    t,
    ...users.map(() => Response.json({ items: [raw], nextCursor: "7" })),
  );
  for (const user of users) {
    const page = await listPublicJobs(user, filters, signal);
    assert.deepEqual(page, {
      items: [
        {
          id: "BT-7",
          city: "구미시",
          daysLeft: 0,
          subjects: ["미술", "기타"],
          lesson: "정규 강의",
          pay: "시급 22,000원–30,000원",
        },
      ],
      nextCursor: "7",
    });
  }
  assert.equal(calls.length, 3);
  for (const call of calls) {
    assert.equal(call.method, "GET");
    assert.equal(
      call.url,
      "/api/v1/public-jobs?districtId=4719000000&subject=ART&cursor=19",
    );
  }
});

test("강사 검색과 공개 번호 상세는 같은 추가 조건을 사용한다", async (t) => {
  const row = {
    ...summary,
    teaching: { ...teaching, address: "상세 주소", name: "실명" },
  };
  const calls = requests(
    t,
    Response.json({ items: [row], nextCursor: null }),
    Response.json(row),
  );
  const page = await listPublicJobs(instructor, filters, signal);
  const job = await getPublicJob(instructor, 7, signal);
  assert.equal(
    calls[0].url,
    "/api/v1/public-jobs?districtId=4719000000&subject=ART&workRegionId=4719010100&grade=M1&weekday=2&cursor=19",
  );
  assert.equal(calls[1].url, "/api/v1/public-jobs/7");
  assert.deepEqual(page, { items: [job], nextCursor: null });
  assert.deepEqual(job.teaching, {
    locality: "원평동",
    grades: ["중1", "고1"],
    experience: "경력 무관",
    starts: "협의 가능",
    schedule: [
      { day: "화", start: "15:00", end: "17:00" },
      { day: "일", start: "23:00", end: "24:00" },
    ],
  });
});

test("주소의 잘못된 검색 코드와 서버가 발급할 수 없는 커서는 전송하지 않는다", () => {
  assert.equal(
    boardSearch(instructor, {
      districtId: "임의 지역",
      workRegionId: filters.workRegionId,
      grade: "constructor",
      weekday: "0",
      subject: "없는 과목",
      cursor: "0",
    }).size,
    0,
  );
});

test("빈 목록은 정상 결과이며 이전과 같은 커서나 깨진 커서는 거부한다", async (t) => {
  const invalid = ["19", "30", "", "임의 커서"];
  requests(
    t,
    Response.json({ items: [], nextCursor: null }),
    ...invalid.map((nextCursor) =>
      Response.json({ items: [summary], nextCursor }),
    ),
  );
  assert.deepEqual(await listPublicJobs(null, {}, signal), {
    items: [],
    nextCursor: null,
  });
  for (const cursor of invalid)
    await assert.rejects(
      listPublicJobs(null, filters, signal),
      { code: "INVALID_RESPONSE" },
      cursor,
    );
});

test("상세 조회 실패와 다른 공고 응답을 예시 정보로 대체하지 않는다", async (t) => {
  const calls = requests(
    t,
    Response.json(
      {
        status: 404,
        code: "RESOURCE_NOT_FOUND",
        detail: "확인할 수 없습니다.",
      },
      { status: 404 },
    ),
    Response.json(
      { status: 503, code: "UNAVAILABLE", detail: "일시 장애" },
      { status: 503 },
    ),
    Response.json(summary),
  );
  await assert.rejects(getPublicJob(null, 1046, signal), {
    code: "RESOURCE_NOT_FOUND",
  });
  await assert.rejects(getPublicJob(null, 1046, signal), { status: 503 });
  await assert.rejects(getPublicJob(null, 1046, signal), {
    code: "INVALID_RESPONSE",
  });
  await assert.rejects(getPublicJob(null, -1, signal), {
    code: "INVALID_RESPONSE",
  });
  assert.equal(calls.length, 3);
});

test("비정상적인 코드·시간·급여와 강사 필드가 누락된 응답은 표시하지 않는다", async (t) => {
  const bad = [
    summary,
    { ...summary, teaching, subjects: ["임의 문자열"] },
    { ...summary, teaching, payMax: 1 },
    {
      ...summary,
      teaching: {
        ...teaching,
        slots: [{ weekday: 3, startMin: 870, endMin: 850 }],
      },
    },
  ];
  requests(t, ...bad.map((item) => Response.json(item)));
  for (const row of bad)
    await assert.rejects(getPublicJob(instructor, row.publicNo, signal), {
      code: "INVALID_RESPONSE",
    });
});
