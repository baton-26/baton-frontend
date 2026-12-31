import type { NextConfig } from "next";

// 같은 release 이미지를 다시 실행해도 브라우저의 파일·서버 요청은 같은 버전을 가리킨다.
const deploymentId =
  process.env.BATON_DOCKER === "1" && process.env.BATON_DEPLOYMENT_ID
    ? process.env.BATON_DEPLOYMENT_ID
    : undefined;
if (deploymentId && !/^[a-f0-9]{40}$/.test(deploymentId)) {
  throw new Error("배포 버전에는 전체 Git 커밋 SHA가 필요합니다.");
}

const nextConfig: NextConfig = {
  ...(deploymentId ? { deploymentId } : {}),
  // Docker 이미지에만 독립 실행 서버를 포함하고 Vercel과 로컬 빌드 방식은 유지한다.
  output: process.env.BATON_DOCKER === "1" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // 역할과 세션에 따라 달라지는 제목·인증·검색 제외 태그를 첫 HTML의 head에 제공한다.
  htmlLimitedBots: /.*/,
  /** 개발 서버에서만 운영 Nginx와 같은 경로로 로컬 Spring Boot에 연결한다. */
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return [
      {
        source: "/api/v1/:path*",
        destination: "http://127.0.0.1:8080/api/v1/:path*",
      },
    ];
  },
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
