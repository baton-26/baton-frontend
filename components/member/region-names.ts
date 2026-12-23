import { listRegions } from "@/app/_lib/api/regions";
import type { WebMember } from "@/app/_lib/api/session";
import type { SelectedRegion } from "./region-selection";

/** 저장한 법정동코드의 상위 지역만 조회한다. 현재 목록에서 빠진 값도 저장 시 조용히 삭제하지 않는다. */
export async function resolveRegions(
  user: WebMember,
  ids: string[],
  signal: AbortSignal,
): Promise<SelectedRegion[]> {
  if (!ids.length) return [];
  const labels = new Map<string, string>();
  const provinces = await listRegions(user, null, signal);
  for (const province of provinces) {
    if (!ids.some((id) => id.startsWith(province.id.slice(0, 2)))) continue;
    const cities = await listRegions(user, province, signal);
    for (const city of cities) {
      const name = province.name + " " + city.name;
      labels.set(city.id, name);
      if (
        !ids.some((id) => id !== city.id && id.startsWith(city.id.slice(0, 5)))
      )
        continue;
      for (const town of await listRegions(user, city, signal))
        labels.set(town.id, name + " " + town.name);
    }
  }
  return ids.map((id) => ({
    id,
    parentId: id.slice(0, 5).padEnd(10, "0"),
    label: labels.get(id) ?? "기존 지역 (" + id + ")",
  }));
}
