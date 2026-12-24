import type { Region } from "@/app/_lib/api/regions";

/** 화면에는 전체 경로를 보여 주고 저장할 때는 읍·면·동의 id만 사용한다. */
export type SelectedRegion = { id: string; parentId: string; label: string };

/** 현재 시·군·구의 선택만 교체한다. 이름이 같아도 다른 지역의 선택은 그대로 남긴다. */
export function selectLocalities(
  previous: SelectedRegion[],
  province: Region,
  city: Region,
  options: Region[],
  ids: string[],
): SelectedRegion[] {
  const selected = new Set(ids);
  const next = options
    .filter((item) => item.parentId === city.id && selected.has(item.id))
    .map((item) => ({
      id: item.id,
      parentId: city.id,
      label: `${province.name} ${city.name} ${item.name}`,
    }));
  return [...previous.filter((item) => item.parentId !== city.id), ...next];
}
