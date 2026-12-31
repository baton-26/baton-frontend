import type { ReactNode } from "react";

/** 원장·강사·운영자 화면에서 상태 이름과 같은 의미의 색을 함께 표시한다. */
export function StatusBadge({
  children,
  tone = "blue",
}: {
  children: ReactNode;
  tone?: "blue" | "amber" | "green" | "red" | "gray";
}) {
  return (
    <span className={`svc-status ${tone}`}>
      <span aria-hidden="true" />
      {children}
    </span>
  );
}
