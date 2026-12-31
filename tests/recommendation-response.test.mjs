import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const hooks = registerHooks({
  /** 프로젝트의 경로 별칭과 확장자 없는 TypeScript 가져오기를 테스트에서 해석한다. */
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server")
      return {
        url: "data:text/javascript,export const connection=async()=>{}",
        shortCircuit: true,
      };
    if (specifier === "next/headers")
      return {
        url: "data:text/javascript,export const cookies=()=>({has:()=>false})",
        shortCircuit: true,
      };
    if (specifier === "server-only")
      return { url: "data:text/javascript,export {}", shortCircuit: true };
    const local =
      context.parentURL?.startsWith(root.href) &&
      !context.parentURL.includes("/node_modules/");
    if (local && specifier.startsWith("@/"))
      specifier = new URL(specifier.slice(2) + ".ts", root).href;
    if (local && /^\.\.?\//.test(specifier) && !specifier.endsWith(".ts"))
      specifier += ".ts";
    const result = nextResolve(specifier, context);
    return result.url.startsWith(root.href) && result.url.endsWith(".ts")
      ? { ...result, format: "module-typescript" }
      : result;
  },
});

const { roundStatus, roundId } =
  await import("../app/matches/_lib/condition-round.ts");
const { hasDisclosure, reviseInterview } =
  await import("../app/matches/_lib/interview-change.ts");
const { findParticipantMatch, matchDetail, submitIntent, recommendations } =
  await import("../app/matches/_lib/match-store.ts");
const { isPast, formatMatchDeadline, anonymousTitle, recommendationUrl } =
  await import("../components/member/recommendations.ts");
const { nextSchedule } =
  await import("../app/matches/_lib/schedule-transition.ts");
const { disclosureView, publicSchedule, canEditInterview } =
  await import("../app/matches/_lib/interview-access.ts");
const { slotError, offerError, slotStart } =
  await import("../components/member/interview-slots.ts");
const {recordResult,resultStatus,interviewEndsAt}=await import("../app/matches/_lib/interview-result.ts");
hooks.deregister();

const match = { round: "first", deadline: "2026-12-09T06:00:00Z" };
const due = Date.parse(match.deadline);

test("기한 전 상대가 거절해도 본인의 응답 상태만 보이고 기한 뒤에는 미응답과 같은 결과다", () => {
  for (const role of ["instructor", "owner"]) {
    const other = role === "owner" ? "instructor" : "owner";
    for (const intents of [{}, { [other]: "decline" }, { [other]: "want" }]) {
      assert.equal(roundStatus(match, { intents }, role, due - 1), "required");
      assert.equal(roundStatus(match, { intents }, role, due), "unmatched");
    }
    assert.equal(
      roundStatus(
        match,
        { intents: { [other]: "decline", [role]: "want" } },
        role,
        due - 1,
      ),
      "waiting",
    );
    assert.equal(
      roundStatus(
        match,
        { intents: { instructor: "want", owner: "want" } },
        role,
        due,
      ),
      "matched",
    );
  }
});

test("같은 번호와 기한을 역할에 맞게 표시하고 응답 변경과 조건 변경 회차를 구분한다", () => {
  const item = { number: "482131", area: "구미시 인동동" };
  assert.equal(anonymousTitle({ ...item, role: "owner" }), "TC-482131");
  assert.equal(
    anonymousTitle({ ...item, role: "instructor" }),
    "AC-482131 · 구미시 인동동",
  );
  assert.equal(
    formatMatchDeadline(match.deadline),
    "12월 9일(수) 오후 3시까지",
  );
  assert.equal(
    roundId(match, { revision: 2 }),
    roundId(match, { revision: 1 }),
  );
  assert.notEqual(roundId(match, { number: 2 }), roundId(match, { number: 1 }));
  assert.equal(isPast({ status: "unmatched" }), true);
  assert.equal(isPast({ status: "waiting" }), false);
});

test("공고별 추천은 해당 원장과 공고에 한정하고 배정 순서와 상세 경로를 지킨다", async () => {
  const owner = { role: "owner", accountId: "owner-main" };
  const numbers = ["482131", "482304", "482286", "482167", "482209", "470185", "482510"];
  const rounds = Object.fromEntries(
    numbers.map((number) => [number, { revision: 0, intents: {} }]),
  );
  const rows = await recommendations(owner, "job-101", { rounds });
  assert.deepEqual(rows.map((item) => item.number), numbers);
  for (const row of rows) {
    assert.equal(recommendationUrl(row), "/owner/jobs/job-101/candidates/teacher-" + row.number);
  }
  for (const id of ["job-102", "job-103", "job-104"]) {
    assert.deepEqual(await recommendations(owner, id, { rounds }), []);
  }
});

