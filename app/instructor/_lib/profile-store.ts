import "server-only";
import { readCatalog, saveCatalog } from "@/app/jobs/_lib/recruitment-store";
import {
  changeSources,
  confirmedRounds,
} from "@/app/matches/_lib/condition-changes";
import { createHash, randomBytes } from "node:crypto";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { cookies } from "next/headers";
import {
  boardPreviewRoot,
  readSession,
  sessionCookie,
} from "@/app/jobs/_lib/preview-store";
import {
  latestRevision,
  updateRevision,
} from "@/app/owner/_lib/revision-store";
import {
  SAMPLE_PROFILE,
  type InstructorProfile,
} from "@/components/instructor/profile";

export const standaloneProfileCookie = "baton-profile-demo";
const initial = { revision: 0, profile: SAMPLE_PROFILE };

/** 조회는 아무것도 만들지 않는다. 본인 예시 계정과 독립 디자인 체험에 다른 저장 공간을 사용한다. */
async function access() {
  const jar = await cookies();
  const sessionKey = jar.get(sessionCookie)?.value;
  const session = await readSession(sessionKey);
  const member = session.role === "instructor";
  const context = member
    ? createHash("sha256").update(sessionKey!).digest("hex")
    : "demo";
  const cookie = member ? "baton-profile-instructor" : standaloneProfileCookie;
  const key = jar.get(cookie)?.value;
  const prefix = join(
    boardPreviewRoot,
    "profiles",
    member
      ? session.accountId === "instructor-main"
        ? "instructor"
        : session.accountId!
      : "demo",
  );
  return {
    jar,
    memberId: member ? session.accountId : undefined,
    cookie,
    prefix,
    context,
    allowed: session.role !== "owner" && (!sessionKey || member),
    directory:
      key && /^[a-f0-9]{64}$/.test(key) ? join(prefix, key) : undefined,
  };
}

/** 편집 권한을 확인한 후 해당 브라우저·역할이 작성한 예시 프로필만 읽는다. */
export async function instructorWorkspace() {
  const scope = await access();
  if (!scope.allowed) return null;
  const saved =
    scope.memberId && (await readCatalog()).profiles?.[scope.memberId];
  const state = saved || (await latestRevision(scope.directory, initial));
  return { ...state, context: scope.context };
}

/** 다른 탭의 저장 또는 계정 변경을 감지하고, 프로필과 제외 목록을 한 번에 교체한다. */
export async function storeProfile(
  profile: InstructorProfile,
  revision: number,
  context: string,
  confirmation?: string,
) {
  const scope = await access();
  if (!scope.allowed || scope.context !== context)
    return { kind: "denied" } as const;
  const member = scope.memberId;
  if (member) {
    // 첫 저장에서 기존 세션별 자료를 이어받고 이후부터는 본인 계정의 프로필과 추천을 함께 갱신한다.
    const [older, sources] = await Promise.all([
      latestRevision(scope.directory, initial),
      changeSources("instructor", member),
    ]);
    const catalog = await saveCatalog((before) => {
      const current = before.profiles?.[member] ?? older;
      if (current.revision > 0 && isDeepStrictEqual(current.profile, profile))
        return before;
      if (current.revision !== revision) return before;
      const rounds = confirmedRounds(
        before,
        sources,
        { role: "instructor", before: current.profile, after: profile },
        confirmation,
      );
      return {
        ...before,
        profiles: {
          ...before.profiles,
          [member]: { revision: revision + 1, profile },
        },
        rounds,
      };
    });
    const state = catalog.profiles?.[member] ?? older;
    return isDeepStrictEqual(state.profile, profile)
      ? ({ kind: "saved", state } as const)
      : ({ kind: "conflict" } as const);
  }
  let directory = scope.directory;
  if (!directory) {
    const key = randomBytes(32).toString("hex");
    directory = join(scope.prefix, key);
    scope.jar.set(scope.cookie, key, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  }
  let conflict = false;
  const state = await updateRevision(directory, initial, (current) => {
    // 응답을 받지 못한 동일 제출은 이미 저장한 결과로 복원한다.
    if (current.revision > 0 && isDeepStrictEqual(current.profile, profile))
      return current;
    if (current.revision !== revision) {
      conflict = true;
      return current;
    }
    return { revision, profile };
  });
  return conflict
    ? ({ kind: "conflict" } as const)
    : ({ kind: "saved", state } as const);
}
