import type { ReactNode } from "react";
import { WebSession } from "@/components/web-session";
import { hasWebSessionCookie } from "./session-cookie";

/** 공개 데이터의 범위는 유지하고 브라우저에서 검증한 세션으로 내 계정 링크만 제공한다. */
export async function PublicSession({ children }: { children: ReactNode }) {
  if (!(await hasWebSessionCookie())) return children;
  return <WebSession guest={children}>{children}</WebSession>;
}
