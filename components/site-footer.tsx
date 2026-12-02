import Link from "next/link";
import Image from "next/image";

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
        <b>바톤</b>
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
      <span>바톤</span>
    </Link>
  );
}

// The owner can replace these sample values together when the business information is ready.
const FOOTER_DETAILS = {
  note: "예시",
  identity: {
    상호: "바톤",
    대표자: "홍길동",
    "사업장 주소": "경북 구미시 예시로 00",
  },
  registrations: {
    사업자등록번호: "000-00-00000",
    "통신판매업 신고번호": "입력 예정",
    "직업정보제공사업 신고번호": "입력 예정",
  },
  phone: "010-1234-5678",
  email: "help@baton.example",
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
  const { note, identity, registrations, phone, email } = FOOTER_DETAILS;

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
            <h2 id="bf-company-title">
              사업자 정보{note && <small>{note}</small>}
            </h2>
            <div className="bf-columns">
              <BusinessFields fields={identity} />
              <BusinessFields fields={registrations} />
            </div>
          </section>
        </div>
        <div className="bf-bottom">
          <span className="bf-copyright">
            <span>© 2026 Baton.</span> <span>모두의 다음을 잇다.</span>
          </span>
          <div className="bf-contact">
            <a
              className="bf-phone"
              href={`tel:${phone.replaceAll("-", "")}`}
              aria-label={`바톤 전화 문의 ${phone}`}
            >
              {phone}
            </a>
            <span aria-hidden="true">·</span>
            <a href={`mailto:${email}`}>문의하기</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
