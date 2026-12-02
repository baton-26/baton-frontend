import { ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

/** 서비스 내부 경로를 링크로 연결한다. */
export const ServiceLink = ({
  href,
  children,
  className = "",
  ...props
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  "aria-label"?: string;
}) => (
  <Link className={className} href={href} {...props}>
    {children}
  </Link>
);
/** 이동과 실행 동작을 일관된 버튼 스타일로 표시한다. */
export const ActionButton = ({
  children,
  href,
  kind = "primary",
  onClick,
}: {
  children: React.ReactNode;
  href?: string;
  kind?: "primary" | "quiet" | "outline";
  onClick?: () => void;
}) =>
  href ? (
    <Link className={`svc-btn ${kind}`} href={href}>
      {children}
    </Link>
  ) : (
    <button className={`svc-btn ${kind}`} onClick={onClick} type="button">
      {children}
    </button>
  );
/** 홈으로 돌아가는 브랜드 마크를 표시한다. */
const Brand = () => (
  <Link href="/" className="svc-brand">
    <span className="svc-brand-icon">
      <Image
        src="/brand/baton-approved-icon.jpeg"
        alt=""
        width={32}
        height={32}
      />
    </span>
    <b>바톤</b>
  </Link>
);
/** 정책 페이지에서 안내와 가입 화면으로 이동하는 메뉴를 제공한다. */
export function PublicHeader() {
  return (
    <header className="svc-public-head">
      <div>
        <Brand />
        <nav>
          <ServiceLink href="/guide?role=owner">이용 안내</ServiceLink>
          <ServiceLink href="/legal/privacy">개인정보 안내</ServiceLink>
        </nav>
        <div>
          <ServiceLink href="/auth">로그인</ServiceLink>
          <ActionButton href="/auth?mode=signup&role=owner">
            바톤 시작하기 <ArrowRight size={16} />
          </ActionButton>
        </div>
      </div>
    </header>
  );
}
/** 화면 제목 위에 현재 업무를 표시한다. */
export function Label({ children }: { children: React.ReactNode }) {
  return <div className="svc-label">{children}</div>;
}
/** 업무 진행 상태를 색상과 텍스트로 전달한다. */
export function Status({
  children,
  tone = "blue",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <span className={`svc-status ${tone}`}>
      <span /> {children}
    </span>
  );
}
/** 페이지 제목과 설명, 대표 동작을 묶는다. */
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="svc-page-heading">
      <div>
        {eyebrow && <Label>{eyebrow}</Label>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
