import test from "node:test";
import assert from "node:assert/strict";
import { memberModule, id, signal, requests } from "./member-api.mjs";
const api = await memberModule("instructor-profile");
const form = await memberModule("profile-input");
const user = { id, role: "INSTRUCTOR" };
const preferences = {
  teaching: [{ subjectCode: "MATH", gradeCode: "M1" }],
  careerMonths: 0,
  regions: ["4719000000"],
  slots: [{ weekday: 1, startMin: 960, endMin: 1200 }],
  workTypes: ["REGULAR"],
  termType: "LONG",
  availableFrom: null,
  startNegotiable: true,
  availableUntil: null,
  minHourlyPay: 25000,
  minMonthlyPay: null,
  minLessonPay: null,
  extraDuties: ["NONE"],
  otherSubjectName: null,
  adjustments: {
    teaching: "REQUIRED",
    region: "REQUIRED",
    schedule: "NEGOTIABLE",
    pay: "REQUIRED",
    duties: "NEGOTIABLE",
  },
};
const profile = {
  preferences,
  conditionVersion: 1,
  updatedAt: "2026-12-01T12:22:14.314159Z",
  intro: null,
  scheduleNote: null,
  searchStatus: "PAUSED",
};

test("최초 제외가 만든 버전 1의 빈 프로필은 반영하고 다른 탭에서 수정한 내용은 보호한다", () => {
  const initial = {
    ...profile,
    updatedAt: null,
    conditionVersion: 0,
    preferences: {
      ...preferences,
      teaching: [],
      regions: [],
      slots: [],
      workTypes: [],
      termType: null,
      startNegotiable: false,
      extraDuties: [],
      minHourlyPay: null,
      careerMonths: null,
      adjustments: {},
    },
  };
  const created = {
    ...initial,
    conditionVersion: 1,
    updatedAt: profile.updatedAt,
  };
  assert.equal(api.canAdoptVersion(initial, created), true);
  assert.equal(
    api.canAdoptVersion(initial, { ...created, intro: "동시 수정" }),
    false,
  );
  assert.equal(api.canAdoptVersion(initial, profile), false);
});

test("신입은 0개월로 구직할 수 있고 단기 종료일과 기타 과목은 구직 중에 검사한다", () => {
  assert.deepEqual(form.profileErrors(profile, true), {});
  const partial = {
    preferences: {
      ...preferences,
      teaching: form.subjectPairs("OTHER", ["M1", "M2"]),
      termType: "SHORT",
      availableUntil: "2000-01-01",
      adjustments: {},
      regions: [],
    },
  };
  assert.deepEqual(form.profileErrors(partial, false), {});
  const required = form.profileErrors(partial, true);
  assert.ok(
    required.availableUntil &&
      required.otherSubjectName &&
      required.regions &&
      required.adjustments,
  );
  assert.equal(form.subjectPairs("MATH", ["H2"])[0].gradeCode, "H2");
  assert.ok(
    form.profileErrors(
      { preferences: { ...preferences, minLessonPay: 1.2 } },
      false,
    ).pay,
  );
});

test("같은 요일의 중복·역전을 막고 인접·다른 요일·자정 종료를 보존한다", () => {
  const slots = [
    ...preferences.slots,
    { weekday: 1, startMin: 1200, endMin: 1440 },
    { weekday: 3, startMin: 960, endMin: 1080 },
  ];
  assert.equal(form.asMinutes("00:00"), 0);
  assert.equal(form.asMinutes(""), -1);
  assert.equal(form.asTime(1440), "24:00");
  assert.equal(form.asTime(960), "16:00");
  assert.equal(form.timeError(slots, 1), undefined);
  slots[1].startMin = 1199;
  assert.ok(form.timeError(slots, 1));
  assert.equal(form.timeIssue(slots, 1).slot, slots[1]);
  assert.equal(form.timeIssue(slots, 1).field, "start");
  assert.equal(form.timeError(slots, 3), undefined);
  slots[2].endMin = 960;
  assert.ok(form.timeError(slots, 3));
  assert.equal(form.timeIssue(slots, 3).field, "end");
});

test("요일의 빈 시간대에서 수정할 시작과 종료 입력란을 구분한다", () => {
  const slot = { weekday: 4, startMin: -1, endMin: -1 };
  assert.equal(form.timeIssue([slot], 4).field, "start");
  slot.startMin = 600;
  assert.equal(form.timeIssue([slot], 4).field, "end");
  assert.equal(form.timeIssue([slot], 5), undefined);
});

test("저장과 구직 전환은 직전 서버 시각의 마이크로초와 조건 버전을 그대로 전달한다", async (t) => {
  const next = {
    ...profile,
    conditionVersion: 2,
    updatedAt: "2026-12-01T12:22:14.551955Z",
  };
  const calls = requests(
    t,
    Response.json(profile),
    Response.json(next),
    Response.json({ ...next, searchStatus: "SEARCHING" }),
  );
  const current = await api.getProfile(user, signal);
  const updated = await api.saveProfile(user, current, current, signal);
  const active = await api.changeSearch(user, updated, "SEARCHING", signal);
  assert.equal(active.searchStatus, "SEARCHING");
  assert.equal(calls[1].body.updatedAt, profile.updatedAt);
  assert.equal("searchStatus" in calls[1].body, false);
  assert.deepEqual(calls[1].body.preferences, preferences);
  assert.deepEqual(calls[2].body, {
    conditionVersion: 2,
    updatedAt: next.updatedAt,
    searchStatus: "SEARCHING",
  });
  assert.throws(() =>
    api.readProfile({
      ...profile,
      preferences: { ...preferences, workTypes: ["OTHER_TYPE"] },
    }),
  );
});

test("제외할 학원에 시·군·구 코드를 보내고 가입 여부를 응답에 보관하지 않는다", async (t) => {
  const input = { academyName: "검증", regionId: "4719000000", phone: null };
  const calls = requests(
    t,
    Response.json({ ...input, id, registered: true }, { status: 201 }),
    new Response(null, { status: 204 }),
  );
  const item = await api.addExclusion(user, { ...input, phone: " " }, signal);
  assert.deepEqual(item, { ...input, id });
  await api.removeExclusion(user, id, signal);
  assert.deepEqual(calls[0].body, input);
  assert.equal(calls[1].url, "/api/v1/instructors/me/excluded-academies/" + id);
});

test("식별 문구와 버전 충돌에 대해 덮어쓰기나 자동 재전송을 하지 않는다", async (t) => {
  const calls = requests(
    t,
    ...[400, 409].map((status) =>
      Response.json(
        {
          status,
          code: "REQUEST_INVALID",
          detail: "확인",
          errors: [
            {
              field: "intro",
              code: "IDENTIFYING_TEXT",
              message: "수정해 주세요.",
            },
          ],
        },
        { status },
      ),
    ),
  );
  await assert.rejects(
    api.saveProfile(user, profile, profile, signal),
    (error) => error.errors[0].field === "intro",
  );
  await assert.rejects(api.saveProfile(user, profile, profile, signal), {
    status: 409,
  });
  assert.equal(calls.length, 2);
});
