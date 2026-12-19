import "server-only";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { createHash, randomBytes } from "node:crypto";
import {
  link,
  mkdir,
  open,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BoardRole } from "./board-types";

const project = createHash("sha256")
  .update(process.cwd())
  .digest("hex")
  .slice(0, 16);
export const boardPreviewRoot = join(
  tmpdir(),
  "baton-board-preview-" + project,
);
export const sessionLifetime = 8 * 3600;
export const sessionCookie = "baton-board-preview";

/** 백엔드 연동 전까지 이 체크아웃의 서버만 쓰는 임시 저장소를 준비한다. */
async function directory(name: string) {
  const path = join(boardPreviewRoot, name);
  await mkdir(path, { recursive: true, mode: 0o700 });
  return path;
}

/** 없는 파일은 초기 상태로 처리하고 그 밖의 저장소 오류는 호출자에게 알린다. */
function missing(error: unknown, code = "ENOENT") {
  return error instanceof Error && "code" in error && error.code === code;
}

/** 확인된 예시 계정의 역할과 만료 시각을 서버에 보관하고 불투명한 키만 돌려준다. */
export async function createSession(
  role: Exclude<BoardRole, "guest">,
  accountId: string,
) {
  const key = randomBytes(32).toString("hex");
  const until = Date.now() + sessionLifetime * 1000;
  await writeFile(
    join(await directory("sessions"), key),
    JSON.stringify({ role, until, accountId }),
    { flag: "wx", mode: 0o600 },
  );
  return key;
}

/** 쿠키에 역할을 담지 않고 서버에 등록된 유효한 세션만 신뢰한다. */
export async function readSession(
  key?: string,
): Promise<{ role: BoardRole; validUntil?: number; accountId?: string }> {
  if (!key || !/^[a-f0-9]{64}$/.test(key)) return { role: "guest" };
  if (process.env.NODE_ENV !== "development" || (await hasWebSessionCookie()))
    return { role: "guest" };
  try {
    const record = JSON.parse(
      await readFile(join(boardPreviewRoot, "sessions", key), "utf8"),
    );
    if (
      record.until > Date.now() &&
      (record.role === "instructor" || record.role === "owner")
    )
      // 기존 세션은 이 역할별로 하나씩 제공하던 검증된 기본 계정에서만 발급됐다.
      return {
        role: record.role,
        validUntil: record.until,
        accountId: record.accountId ?? record.role + "-main",
      };
  } catch (error) {
    if (!missing(error)) throw error;
  }
  return { role: "guest" };
}

/** 로그아웃한 토큰으로 이전 강사 응답을 다시 읽지 못하도록 서버 기록도 삭제한다. */
export async function revokeSession(key?: string) {
  if (key && /^[a-f0-9]{64}$/.test(key))
    await rm(join(boardPreviewRoot, "sessions", key), { force: true });
}

/** 서버에 중지로 기록된 예시 공고 번호를 읽는다. */
export async function pausedNumbers() {
  try {
    return new Set(await readdir(join(boardPreviewRoot, "paused")));
  } catch (error) {
    if (missing(error)) return new Set<string>();
    throw error;
  }
}

/** 같은 등록 요청은 같은 번호를 돌려준다. 원자적 하드 링크 생성으로 동시 등록도 구분한다. */
export async function reservePublicNumber(requestKey: string) {
  if (!/^[a-f0-9]{32}$/.test(requestKey))
    throw new Error("올바르지 않은 등록 요청입니다.");
  const tickets = await directory("requests");
  const numbers = await directory("numbers");
  const ticket = join(tickets, requestKey);
  const handle = await open(ticket, "a", 0o600);
  await handle.close();
  const stamp = await stat(ticket);
  const capacity = 9999 - 1049 + 1;
  // 요청 키별 시작점을 분산하고 충돌하면 다음 번호를 확인한다.
  const first = parseInt(requestKey.slice(0, 8), 16) % capacity;
  for (let offset = 0; offset < capacity; offset++) {
    const id = "BT-" + (1049 + ((first + offset) % capacity));
    const path = join(numbers, id);
    try {
      await link(ticket, path);
      return id;
    } catch (error) {
      if (!missing(error, "EEXIST")) throw error;
      const taken = await stat(path);
      if (stamp.dev === taken.dev && stamp.ino === taken.ino) return id;
    }
  }
  throw new Error("예시 공고 번호를 모두 사용했습니다.");
}
