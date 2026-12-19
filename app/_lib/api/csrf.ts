import { invalidResponse } from "./problem";

/** 변경 요청이 겹칠 때 최초 CSRF 쿠키가 서로 덮어써지지 않도록 발급 중인 요청만 공유한다. */
let pending: Promise<Record<string, string>> | undefined;

/** Spring이 전달한 헤더만 사용하며 잘못된 응답으로 본 요청이 전송되는 것을 막는다. */
function asHeader(value: unknown): Record<string, string> {
  if (
    typeof value !== "object" ||
    value === null ||
    !("header" in value) ||
    typeof value.header !== "string" ||
    !/^X-[A-Za-z0-9-]+$/i.test(value.header) ||
    !("token" in value) ||
    typeof value.token !== "string" ||
    !/^[\x21-\x7E]+$/.test(value.token)
  ) {
    throw invalidResponse(200);
  }
  return { [value.header]: value.token };
}

/** 발급이 끝나면 성공·실패와 관계없이 다음 변경 요청에서 현재 쿠키에 맞춰 다시 읽는다. */
export function csrfHeader(load: () => Promise<unknown>) {
  pending ??= load()
    .then(asHeader)
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
