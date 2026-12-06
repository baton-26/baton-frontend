import "server-only";
import { cookies } from "next/headers";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  link,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { readSession, sessionCookie } from "@/app/jobs/_lib/preview-store";
import type {
  AcademyErrors,
  AcademyWorkspace,
} from "@/components/owner/academy-types";
import { initialWorkspace } from "./academy-fixtures";

const browserCookie = "baton-academy-preview";
const projectKey = createHash("sha256")
  .update(process.cwd())
  .digest("hex")
  .slice(0, 16);
const root = join(tmpdir(), "baton-academies-" + projectKey);

/** UI가 다시 입력하거나 새로 불러올 수 있는 명시적인 업무 오류다. */
export class AcademyValidation extends Error {
  /** 오류가 난 필드와 사용자 안내를 함께 전달한다. */
  constructor(readonly errors: AcademyErrors) {
    super("학원 입력을 확인해 주세요.");
  }
}

/** 로그인된 원장과 독립 시연의 자료를 서로 분리한다. 조회는 새 쿠키나 파일을 만들지 않는다. */
async function scope(create: boolean) {
  const jar = await cookies();
  const sessionKey = jar.get(sessionCookie)?.value;
  const { role } = await readSession(sessionKey);
  if (role === "instructor")
    throw new AcademyValidation({ form: "원장 계정에서 이용해 주세요." });
  let key = jar.get(browserCookie)?.value;
  if (!key || !/^[a-f0-9]{64}$/.test(key)) {
    if (!create) return undefined;
    key =
      role === "owner" && sessionKey
        ? createHash("sha256").update(sessionKey).digest("hex")
        : randomBytes(32).toString("hex");
    jar.set(browserCookie, key, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  }
  return join(root, role + "-" + key);
}

/** 작업 폴더 내의 가장 최근에 완전히 저장된 버전을 읽는다. */
async function latest(directory?: string): Promise<AcademyWorkspace> {
  if (!directory) return initialWorkspace;
  let names: string[];
  try {
    names = await readdir(directory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return initialWorkspace;
    throw error;
  }
  const revision = names.reduce(
    (max, name) =>
      /^\d+\.json$/.test(name) ? Math.max(max, parseInt(name, 10)) : max,
    0,
  );
  return revision
    ? JSON.parse(await readFile(join(directory, revision + ".json"), "utf8"))
    : initialWorkspace;
}

/** 요청한 브라우저와 역할의 학원 목록을 읽는다. */
export async function ownerWorkspace() {
  return latest(await scope(false));
}

/** 서로 다른 탭의 제출이 겹쳐도 먼저 기록된 버전에 새 변경을 적용해 유실을 막는다. */
export async function changeWorkspace(
  update: (before: AcademyWorkspace) => AcademyWorkspace,
) {
  const directory = (await scope(true))!;
  await mkdir(directory, { recursive: true, mode: 0o700 });
  for (;;) {
    const before = await latest(directory);
    const next = update(before);
    if (next === before) return before;
    const after = { ...next, revision: before.revision + 1 };
    const stage = join(directory, randomUUID() + ".tmp");
    await writeFile(stage, JSON.stringify(after), { mode: 0o600, flag: "wx" });
    try {
      await link(stage, join(directory, after.revision + ".json"));
      return after;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    } finally {
      await rm(stage, { force: true });
    }
  }
}

/** 모집 시작·재개 시 서버가 선택된 학원의 소속과 최신 인증 상태를 다시 검사한다. */
export async function academyCanRecruit(id: string) {
  try {
    const state = await ownerWorkspace();
    return (
      state.selectedId === id &&
      state.academies.some((a) => a.id === id && a.status === "approved")
    );
  } catch (error) {
    if (error instanceof AcademyValidation) return false;
    throw error;
  }
}
