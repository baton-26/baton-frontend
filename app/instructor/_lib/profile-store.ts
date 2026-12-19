import "server-only";
import { readCatalog, saveCatalog } from "@/app/jobs/_lib/recruitment-store";
import {
  changeSources,
  confirmedRounds,
} from "@/app/matches/_lib/condition-changes";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { cookies } from "next/headers";
import {
  boardPreviewRoot,
  readSession,
  sessionCookie,
} from "@/app/jobs/_lib/preview-store";
import { latestRevision } from "@/app/owner/_lib/revision-store";
import {
  SAMPLE_PROFILE,
  type InstructorProfile,
} from "@/components/instructor/profile";

const initial = { revision: 0, profile: SAMPLE_PROFILE };

/** 강사 미리보기의 서버 세션이 유효한 경우에만 기존 프로필을 읽고 저장할 수 있다. */
async function access() {
  const jar = await cookies();
  const sessionKey = jar.get(sessionCookie)?.value;
  const session = await readSession(sessionKey);
  if (!sessionKey || session.role !== "instructor" || !session.accountId)
    return null;
  const key = jar.get("baton-profile-instructor")?.value;
  const prefix = join(
    boardPreviewRoot,
    "profiles",
    session.accountId === "instructor-main" ? "instructor" : session.accountId,
  );
  return {
    memberId: session.accountId,
    context: createHash("sha256").update(sessionKey).digest("hex"),
    directory:
      key && /^[a-f0-9]{64}$/.test(key) ? join(prefix, key) : undefined,
  };
}

/** 편집 권한을 확인한 후 해당 브라우저·역할이 작성한 예시 프로필만 읽는다. */
export async function instructorWorkspace() {
  const scope = await access();
  if (!scope) return null;
  const saved = (await readCatalog()).profiles?.[scope.memberId];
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
  if (!scope || scope.context !== context) return { kind: "denied" } as const;
  const member = scope.memberId;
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
