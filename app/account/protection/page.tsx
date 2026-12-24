import { PrivatePage } from "@/app/_lib/private-page";
import { AccountProtection } from "@/components/member/account-protection";
/** 실제 본인 세션에서만 차단 해제와 계정 탈퇴를 허용한다. */
export default function Page() {
  return (
    <PrivatePage path="/account/protection" member={<AccountProtection />}>
      <p>회원 보호 설정은 실제 로그인 후 이용할 수 있어요.</p>
    </PrivatePage>
  );
}
