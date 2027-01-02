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
  /** 공개 주소를 유지한 채 본문 종류와 세션 확인 필요 여부만 미리 선택한다. */
  async rewrites() {
    const preview = { type: "cookie", key: "baton-board-preview" } as const;
    const guest = [
      preview,
      { type: "cookie" as const, key: "__Host-baton-access" },
      { type: "cookie" as const, key: "__Host-baton-refresh" },
    ];
    const role = {
      type: "query",
      key: "role",
      value: "(?<audience>owner|instructor)",
    } as const;

    return {
      beforeFiles: [
        // 규칙은 위에서 아래로 적용한다. 내부 경로를 직접 입력한 요청만 404로 보낸다.
        {
          source: "/public-view/:path*",
          destination: "/_unavailable-board-post",
        },
        { source: "/", missing: guest, destination: "/public-view/guest/home" },
        {
          source: "/guide",
          has: [role],
          missing: guest,
          destination: "/public-view/guest/:audience",
        },
        // 쿠키 값이나 계정 정보는 전달하지 않는다. 실제 로그인 여부는 기존 세션 API에서 확인한다.
        {
          source: "/",
          missing: [preview],
          destination: "/public-view/check/home",
        },
        {
          source: "/guide",
          has: [role],
          missing: [preview],
          destination: "/public-view/check/:audience",
        },
      ],
      // 개발 서버에서만 운영 Nginx와 같은 경로로 로컬 Spring Boot에 연결한다.
      afterFiles:
        process.env.NODE_ENV === "development"
          ? [
              {
                source: "/api/v1/:path*",
                destination: "http://127.0.0.1:8080/api/v1/:path*",
              },
            ]
          : [],
      fallback: [],
    };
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
