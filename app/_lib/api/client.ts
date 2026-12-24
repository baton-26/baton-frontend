import { csrfHeader } from "./csrf";
import { ApiError, invalidResponse, readProblem } from "./problem";

/** 조회에는 본문을 허용하지 않고, 초안 삭제 등에는 버전을 JSON으로 보낼 수 있다. */
export type ApiRequest = { signal?: AbortSignal; expectedStatus?: number } & (
  | { method?: "GET"; body?: never }
  | { method: "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown }
);

/** 본문이 없는 성공과 JSON을 구분하고 업무 오류는 그대로 전달한다. */
async function readResponse(response: Response): Promise<unknown> {
  const { status } = response;
  if (status === 204) return undefined;

  const text = await response.text();
  if (status === 202 && !text) return undefined;

  const mediaType = response.headers
    .get("Content-Type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (
    mediaType !== "application/json" &&
    mediaType !== "application/problem+json"
  ) {
    throw invalidResponse(status);
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw invalidResponse(status);
  }
  if (!response.ok) throw readProblem(status, value);
  if (mediaType === "application/problem+json") throw invalidResponse(status);
  return value;
}

/** 브라우저에서 같은 출처의 웹 API를 한 번 호출한다. 성공 본문의 필드는 각 기능에서 검증한다. */
export async function apiRequest(
  path: string,
  { method = "GET", body, signal, expectedStatus }: ApiRequest = {},
): Promise<unknown> {
  if (typeof window === "undefined") {
    throw new Error("웹 API는 브라우저에서만 호출할 수 있습니다.");
  }
  // 경로 이동과 외부 URL을 차단하고 앱 전용 인증 요청을 웹 쿠키와 분리한다.
  if (
    !/^\/(?!app\/)[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\?[^#]*)?$/.test(path)
  ) {
    throw new TypeError("웹 API 경로를 확인해 주세요.");
  }

  signal?.throwIfAborted();
  const json = JSON.stringify(body);
  const headers: Record<string, string> = {
    Accept: "application/json, application/problem+json",
  };
  if (json !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    // 한 화면의 취소가 발급을 기다리는 다른 요청까지 취소하지 않게 한다.
    Object.assign(headers, await csrfHeader(() => apiRequest("/auth/csrf")));
    signal?.throwIfAborted();
  }

  try {
    const response = await fetch(`/api/v1${path}`, {
      method,
      body: json,
      headers,
      signal,
      mode: "same-origin",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
    });
    if (
      response.ok &&
      expectedStatus !== undefined &&
      response.status !== expectedStatus
    )
      throw invalidResponse(response.status);
    return await readResponse(response);
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof ApiError) throw error;
    // 전송 후 응답을 잃었을 수 있으므로 변경 요청을 자동으로 다시 보내지 않는다.
    throw new ApiError(
      null,
      "NETWORK_ERROR",
      "서버에 연결할 수 없어요. 연결 상태를 확인해 주세요.",
    );
  }
}
