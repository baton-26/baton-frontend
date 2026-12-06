import "server-only";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { latestRevision, updateRevision } from "./revision-store";
import { basename, join } from "node:path";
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

/** 요청한 브라우저와 역할의 학원 목록을 읽는다. */
export async function ownerWorkspace() {
  return latestRevision(await scope(false), initialWorkspace);
}

/** 서로 다른 탭의 제출이 겹쳐도 먼저 기록된 버전에 새 변경을 적용해 유실을 막는다. */
export async function changeWorkspace(
  update: (before: AcademyWorkspace) => AcademyWorkspace,
) {
  const directory = (await scope(true))!;
  return updateRevision(directory, initialWorkspace, update);
}

/** 브라우저에 노출하지 않는 시연 사용자 식별자와 현재 소유 학원을 함께 조회한다. */
export async function recruitmentAccess(create = false) {
  const directory = await scope(create);
  const workspace = await latestRevision(directory, initialWorkspace);
  const key = directory ? basename(directory) : undefined;
  const signedOwner = key
    ? key.startsWith("owner-")
    : (await readSession((await cookies()).get(sessionCookie)?.value)).role ===
      "owner";
  return { key, signedOwner, workspace };
}
