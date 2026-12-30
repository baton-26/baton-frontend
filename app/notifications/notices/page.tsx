import { PrivatePage } from "@/app/_lib/private-page";
import { ReceivedNotices } from "@/components/member/received-notices";
export const metadata = { title: "운영 안내 | 바톤" };
/** 실제 수신자만 알림에서 운영 안내를 확인한다. */
export default function Page({
  searchParams,
}: PageProps<"/notifications/notices">) {
  return (
    <PrivatePage
      path="/notifications/notices"
      searchParams={searchParams}
      member={<ReceivedNotices />}
    >
      <p>실제 회원 로그인이 필요해요.</p>
    </PrivatePage>
  );
}
