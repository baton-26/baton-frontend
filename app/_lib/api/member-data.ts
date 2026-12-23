import { invalidResponse } from "./problem";
import { memberRequest, type WebMember } from "./session";

/** 업무 API에 전달하기 전에 검증한 커서와 화면에 필요한 항목만 유지한다. */
export type Page<T> = { items: T[]; nextCursor: string | null };

/** 배열과 null을 제외한 JSON 객체만 허용한다. */
export function record(value: unknown): Record<string, unknown> {
  if (!value || Array.isArray(value) || typeof value !== "object")
    throw invalidResponse(200);
  return value as Record<string, unknown>;
}

/** 문자열이 아닌 값이 URL이나 입력란에 들어가지 않도록 한다. */
export function str(value: unknown) {
  if (typeof value !== "string") throw invalidResponse(200);
  return value;
}

/** 서버가 명시한 null과 응답에서 누락된 값을 구분한다. */
export function nullable(value: unknown) {
  return value === null ? null : str(value);
}

/** API가 반환한 식별자만 경로 조각으로 사용한다. */
export function uuid(value: unknown) {
  const id = str(value);
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
    throw invalidResponse(200);
  return id;
}

/** 버전과 개수는 음수·소수·정밀도 손실을 허용하지 않는다. */
export function integer(
  value: unknown,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    throw invalidResponse(200);
  return value;
}

/** 알 수 없는 상태를 편집 가능한 기본 상태로 바꾸지 않는다. */
export function choice<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T {
  const code = str(value);
  const item = allowed.find((option) => option === code);
  if (item === undefined) throw invalidResponse(200);
  return item;
}

/** 목록의 각 항목도 단건 응답과 동일한 방식으로 읽는다. */
export function array<T>(value: unknown, parse: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) throw invalidResponse(200);
  return value.map(parse);
}

/** 서버 커서를 변형하거나 다음 페이지를 미리 요청하지 않는다. */
export async function readPage<T>(
  user: WebMember,
  path: string,
  parse: (value: unknown) => T,
  signal: AbortSignal,
  cursor?: string,
): Promise<Page<T>> {
  const url = cursor
    ? path +
      (path.includes("?") ? "&" : "?") +
      "cursor=" +
      encodeURIComponent(cursor)
    : path;
  const data = record(
    await memberRequest(user, url, { signal, expectedStatus: 200 }),
  );
  const nextCursor = nullable(data.nextCursor);
  if (nextCursor === "" || nextCursor === cursor) throw invalidResponse(200);
  return { items: array(data.items, parse), nextCursor };
}

/** 갱신 중 앞 페이지와 겹친 항목이 있어도 같은 행을 두 번 표시하지 않는다. */
export function appendPage<T extends { id: string }>(
  previous: Page<T>,
  next: Page<T>,
): Page<T> {
  const seen = new Set(previous.items.map((item) => item.id));
  return {
    items: [
      ...previous.items,
      ...next.items.filter((item) => !seen.has(item.id)),
    ],
    nextCursor: next.nextCursor,
  };
}

/** 영업일과 입력 날짜는 한국 시각 기준으로 비교한다. */
export function todayInKorea() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(
    new Date(),
  );
}
