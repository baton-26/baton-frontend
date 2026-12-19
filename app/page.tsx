import type { Metadata } from "next";
import { Suspense } from "react";
import Loading from "@/app/loading";
import { BatonHome } from "@/components/baton-home";
import { hasWebSessionCookie } from "@/app/_lib/session-cookie";
import { WebSession } from "@/components/web-session";
import { currentMember } from "@/app/notifications/_lib/member-state";
import { business, support } from "@/app/_lib/business";
import {
  brandIcon,
  isPrivateView,
  publicMetadata,
  publicPages,
} from "@/app/_lib/seo";
import { homeActivity } from "@/app/_lib/home-activity";
import { BoardSessionRefresh } from "@/app/jobs/_lib/session-refresh";

/** 비회원 홈에서만 사이트 소유 확인값과 검색 정보를 제공한다. */
export async function generateMetadata({
  searchParams,
}: PageProps<"/">): Promise<Metadata> {
  const query = await searchParams;
  if ("role" in query || (await isPrivateView(query))) return {};

  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  const naver = process.env.NAVER_SITE_VERIFICATION?.trim();
  return {
    ...publicMetadata("home"),
    verification: {
      google: google || undefined,
      other: naver ? { "naver-site-verification": naver } : undefined,
    },
  };
}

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

/** 실제 회원은 브라우저에서 세션을 확인하고, 개발 전용 홈에서만 예시 활동 정보를 읽는다. */
async function Screen() {
  if (await hasWebSessionCookie()) {
    return (
      <WebSession guest={<BatonHome />}>
        <BatonHome webMember />
      </WebSession>
    );
  }
  const member = await currentMember();
  return (
    <div className="rec-private">
      <BoardSessionRefresh area="matches" validUntil={member?.validUntil} />
      <BatonHome
        initialMemberRole={member?.role}
        name={member?.profile.name}
        activity={member ? await homeActivity(member) : undefined}
      />
    </div>
  );
}

/** URL별 화면이 준비될 때까지 공통 로딩 상태를 표시한다. */
export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(website).replace(/</g, "\\u003c"),
        }}
      />
      <Suspense fallback={<Loading />}>
        <Screen />
      </Suspense>
    </>
  );
}
