"use server";

import {
  academyCanRecruit,
  ownerWorkspace,
} from "@/app/owner/_lib/academy-store";
import { postingAcademyId } from "@/components/owner/academy-types";
import { cookies } from "next/headers";
import { boardDemoPassword, demoAccountRole } from "./demo-accounts";
import { currentBoardSession } from "./board-server";
import {
  createSession,
  reservePublicNumber,
  revokeSession,
  sessionCookie,
  sessionLifetime,
  setPaused,
} from "./preview-store";

/** 서버가 알고 있는 예시 계정만 인증한다. 외부 이메일이나 비밀번호는 저장하지 않는다. */
export async function signInBoardExample(email: string, password: string) {
  const role = demoAccountRole(email);
  if (!role || password !== boardDemoPassword) return null;
  const jar = await cookies();
  await revokeSession(jar.get(sessionCookie)?.value);
  const key = await createSession(role);
  jar.set(sessionCookie, key, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionLifetime,
  });
  return role;
}

/** 역할 전환 및 로그아웃 시 서버 세션과 브라우저 쿠키를 함께 정리한다. */
export async function signOutBoardExample() {
  const jar = await cookies();
  await revokeSession(jar.get(sessionCookie)?.value);
  jar.delete(sessionCookie);
}

/** 원장이 모집 시작을 확정했을 때만 새 네 자리 공고 번호를 발급한다. 게시 선택은 별도다. */
export async function issueBoardNumber(requestKey: string, academyId: string) {
  if (!(await academyCanRecruit(academyId))) return false;
  if ((await currentBoardSession()).role !== "owner") return null;
  return reservePublicNumber(requestKey);
}

/** 공개 예시 두 건의 모집 중지·재개를 원장 예시 계정에서만 반영한다. */
export async function changeBoardRecruitment(id: string, paused: boolean) {
  if (
    (id !== "BT-1048" && id !== "BT-1047") ||
    typeof paused !== "boolean" ||
    (await currentBoardSession()).role !== "owner"
  )
    return false;
  const academyId = postingAcademyId(id === "BT-1047" ? "job-102" : "job-101");
  const state = await ownerWorkspace();
  if (
    state.selectedId !== academyId ||
    (!paused &&
      !state.academies.some(
        (a) => a.id === academyId && a.status === "approved",
      ))
  )
    return false;
  await setPaused(id, paused);
  return true;
}
