import type { Metadata, Viewport } from "next";
import { brandIcon, publicPages, siteOrigin } from "@/app/_lib/seo";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";
import "@/components/baton-prototype.css";
import "@/components/instructor-prototype.css";
import "@/components/condition-forms.css";
import "@/components/member-home.css";
import "@/components/prototype-refinements.css";
import "@/components/footer-contact.css";
import "@/components/member/recommendations.css";
import "@/components/design-system.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: publicPages.home.title,
  description: publicPages.home.description,
  icons: { icon: brandIcon },
  // 새 회원 화면에 별도 설정이 없어도 기본적으로 검색에서 제외한다.
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
};

/** 모든 화면에 한국어 문서 설정과 공통 사업자 정보 푸터를 적용한다. */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="font-sans antialiased">
        <div className="baton-shell">
          <div className="baton-route-content">{children}</div>
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
