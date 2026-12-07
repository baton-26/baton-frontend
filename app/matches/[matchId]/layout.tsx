import type { ReactNode } from "react";
/** 동적 주소의 셸만 빌드하며 당사자 정보는 각 요청의 세션을 확인한 뒤 읽는다. */
export function generateStaticParams() {
  return [{ matchId: "482131" }];
}
/** 권한 검사는 프록시와 요청별 서버 화면에서 동일하게 수행한다. */
export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
