import type { Metadata, Viewport } from "next";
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
  title: "바톤 | 학원과 강사를 잇는 비공개 매칭",
  description:
    "학원과 강사가 근무 조건을 먼저 확인하고 면접까지 이어가는 비공개 매칭 서비스입니다.",
  icons: { icon: "/brand/baton-approved-icon.jpeg" },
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
