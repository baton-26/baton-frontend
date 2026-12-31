import test from "node:test";
import assert from "node:assert/strict";
import { id, webModule, requests, signal } from "./member-api.mjs";

const { resolveMatchRegions, resolveRegionOptions } =
  await webModule("components/member/region-names");
const user = { id, role: "INSTRUCTOR" };
const province = { id: "4700000000", name: "경상북도", level: "SIDO", parentId: null };
const city = { id: "4719000000", name: "구미시", level: "SIGUNGU", parentId: province.id };
const town = { id: "4719010100", name: "원평동", level: "EUPMYEONDONG", parentId: city.id };
const other = { ...town, id: "4719010200", name: "지산동" };

/** 지역 계층 한 단계의 서버 응답이다. */
function page(...items) {
  return Response.json({ items, nextCursor: null });
}

/** 공개된 공고 조건 변경 한 건이다. */
function change(from, to) {
  return {
    owner: true,
    before: { "근무 지역": from, 과목: "수학" },
    after: { "근무 지역": to, 과목: "영어" },
  };
}

test("같은 시의 현재 근무지와 여러 변경 이력을 상위 지역별 한 번씩만 요청한다", async (t) => {
  const calls = requests(t, page(province), page(city), page(town, other));
  const teacher = { owner: false, before: { "공고 지역": "희망 지역 외" }, after: { "공고 지역": "희망 지역에 포함" } };
  const first = change(town.id, other.id);
  const changes = [first, teacher, change(other.id, town.id), change(town.id, town.id)];
  const data = await resolveMatchRegions(user, town.id, changes, signal);
  const a = "경상북도 구미시 원평동";
  const b = "경상북도 구미시 지산동";
  assert.deepEqual(data, {
    place: a,
    changes: [change(a, b), teacher, change(b, a), changes[3]],
  });
  assert.equal(first.before["근무 지역"], town.id);
  assert.deepEqual(calls.map((call) => call.url), [
    "/api/v1/regions",
    "/api/v1/regions?parentId=4700000000",
    "/api/v1/regions?parentId=4719000000",
  ]);
});

test("서로 다른 군의 이전 지역이 사라져도 표시를 유지하고 다음 상세는 새로 조회한다", async (t) => {
  const county = { ...city, id: "4785000000", name: "칠곡군" };
  const previous = "4785025000";
  const calls = requests(
    t,
    page(province), page(city, county), page(town), page(),
    page(province), page(city), page({ ...town, name: "새 이름" }),
  );
  const data = await resolveMatchRegions(user, town.id, [change(previous, town.id)], signal);
  assert.equal(data.changes[0].before["근무 지역"], "기존 지역 (4785025000)");
  assert.equal(data.changes[0].after["근무 지역"], data.place);
  assert.equal(calls[3].url, "/api/v1/regions?parentId=4785000000");
  const next = await resolveMatchRegions(user, town.id, [], signal);
  assert.deepEqual(next, { place: "경상북도 구미시 새 이름", changes: [] });
  assert.equal(calls.length, 7);
});

test("공고에 저장된 지역명과 선택 목록은 한 요청에서 읽고, 다른 시·군은 미리 채우지 않는다", async (t) => {
  const calls = requests(t, page(province), page(city), page(town, other));
  const { places, regionLists } = await resolveRegionOptions(user, [town.id], signal);
  assert.equal(places[0].label, "경상북도 구미시 원평동");
  assert.deepEqual(regionLists.get(null), [province]);
  assert.deepEqual(regionLists.get(province.id), [city]);
  assert.deepEqual(regionLists.get(city.id), [town, other]);
  assert.equal(regionLists.has("4785000000"), false);
  assert.equal(calls.length, 3);
  const empty = await resolveRegionOptions(user, [], signal);
  assert.equal(empty.regionLists.size, 0);
  assert.deepEqual(empty.places, []);
});

test("지역 조회 실패를 숨기지 않고 재시도에서 정상 이름을 다시 확인한다", async (t) => {
  requests(t, page(province), page(town), page(province), page(city), page(town));
  await assert.rejects(resolveMatchRegions(user, town.id, [], signal));
  const retry = await resolveMatchRegions(user, town.id, [], signal);
  assert.equal(retry.place, "경상북도 구미시 원평동");
});
