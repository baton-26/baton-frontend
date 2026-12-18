import type { MetadataRoute } from "next";
import { siteOrigin } from "@/app/_lib/seo";

/** 검색로봇이 페이지별 noindex 지시를 읽을 수 있도록 문서 접근을 허용한다. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteOrigin}/sitemap.xml`,
  };
}
