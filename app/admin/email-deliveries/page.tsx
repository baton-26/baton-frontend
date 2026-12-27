import { PrivatePage } from "@/app/_lib/private-page";
import { EmailFailures } from "@/components/admin/email-failures";

export const metadata = { title: "이메일 발송 실패 | 바톤 운영" };

/** 실제 운영자 세션에서만 실패 목록을 조회한다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/email-deliveries" member={<EmailFailures />}>
      <p>실제 운영자 로그인이 필요해요.</p>
    </PrivatePage>
  );
}
