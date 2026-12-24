import { PrivatePage } from "@/app/_lib/private-page";
import { ReportQueue } from "@/components/admin/report-queue";
/** 신고 원문은 목록에 포함하지 않고 운영자가 선택한 경우에만 연다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/reports" member={<ReportQueue />}>
      <p>실제 운영자 로그인이 필요해요.</p>
    </PrivatePage>
  );
}
