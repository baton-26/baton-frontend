/** 일반구가 있는 시에서 해당 구에 속한 읍·면·동을 제공한다. */
type District = { name: string; localities: string[] };

/** 시·군·구에 읍·면·동이 바로 속하거나, 일반구를 거쳐 속하는 구조를 표현한다. */
type Municipality =
  | { name: string; localities: string[]; districts?: never }
  | { name: string; districts: District[]; localities?: never };

/** 서비스 대상 행정구역을 시·도부터 순서대로 제공한다. */
export type RegionCatalog = { name: string; municipalities: Municipality[] }[];

export const ACADEMY_REGION_KEY = "baton:academy-region:v1";

export const SERVICE_REGIONS: RegionCatalog = [
  {
    name: "경상북도",
    municipalities: [
      {
        name: "구미시",
        localities: [
          "선산읍",
          "고아읍",
          "산동읍",
          "무을면",
          "옥성면",
          "도개면",
          "해평면",
          "장천면",
          "송정동",
          "원평동",
          "지산동",
          "도량동",
          "선주원남동",
          "형곡동",
          "신평동",
          "비산동",
          "공단동",
          "광평동",
          "상모사곡동",
          "임오동",
          "인동동",
          "진미동",
          "양포동",
        ],
      },
      {
        name: "칠곡군",
        localities: [
          "왜관읍",
          "북삼읍",
          "석적읍",
          "지천면",
          "동명면",
          "가산면",
          "약목면",
          "기산면",
        ],
      },
    ],
  },
];

/** 저장된 경로를 행정구역에 대조한다. 예전 시·군 단위 경로는 해당 시·도가 명확할 때 복원한다. */
export function resolveWorkRegion(value: string, catalog = SERVICE_REGIONS) {
  const parts = value.trim().normalize("NFC").split(/\s+/).filter(Boolean);
  if (parts[0] === "경북") parts[0] = "경상북도";
  // 초기 구미 데이터에서는 분동 이름만 저장하기도 했다.
  if (parts.length === 1 && /^(형곡|신평)[12]동$/.test(parts[0])) {
    parts.unshift("경상북도", "구미시");
  }
  let province = catalog.find((item) => item.name === parts[0]);
  if (province) {
    parts.shift();
  } else if (parts.length) {
    const matches = catalog.filter((item) =>
      item.municipalities.some((city) => city.name === parts[0]),
    );
    if (matches.length === 1) province = matches[0];
  } else if (catalog.length === 1) {
    province = catalog[0];
  }

  let city = province?.municipalities.find((item) => item.name === parts[0]);
  if (city) parts.shift();
  else if (!parts.length && province?.municipalities.length === 1) {
    city = province.municipalities[0];
  }

  let district = city?.districts?.find((item) => item.name === parts[0]);
  if (district) parts.shift();
  else if (!parts.length && city?.districts?.length === 1) {
    district = city.districts[0];
  }

  const parents = [province?.name, city?.name, district?.name]
    .filter(Boolean)
    .join(" ");
  const options = district?.localities ?? city?.localities ?? [];
  const former =
    city?.name === "구미시" && parts.length === 1
      ? /^(형곡|신평)[12]동$/.exec(parts[0])
      : null;
  const candidate = former ? former[1] + "동" : parts[0];
  const locality =
    parts.length === 1 && options.includes(candidate) ? candidate : "";
  return {
    province,
    city,
    district,
    parents,
    options,
    locality,
    former: former ? `${parents} ${parts[0]}` : "",
    full: locality ? `${parents} ${locality}` : "",
    legacy: parts.length && !locality ? value.trim() : "",
  };
}

/** 중복된 희망 지역을 하나로 합치고 다시 선택해야 할 예전 이름을 따로 보존한다. */
export function readPreferredRegions(saved: unknown) {
  const paths = new Set<string>();
  const legacy = new Set<string>();
  const formerByArea = new Map<string, Set<string>>();
  for (const entry of Array.isArray(saved) ? saved : [saved]) {
    if (typeof entry !== "string" || !entry.trim()) continue;
    const region = resolveWorkRegion(entry);
    if (region.former) {
      const previous = formerByArea.get(region.full) ?? new Set<string>();
      previous.add(region.former);
      formerByArea.set(region.full, previous);
    } else if (region.full) paths.add(region.full);
    else legacy.add(entry.trim());
  }
  // 두 분동을 모두 골랐을 때만 종전 범위와 통합 동의 범위가 같다.
  for (const [area, former] of formerByArea) {
    if (former.size === 2 || paths.has(area)) paths.add(area);
    else for (const oldPath of former) legacy.add(oldPath);
  }
  return { paths: [...paths], legacy: [...legacy] };
}

/** 같은 상위 지역의 선택을 묶고, 대부분을 선택한 경우 빠진 지역을 짧게 표시한다. */
export function preferredRegionSummary(paths: string[]) {
  const groups = new Map<string, Set<string>>();
  for (const path of paths) {
    const { parents, locality } = resolveWorkRegion(path);
    if (!locality) continue;
    const names = groups.get(parents) ?? new Set<string>();
    names.add(locality);
    groups.set(parents, names);
  }
  const summaries = Array.from(groups, ([parents, names]) => {
    const { options } = resolveWorkRegion(parents);
    const excluded = options.filter((name) => !names.has(name));
    if (!excluded.length) return `${parents} 전체`;
    if (excluded.length < names.size) {
      return `${parents} ${names.size}곳 (${excluded.join(" · ")} 제외)`;
    }
    return `${parents} ${options.filter((name) => names.has(name)).join(" · ")}`;
  });
  return summaries.join(" / ") || "선택 전";
}
