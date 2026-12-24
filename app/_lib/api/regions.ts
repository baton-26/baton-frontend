import { invalidResponse } from "./problem";
import { memberRequest, type WebMember } from "./session";

/** 시·도부터 읍·면·동까지 서버가 제공하는 법정동코드와 표시 이름이다. */
export type Region = {
  id: string;
  name: string;
  level: "SIDO" | "SIGUNGU" | "EUPMYEONDONG";
  parentId: string | null;
};

const regionCode = /^[0-9]{10}$/;

/** 부모를 생략하면 시·도를 조회한다. 서버의 순서를 유지하고 다른 단계나 부모의 값은 거부한다. */
export async function listRegions(
  user: WebMember,
  parent: Pick<Region, "id" | "level"> | null,
  signal?: AbortSignal,
): Promise<Region[]> {
  if (
    parent &&
    (typeof parent.id !== "string" ||
      !regionCode.test(parent.id) ||
      (parent.level !== "SIDO" && parent.level !== "SIGUNGU"))
  )
    throw new TypeError("상위 지역 코드를 확인해 주세요.");
  const path = parent ? `/regions?parentId=${parent.id}` : "/regions";
  const data = await memberRequest(user, path, { signal, expectedStatus: 200 });
  if (
    !data ||
    typeof data !== "object" ||
    !("items" in data) ||
    !Array.isArray(data.items) ||
    !("nextCursor" in data) ||
    data.nextCursor !== null
  )
    throw invalidResponse(200);

  const level = !parent
    ? "SIDO"
    : parent.level === "SIDO"
      ? "SIGUNGU"
      : "EUPMYEONDONG";
  const parentId = parent?.id ?? null;
  const seen = new Set<string>();
  return data.items.map((item: unknown) => {
    if (
      !item ||
      typeof item !== "object" ||
      !("id" in item) ||
      typeof item.id !== "string" ||
      !regionCode.test(item.id) ||
      item.id === parentId ||
      seen.has(item.id) ||
      !("name" in item) ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      !("level" in item) ||
      item.level !== level ||
      !("parentId" in item) ||
      item.parentId !== parentId
    )
      throw invalidResponse(200);
    seen.add(item.id);
    return { id: item.id, name: item.name, level, parentId };
  });
}
