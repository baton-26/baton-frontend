import { Suspense } from "react";
import { currentPreview } from "@/app/jobs/_lib/preview-store";
import { PreviewNotice } from "@/components/preview-notice";
import type { Metadata, Viewport } from "next";
import { siteOrigin } from "@/app/_lib/seo";
import { SiteFooter } from "@/components/site-footer";
import { SkipToContent } from "@/components/skip-to-content";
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
  // 회원 화면과 미리보기의 기본 문구는 공개 홈의 검색 문구와 분리한다.
  title: "바톤 | 학원과 강사를 잇는 비공개 매칭",
  description:
    "바톤은 학원과 강사가 근무 조건을 먼저 확인하고 면접까지 이어가는 비공개 매칭 서비스입니다.",
  // 새 회원 화면에 별도 설정이 없어도 기본적으로 검색에서 제외한다.
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
};

/** 개발 환경에서 서버가 확인한 예시 역할만 명시한다. */
async function PreviewStatus() {
  const { role } = await currentPreview();
  return role === "guest" ? null : <PreviewNotice role={role} />;
}

/** 모든 화면에 한국어 문서 설정과 공통 사업자 정보 푸터를 적용한다. */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="font-sans antialiased">
        <div className="baton-shell">
          <SkipToContent />
          {process.env.NODE_ENV === "development" && (
            <Suspense fallback={null}>
              <PreviewStatus />
            </Suspense>
          )}
          <div className="baton-route-content">{children}</div>
          <SiteFooter siteOrigin={siteOrigin} />
        </div>
      </body>
    </html>
  );
}
