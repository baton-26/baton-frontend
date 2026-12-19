import { PrivatePage } from "@/app/_lib/private-page";
import { VerificationDetail } from "@/components/admin/verification";
export const metadata = { title: "학원 인증 검수 | 바톤 운영" };
/** 학원 인증 검수 화면을 연다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/verifications/verification-101">
      <VerificationDetail />
    </PrivatePage>
  );
}
