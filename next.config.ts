import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker 이미지에만 독립 실행 서버를 포함하고 Vercel과 로컬 빌드 방식은 유지한다.
  output: process.env.BATON_DOCKER === "1" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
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
