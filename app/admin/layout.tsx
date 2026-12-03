import { AdminFrame } from "@/components/admin/frame";
import "@/components/admin/admin.css";
/** 운영자 전용 내비게이션과 화면 레이아웃을 적용한다. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminFrame>{children}</AdminFrame>;
}
