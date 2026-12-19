import type { Metadata } from "next";
import { cookies } from "next/headers";
import { hasWebSessionCookie } from "./session-cookie";
import { sessionCookie } from "@/app/jobs/_lib/preview-store";

export const siteOrigin = "https://www.baton26.kr";
export const brandIcon = "/brand/baton-approved-icon.jpeg";

// 대표 주소와 사이트맵은 같은 공개 목록을 사용한다. 요청의 호스트와 쿼리를 복사하지 않는다.
export const publicPages = {
  home: {
    url: siteOrigin,
    title: "바톤 | 학원 강사 구인구직·비공개 매칭",
    description:
      "바톤은 근무 조건에 맞춰 학원에는 강사를, 강사에게는 채용 공고를 추천합니다. 서로의 조건을 익명으로 확인하고 양쪽 모두 면접을 원하면 일정을 조율합니다.",
  },
  owner: {
    url: `${siteOrigin}/guide?role=owner`,
    title: "학원 강사 채용 안내 – 구인 등록부터 면접 조율까지 | 바톤",
    description:
      "학원 인증과 구인 조건 등록 방법을 확인하세요. 추천받은 강사의 경력과 희망 조건을 익명으로 살펴보고 면접 일정을 조율하는 과정을 안내합니다.",
  },
  instructor: {
    url: `${siteOrigin}/guide?role=instructor`,
    title: "학원 강사 구직 안내 – 내 조건에 맞는 공고 추천받기 | 바톤",
    description:
      "담당 과목과 희망 급여, 근무 지역을 등록하고 조건에 맞는 학원 채용 공고를 추천받는 방법을 알아보세요. 이름과 연락처는 면접 일정 확정 후 양쪽이 동의해야 공개됩니다.",
  },
};

/** 홈과 이용 안내에서 회원 화면과 디자인 미리보기는 공통 검색 제외 규칙을 유지한다. */
export async function isPrivateView(query: Awaited<PageProps<"/">["searchParams"]>) {
  return (
    process.env.VERCEL_ENV === "preview" ||
    "state" in query ||
    "mode" in query ||
    "tab" in query ||
    (await cookies()).has(sessionCookie) ||
    (await hasWebSessionCookie())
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