test("당사자가 아닌 계정은 없는 번호와 동일하게 상세 및 저장이 거부된다", async () => {
  const stranger = { role: "instructor", accountId: "not-a-participant" };
  for (const number of ["482131", "000000"]) {
    assert.equal(findParticipantMatch(number, stranger), undefined);
    assert.equal(await matchDetail(number, stranger), null);
    assert.equal(
      await submitIntent(stranger, number, "first", "instructor", "want"),
      null,
    );
  }
});

test("공개 후 수정한 양측 필수가 충돌하면 동의를 지우고 기존 불일치와 협의 조건은 유지한다", () => {
  const state = {
    revision: 2,
    stage: "confirmed",
    slots: [{ id: "a", enabled: true }],
    selection: "a",
    consents: { owner: true, instructor: true },
  };
  const conflict = {
    label: "급여",
    different: true,
    jobRule: "필수",
    teacherRule: "필수",
  };
  const edits = [{ label: "급여", before: "240", after: "280" }];
  assert.ok(hasDisclosure(state));
  assert.ok(
    hasDisclosure(
      reviseInterview(state, "owner", [{ label: "소개" }], [conflict]),
    ),
  );
  assert.ok(
    hasDisclosure(
      reviseInterview(state, "owner", edits, [
        { ...conflict, teacherRule: "협의 가능" },
      ]),
    ),
  );
  const ended = reviseInterview(state, "owner", edits, [conflict]);
  assert.equal(ended.change.mode, "ended");
  assert.deepEqual(ended.consents, {});
  assert.equal(hasDisclosure(ended), false);
  assert.equal(hasDisclosure({ ...state, consents: { owner: true } }), false);
});

const first = {
  id: "slot-1",
  date: "2030-01-01",
  time: "15:00",
  enabled: true,
};
const second = { ...first, id: "slot-2", time: "15:45" };
const before = slotStart(first) - 1;
const initial = { revision: 0, stage: "accepted", slots: [], consents: {} };
const offer = {
  stage: "offered",
  slots: [first, second],
  venue: "테스트 장소",
};
const select = { stage: "selected", selection: second.id };
const confirm = { stage: "confirmed" };
const reschedule = { stage: "reschedule" };

/** 저장소와 동일하게 수락한 일정 변경에만 새 버전을 부여한다. */
function submit(state, role, action, now = before, revision = state.revision) {
  const next = nextSchedule(state, role, revision, action, now, "기본 장소");
  return next && { ...next, revision: state.revision + 1 };
}
const offered = submit(initial, "owner", offer);
const chosen = submit(offered, "instructor", select);
const confirmed = submit(chosen, "owner", confirm);
const shared = {
  ...confirmed,
  consents: { owner: true, instructor: true },
  previousVenue: "이전 면접 장소",
  lastConsentChange: { role: "owner", from: 2, through: 3 },
};

test("한국 시각·중복·겹치는 구간을 확인하고 직전 면접이 끝나는 시각은 허용한다", () => {
  assert.equal(slotStart(first), Date.parse("2030-01-01T06:00:00Z"));
  assert.equal(slotError(first, [first], before), "");
  assert.equal(offerError(offer.slots, before), "");
  assert.match(
    offerError([{ ...first, enabled: false }], before),
    /한 개 이상/,
  );
  assert.match(slotError(first, [], before + 1), /지난 시간/);
  for (const time of ["15:00", "15:44", "14:16"]) {
    const slots = [first, { ...second, time }];
    assert.match(offerError(slots, before - 3600000), /이미 등록/);
    assert.equal(
      submit(initial, "owner", { ...offer, slots }, before - 3600000),
      null,
    );
  }
  assert.equal(submit(initial, "owner", { ...offer, slots: [] }), null);
  assert.equal(submit(initial, "owner", offer, before + 1), null);
});

test("강사만 하나를 선택하고 원장만 그 시간으로 확정한다. 재전송·이전 회차는 거부한다", () => {
  assert.equal(submit(initial, "instructor", offer), null);
  assert.equal(submit(offered, "owner", select), null);
  assert.equal(submit(offered, "owner", confirm), null);
  assert.equal(submit(offered, "instructor", select, slotStart(second)), null);
  assert.equal(submit(chosen, "instructor", confirm), null);
  assert.equal(submit(chosen, "owner", confirm, slotStart(second)), null);
  assert.equal(
    submit(chosen, "owner", confirm, before, offered.revision),
    null,
  );
  assert.equal(submit(chosen, "owner", offer), null);
  assert.equal(confirmed.selection, second.id);
  assert.equal(confirmed.stage, "confirmed");
  assert.equal(submit(confirmed, "owner", confirm), null);
  assert.equal(submit(confirmed, "instructor", select), null);
});

