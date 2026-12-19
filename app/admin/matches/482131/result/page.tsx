import { PrivatePage } from "@/app/_lib/private-page";
import { OperatorResult } from "@/components/admin/operator-result";
export const metadata = { title: "면접 결과 대리 기록 | 바톤 운영" };
/** 이미 일정이 지난 운영자용 예시 매칭을 연다. */
export default function Page() {
  return (
    <PrivatePage path="/admin/matches/482131/result">
      <OperatorResult />
    </PrivatePage>
  );
}
