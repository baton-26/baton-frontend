import { PrivatePage } from "@/app/_lib/private-page";
import { ReportManagement } from "@/components/admin/report";
export const metadata = { title: "신고·제재 관리 | 바톤 운영" };
/** 신고·제재 관리 화면을 연다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/reports/report-101">
      <ReportManagement />
    </PrivatePage>
  );
}
