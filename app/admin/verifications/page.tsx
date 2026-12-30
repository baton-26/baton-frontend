import { PrivatePage } from "@/app/_lib/private-page";
import { AcademyReviews } from "@/components/admin/academy-reviews";

export const metadata = { title: "학원 인증 검수 | 바톤 운영" };

/** 업무 현황의 대기 건과 별도로 상태별 검수 대장과 이전 처리 이력을 제공한다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/verifications" member={<AcademyReviews />}>
      <p>실제 운영자 로그인이 필요해요.</p>
    </PrivatePage>
  );
}
