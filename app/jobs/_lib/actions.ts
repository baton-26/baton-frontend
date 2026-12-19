"use server";

import { standaloneProfileCookie } from "@/app/instructor/_lib/profile-store";
import { cookies } from "next/headers";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import {
  boardDemoPassword,
  conditionDemoAccounts,
  demoAccountRole,
} from "./demo-accounts";
import {
  createSession,
  revokeSession,
  sessionCookie,
  sessionLifetime,
} from "./preview-store";

/** 서버가 알고 있는 예시 계정만 인증한다. 외부 이메일이나 비밀번호는 저장하지 않는다. */
export async function signInBoardExample(
  email: string,
  password: string,
  remember = false,
) {
  if (process.env.NODE_ENV !== "development" || (await hasWebSessionCookie()))
    return null;
  const address = email.trim().toLowerCase();
  const role = demoAccountRole(address);
  if (!role || password !== boardDemoPassword) return null;
  const id =
    address === conditionDemoAccounts.time
      ? "instructor-time"
      : address === conditionDemoAccounts.duties
        ? "instructor-duties"
        : role + "-main";
  const jar = await cookies();
  if (jar.has(standaloneProfileCookie)) jar.delete(standaloneProfileCookie);
  await revokeSession(jar.get(sessionCookie)?.value);
  const key = await createSession(role, id);
  jar.set(sessionCookie, key, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    ...(remember === true ? { maxAge: sessionLifetime } : {}),
  });
  return role;
}

/** 역할 전환 및 로그아웃 시 서버 세션과 브라우저 쿠키를 함께 정리한다. */
export async function signOutBoardExample() {
  const jar = await cookies();
  if (jar.has(standaloneProfileCookie)) jar.delete(standaloneProfileCookie);
  await revokeSession(jar.get(sessionCookie)?.value);
  jar.delete(sessionCookie);
}
