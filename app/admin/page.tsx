import { Suspense } from "react";
import Loading from "@/app/loading";
import { AdminHome } from "@/components/admin/queue";
export const metadata = { title: "운영 업무 목록 | 바톤 운영" };
/** 운영 업무 목록 화면을 연다. */
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <AdminHome />
    </Suspense>
  );
}
