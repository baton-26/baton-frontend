import { PrivatePage } from "@/app/_lib/private-page";
import { OperatorJobs } from "@/components/admin/operator-jobs";

export const metadata = { title: "모집 공고 관리 | 바톤 운영" };

/** 게시판 공개 여부와 관계없이 실제 운영자만 모집 현황을 연다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/jobs" member={<OperatorJobs />}>
      <p>실제 운영자 로그인이 필요해요.</p>
    </PrivatePage>
  );
}
