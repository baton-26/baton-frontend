import type { Metadata } from "next";
import { cookies } from "next/headers";
import { sessionCookie } from "@/app/jobs/_lib/preview-store";

export const siteOrigin = "https://www.baton26.kr";
export const brandIcon = "/brand/baton-approved-icon.jpeg";

// 대표 주소와 사이트맵은 같은 공개 목록을 사용한다. 요청의 호스트와 쿼리를 복사하지 않는다.
export const publicPages = {
  home: {
    url: siteOrigin,
    title: "바톤 | 학원과 강사를 잇는 비공개 매칭",
    description:
      "바톤은 학원과 강사가 근무 조건을 먼저 확인하고 면접까지 이어가는 비공개 매칭 서비스입니다.",
  },
  owner: {
    url: `${siteOrigin}/guide?role=owner`,
    title: "학원 원장 이용 안내 | 바톤",
    description:
      "학원 인증과 구인 조건 등록부터 익명 강사 추천, 면접 일정 조율과 양측 동의 후 연락처 공개까지 알아보세요.",
  },
  instructor: {
    url: `${siteOrigin}/guide?role=instructor`,
    title: "강사 이용 안내 | 바톤",
    description:
      "희망 과목과 근무 조건을 등록하고, 익명으로 학원 공고를 추천받아 면접 일정을 정하는 방법을 알아보세요.",
  },
};

/** 홈과 이용 안내에서 회원 화면과 디자인 미리보기는 공통 검색 제외 규칙을 유지한다. */
export async function isPrivateView(query: Awaited<PageProps<"/">["searchParams"]>) {
  return (
    process.env.VERCEL_ENV === "preview" ||
    "state" in query ||
    "mode" in query ||
    "tab" in query ||
    (await cookies()).has(sessionCookie)
  );
}

/** 승인된 공개 페이지에만 검색 및 공유 정보를 지정한다. */
export function publicMetadata(page: keyof typeof publicPages): Metadata {
  const { url, title, description } = publicPages[page];
  const image = { url: brandIcon, alt: "바톤 로고" };

  return {
    title,
    description,
    // 검색을 허용한 화면에서만 상위 레이아웃의 noindex를 해제한다.
    robots: null,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "바톤",
      locale: "ko_KR",
      url,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary", title, description, images: [image] },
  };
}
