import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker 이미지에만 독립 실행 서버를 포함하고 Vercel과 로컬 빌드 방식은 유지한다.
  output: process.env.BATON_DOCKER === "1" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // 역할과 세션에 따라 달라지는 제목·인증·검색 제외 태그를 첫 HTML의 head에 제공한다.
  htmlLimitedBots: /.*/,
  /** 레이아웃의 robots 메타 태그가 없는 회원용 JSON 응답도 검색에서 제외한다. */
  async headers() {
    const headers = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/notifications/unread", headers },
      { source: "/matches/:matchId/interview-status", headers },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