test("보내지 않은 후보·면접 장소는 강사의 일정 응답에 포함하지 않는다", () => {
  const partial = submit(initial, "owner", {
    ...offer,
    slots: [first, { ...second, enabled: false }],
  });
  const summary = publicSchedule(partial, "instructor");
  assert.deepEqual(summary.slots, [first]);
  assert.equal("venue" in summary, false);
  assert.equal("defaultVenue" in summary, false);
  assert.equal(submit(partial, "instructor", select), null);
  assert.equal(
    submit(partial, "instructor", { ...select, selection: "slot-3" }),
    null,
  );
});

test("확정 전과 동의 대기 중 재조회에서는 상대 정보와 이전 장소가 전달되지 않는다", () => {
  for (const role of ["owner", "instructor"]) {
    for (const state of [
      chosen,
      confirmed,
      { ...shared, consents: { [role]: true } },
      { ...shared, cancelledBy: "owner" },
    ]) {
      const view = disclosureView(state, role, "instructor-main");
      assert.equal(view.contact, null);
      assert.equal(view.previousVenue, undefined);
    }
    assert.equal(disclosureView(chosen, role, "instructor-main").mine, null);
  }
  assert.equal(
    disclosureView(shared, "instructor", "instructor-main").contact.place,
    offer.venue,
  );
  assert.equal(
    disclosureView(shared, "owner", "instructor-main").contact.place,
    undefined,
  );
});

test("다른 일정 요청과 재조율 시 이전 번호·장소·동의를 재사용하지 않고 새로 확정한다", () => {
  const requested = submit(offered, "instructor", { stage: "requested" });
  assert.equal(requested.stage, "requested");
  assert.equal(requested.scheduleVersion, 2);
  assert.equal(submit(requested, "instructor", { stage: "requested" }), null);
  for (const role of ["owner", "instructor"]) {
    const next = submit(shared, role, reschedule);
    assert.equal(next.scheduleVersion, 2);
    assert.equal(next.selection, undefined);
    assert.deepEqual(next.slots, []);
    assert.deepEqual(next.consents, {});
    assert.equal(next.venue, undefined);
    assert.equal(next.previousVenue, undefined);
    assert.equal(next.lastConsentChange, undefined);
    assert.equal(submit(next, role, reschedule), null);
    const fresh = submit(
      submit(submit(next, "owner", offer), "instructor", select),
      "owner",
      confirm,
    );
    assert.equal(hasDisclosure(fresh), false);
    assert.equal(disclosureView(fresh, role, "instructor-main").contact, null);
  }
});

test("면접 시작·취소·조건 충돌로 종료되면 재조율할 수 없다", () => {
  assert.equal(canEditInterview(shared, slotStart(second)), false);
  assert.equal(submit(shared, "owner", reschedule, slotStart(second)), null);
  assert.equal(
    submit({ ...shared, cancelledBy: "owner" }, "instructor", reschedule),
    null,
  );
  assert.equal(
    submit({ ...shared, change: { mode: "ended" } }, "owner", reschedule),
    null,
  );
});

test("기한·면접 회차·이전 화면 제출을 구분하고 미진행 사유를 상대 공개 화면에 전달하지 않는다", () => {
  const slot = { id: "1", date: "2026-12-06", time: "15:00", enabled: true };
  const now = interviewEndsAt(slot);
  const initial = {
    revision: 4,
    stage: "confirmed",
    selection: "1",
    slots: [slot],
    consents: { owner: true, instructor: true },
    scheduleVersion: 2,
  };
  assert.equal(resultStatus(initial, now - 1), undefined);
  assert.equal(resultStatus(initial, now), "recordable");
  const missed = { held: false, reason: "absent", next: "reschedule" };
  assert.equal(recordResult(initial, 3, missed, "owner-main", now), null);
  const next = recordResult(initial, 4, missed, "owner-main", now);
  assert.equal(next.scheduleVersion, 3);
  assert.equal(resultStatus(next, now), undefined);
  assert.equal(recordResult(next, 4, missed, "owner-main", now), null);
  for (const role of ["instructor", "owner"]) {
    const view = disclosureView(next, role, "instructor-main");
    assert.equal(view.contact, null);
    assert.equal(view.slot, null);
    assert.doesNotMatch(JSON.stringify(view), /absent|reportedBy|owner-main/);
  }
});
