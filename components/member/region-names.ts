import type { conditionNotice } from "@/app/_lib/api/recommendations";
import { listRegions, type Region } from "@/app/_lib/api/regions";
import type { WebMember } from "@/app/_lib/api/session";
import type { SelectedRegion } from "./region-selection";

/** 저장한 법정동코드의 상위 지역만 조회한다. 현재 목록에서 빠진 값도 저장 시 조용히 삭제하지 않는다. */
export async function resolveRegions(
  user: WebMember,
  ids: string[],
  signal: AbortSignal,
): Promise<SelectedRegion[]> {
  return (await resolveRegionOptions(user, ids, signal)).places;
}

/** 해당 폼을 열 때 이미 읽은 선택지다. 부모가 null이면 시·도 목록이다. */
export type RegionLists = ReadonlyMap<string | null, Region[]>;

/** 지역명과 함께 같은 요청에서 읽은 선택지를 반환해 첫 렌더의 재조회를 막는다. */
export async function resolveRegionOptions(
  user: WebMember,
  ids: string[],
  signal: AbortSignal,
) {
  const regionLists = new Map<string | null, Region[]>();
  if (!ids.length) return { places: [], regionLists };
  const labels = new Map<string, string>();
  /** 실제 응답이 있는 단계만 보관한다. */
  async function children(parent: Region | null) {
    const items = await listRegions(user, parent, signal);
    regionLists.set(parent?.id ?? null, items);
    return items;
  }
  const provinces = await children(null);
  for (const province of provinces) {
    if (!ids.some((id) => id.startsWith(province.id.slice(0, 2)))) continue;
    const cities = await children(province);
    for (const city of cities) {
      const name = province.name + " " + city.name;
      labels.set(city.id, name);
      if (
        !ids.some((id) => id !== city.id && id.startsWith(city.id.slice(0, 5)))
      )
        continue;
      for (const town of await children(city))
        labels.set(town.id, name + " " + town.name);
    }
  }
  const places = ids.map((id) => ({
    id,
    parentId: id.slice(0, 5).padEnd(10, "0"),
    label: labels.get(id) ?? "기존 지역 (" + id + ")",
  }));
  return { places, regionLists };
}

/** 서버가 상대에게 공개한 변경 전·후 조건만 다룬다. */
type Notice = ReturnType<typeof conditionNotice>;

/** 강사 희망 지역이나 변경되지 않은 근무지는 이름 변환 대상에서 제외한다. */
function changedRegions(change: Notice) {
  if (!("근무 지역" in change.before) || !("근무 지역" in change.after))
    return null;
  const from = change.before["근무 지역"];
  const to = change.after["근무 지역"];
  return from && to && from !== to ? { from, to } : null;
}

/** 한 상세 응답 안에서 현재 근무지와 여러 변경 이력의 상위 지역을 한 번씩만 조회한다. */
export async function resolveMatchRegions(
  user: WebMember,
  workRegionId: string,
  changes: Notice[],
  signal: AbortSignal,
) {
  const pairs = changes.map(changedRegions);
  const ids = new Set([workRegionId]);
  for (const pair of pairs) {
    if (!pair) continue;
    ids.add(pair.from);
    ids.add(pair.to);
  }
  const regions = await resolveRegions(user, [...ids], signal);
  const names = new Map(regions.map(({ id, label }) => [id, label]));
  return {
    place: regions[0].label,
    changes: changes.map((change, index) => {
      const pair = pairs[index];
      if (!pair) return change;
      return {
        ...change,
        before: { ...change.before, "근무 지역": names.get(pair.from)! },
        after: { ...change.after, "근무 지역": names.get(pair.to)! },
      };
    }),
  };
}
