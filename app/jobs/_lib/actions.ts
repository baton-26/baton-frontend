"use server";

import { cookies } from "next/headers";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { previewAccounts, type PreviewAccount } from "./demo-accounts";
import { createSession, revokeSession, sessionCookie } from "./preview-store";

/** 개발 전용 선택에서만 세션을 발급한다. 실제 로그인 폼의 이메일과 비밀번호를 받지 않는다. */
export async function signInBoardExample(account: PreviewAccount) {
  if (
    process.env.NODE_ENV !== "development" ||
    typeof account !== "string" ||
    !Object.hasOwn(previewAccounts, account) ||
    (await hasWebSessionCookie())
  )
    return null;
  const { role, accountId } = previewAccounts[account];
  const jar = await cookies();
  await revokeSession(jar.get(sessionCookie)?.value);
  const key = await createSession(role, accountId);
  jar.set(sessionCookie, key, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return role;
}

/** 역할 전환 및 로그아웃 시 서버 세션과 브라우저 쿠키를 함께 정리한다. */
export async function signOutBoardExample() {
  if (process.env.NODE_ENV !== "development") return;
  const jar = await cookies();
  await revokeSession(jar.get(sessionCookie)?.value);
  jar.delete(sessionCookie);
}
