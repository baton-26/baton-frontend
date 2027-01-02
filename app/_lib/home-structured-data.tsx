import { business, support } from "./business";
import { brandIcon, publicPages } from "./seo";

// 사이트의 발행자로 운영사를 한 번만 선언하고 공개 항목만 명시한다.
const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: business.name,
  alternateName: business.alternateName,
  url: publicPages.home.url,
  publisher: {
    "@type": "Organization",
    "@id": `${publicPages.home.url}/#organization`,
    name: business.name,
    alternateName: business.alternateName,
    legalName: business.name,
    url: publicPages.home.url,
    logo: new URL(brandIcon, publicPages.home.url).href,
    description: publicPages.home.description,
    email: support.email,
    telephone: support.internationalPhone,
    address: { "@type": "PostalAddress", ...business.address },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      availableLanguage: "ko",
      email: support.email,
      telephone: support.internationalPhone,
    },
  },
};

/** 공개 홈과 세션 확인 화면에서 같은 사이트·발행자 정보를 한 번만 제공한다. */
export function HomeStructuredData() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(website).replace(/</g, "\\u003c"),
      }}
    />
  );
}
