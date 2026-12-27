import { flag } from "./jobs";
import { integer, record } from "./member-data";
import { memberRequest, type WebMember } from "./session";

const path = "/accounts/me/notification-settings";

/** 회원 번호와 임의의 필드를 배제하고 세 선택과 현재 버전만 주고받는다. */
function parseSettings(value: unknown) {
  const r = record(value);
  return {
    rowVersion: integer(r.rowVersion),
    email: flag(r.email),
    recommendations: flag(r.recommendations),
    interviews: flag(r.interviews),
  };
}

/** 선택 이메일 전체 수신을 꺼도 주제별 선택은 남아 있다. */
export type Settings = ReturnType<typeof parseSettings>;

/** 회원 본인의 저장된 이메일 수신 설정을 확인한다. */
export async function getSettings(user: WebMember, signal: AbortSignal) {
  return parseSettings(
    await memberRequest(user, path, { signal, expectedStatus: 200 }),
  );
}

/** 저장이 성공하면 서버가 확정한 값과 다음 저장에 쓸 버전을 돌려준다. */
export async function saveSettings(
  user: WebMember,
  settings: Settings,
  signal: AbortSignal,
) {
  return parseSettings(
    await memberRequest(user, path, {
      method: "PUT",
      body: parseSettings(settings),
      signal,
      expectedStatus: 200,
    }),
  );
}
