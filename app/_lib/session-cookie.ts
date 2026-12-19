import "server-only";
import { cookies } from "next/headers";

/** 쿠키 존재 여부는 브라우저의 세션 확인과 검색 제외에만 사용한다. 역할이나 권한을 결정하지 않는다. */
export async function hasWebSessionCookie() {
  const jar = await cookies();
  return jar.has("__Host-baton-access") || jar.has("__Host-baton-refresh");
}
