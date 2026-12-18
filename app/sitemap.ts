import type { MetadataRoute } from "next";
import { publicPages } from "@/app/_lib/seo";

/** 공개를 승인한 화면의 대표 주소만 사이트맵에 넣는다. */
export default function sitemap(): MetadataRoute.Sitemap {
  return Object.values(publicPages).map(({ url }) => ({ url }));
}
