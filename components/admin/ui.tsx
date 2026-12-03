import Link from "next/link";
import { ChevronRight } from "lucide-react";
export { PageHeading as Heading } from "../owner/layout";
/** 운영 상태를 글자와 색상으로 표시한다. */
export function Chip({
  children,
  tone = "blue",
}: {
  children: React.ReactNode;
  tone?: "blue" | "amber" | "green" | "red" | "gray";
}) {
  return (
    <span className={`admin-chip ${tone}`}>
      <i />
      {children}
    </span>
  );
}

/** 검수·조율·신고 처리에 쓰는 버튼의 공통 모양과 상태를 적용한다. */
export function AdminButton({
  children,
  variant = "primary",
  ...props
}: React.ComponentProps<"button"> & {
  variant?: "primary" | "outline" | "quiet" | "danger" | "success";
}) {
  return (
    <button type="button" {...props} className={`svc-btn ${variant}`}>
      {children}
    </button>
  );
}
/** 목록에서 해당 업무의 상세 내용으로 이동한다. */
export function PageTitleLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link className="admin-row-link" aria-label={label + " 열기"} href={href}>
      열기 <ChevronRight size={16} />
    </Link>
  );
}
