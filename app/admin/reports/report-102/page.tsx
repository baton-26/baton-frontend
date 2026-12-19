import { PrivatePage } from "@/app/_lib/private-page";
import { ReportManagement } from "@/components/admin/report";
export const metadata = { title: "프로필 내용 신고 검토 | 바톤 운영" };
/** 신고 당시 익명 프로필과 해당 신고에만 연결된 처리 내용을 표시한다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/reports/report-102">
      <ReportManagement profile />
    </PrivatePage>
  );
}
