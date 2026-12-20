import Link from "next/link";
import Image from "next/image";
import { business, support } from "@/app/_lib/business";

/** Link the approved Baton mark and name to the requested home destination. */
export function BatonBrand({
  href,
  service = false,
}: {
  href: string;
  service?: boolean;
}) {
  if (service) {
    return (
      <Link className="svc-brand" href={href} aria-label="바톤 홈">
        <span className="svc-brand-icon">
          <Image
            src="/brand/baton-approved-icon.jpeg"
            alt=""
            width={32}
            height={32}
          />
        </span>
        <b>{business.name}</b>
      </Link>
    );
  }
  return (
    <Link className="brand" href={href} aria-label="바톤 홈">
      <span className="brand-mark" aria-hidden="true">
        <Image
          src="/brand/baton-approved-icon.jpeg"
          alt=""
          width={32}
          height={32}
        />
      </span>
      <span>{business.name}</span>
    </Link>
  );
}

const identity = {
  상호명: business.name,
  대표자: business.representative,
  "사업장 주소": business.fullAddress,
};

const registrations = {
  사업자등록번호: business.registrationNumber,
  "유료직업소개사업 등록번호": business.agencyRegistrationNumber,
};

/** Present business details with their labels in a consistent reading order. */
function BusinessFields({ fields }: { fields: Record<string, string> }) {
  return (
    <dl className="bf-fields">
      {Object.entries(fields).map(([label, value]) => (
        <div className="bf-field" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Keep navigation, business identification, and quiet contact links together in the footer. */
export function SiteFooter() {
  return (
    <footer className="site-footer business-footer">
      <div className="bf-nav-band">
        <nav className="bf-wrap bf-nav" aria-label="푸터 이용 안내와 정책">
          <div className="bf-nav-group">
            <Link href="/guide?role=owner">원장 이용 안내</Link>
            <Link href="/guide?role=instructor">강사 이용 안내</Link>
          </div>
          <div className="bf-nav-group">
            <Link href="/legal/privacy?tab=terms">이용약관</Link>
            <Link className="bf-privacy" href="/legal/privacy?tab=privacy">
              개인정보 처리방침
            </Link>
          </div>
        </nav>
      </div>
      <div className="bf-wrap">
        <div className="bf-body">
          <div className="bf-brand">
            <BatonBrand href="/#top" />
            <p>학원과 강사를 잇는 비공개 매칭, 바톤</p>
          </div>
          <section className="bf-business" aria-labelledby="bf-company-title">
            <h2 id="bf-company-title">사업자 정보</h2>
            <div className="bf-columns">
              <BusinessFields fields={identity} />
              <BusinessFields fields={registrations} />
            </div>
          </section>
        </div>
        <div className="bf-bottom">
          <span className="bf-copyright">
            <span>© 2026 {business.alternateName}.</span>{" "}
            <span>모두의 다음을 잇다.</span>
          </span>
          <div className="bf-contact" role="group" aria-label="고객센터">
            <a
              className="bf-phone"
              href={support.phoneHref}
              aria-label={`바톤 고객센터 전화 ${support.phone}`}
            >
              {support.phone}
            </a>
            <span aria-hidden="true">·</span>
            <a href={support.emailHref}>{support.email}</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
