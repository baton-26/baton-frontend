import { PrivatePage } from "@/app/_lib/private-page";
import { OperatorMatches } from "@/components/admin/operator-matches";
export const metadata = { title: "매칭 관리 | 바톤 운영" };
/** 실제 운영자의 매칭 목록과 대리 기록 화면이다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/matches/search" member={<OperatorMatches />}>
      <p>실제 운영자 로그인이 필요해요.</p>
    </PrivatePage>
  );
}
