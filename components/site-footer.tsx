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

/** Keep navigation, business identification, and quiet contact links together in the footer. */
export function SiteFooter({ siteOrigin }: { siteOrigin: string }) {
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
          <BatonBrand href="/#top" />
          <section className="bf-business" aria-labelledby="bf-company-title">
            <h2 id="bf-company-title">사업자 정보</h2>
            <dl className="bf-identity">
              <div>
                <dt>상호명</dt>
                <dd>{business.name}</dd>
              </div>
              <div>
                <dt>대표자</dt>
                <dd>{business.representative}</dd>
              </div>
              <div>
                <dt>사업자등록번호</dt>
                <dd>{business.registrationNumber}</dd>
              </div>
            </dl>
            <dl className="bf-details">
              <div>
                <dt>사업장 주소</dt>
                <dd>{business.fullAddress}</dd>
              </div>
              <div>
                <dt>유료직업소개사업 등록번호</dt>
                <dd>{business.agencyRegistrationNumber}</dd>
              </div>
            </dl>
            <a className="bf-site" href={siteOrigin}>
              {new URL(siteOrigin).host}
            </a>
          </section>
        </div>
        <div className="bf-bottom">
          <div className="bf-contact" role="group" aria-label="고객센터">
            <strong>고객센터</strong>
            <a href={support.phoneHref} aria-label={`바톤 고객센터 전화 ${support.phone}`}>
              {support.phone}
            </a>
            <a href={support.emailHref}>{support.email}</a>
          </div>
          <span>© 2026 {business.alternateName}. 모두의 다음을 잇다.</span>
        </div>
      </div>
    </footer>
  );
}
