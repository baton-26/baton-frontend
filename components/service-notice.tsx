import Link from "next/link";
import type { ReactNode } from "react";
import { BatonBrand } from "./site-footer";

/** 서비스 준비 및 접근 불가 안내에 현재 위치와 이동 가능한 경로를 표시한다. */
export function ServiceNotice({
  section,
  eyebrow,
  title,
  icon,
  children,
  destination,
  action,
  extra,
}: {
  section: string;
  eyebrow?: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
  destination: string;
  action: string;
  extra?: ReactNode;
}) {
  return (
    <>
      <header className="notice-bar">
        <BatonBrand href="/" service />
        <span>{section}</span>
        <Link href="/" className="svc-btn outline">
          메인으로
        </Link>
      </header>
      <main className="notice-stage">
        <div className="notice-panel">
          <span className="notice-symbol" aria-hidden="true">
            {icon}
          </span>
          {eyebrow && <strong>{eyebrow}</strong>}
          <h1>{title}</h1>
          <p>{children}</p>
          <Link className="svc-btn primary" href={destination} prefetch={false}>
            {action}
          </Link>
          {extra}
        </div>
      </main>
    </>
  );
}
