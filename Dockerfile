# 빌드에서만 개발 의존성을 설치하고 실행 이미지에는 추적된 서버 파일만 넣는다.
FROM node:26-bookworm-slim@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-fund --no-audit
COPY . .
# Release CD가 ECR 태그와 같은 공개 SHA를 전달한다. 기존 로컬 빌드에서는 생략할 수 있다.
ARG BATON_DEPLOYMENT_ID
RUN BATON_DOCKER=1 BATON_DEPLOYMENT_ID="$BATON_DEPLOYMENT_ID" npm run build

FROM node:26-bookworm-slim@sha256:4a5807762790d6e489c993634938788d597859e636be4c5219f4f3690119ba2f
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
ARG BATON_DEPLOYMENT_ID
LABEL org.opencontainers.image.revision="$BATON_DEPLOYMENT_ID"

# Next.js가 런타임 캐시를 쓸 수 있도록 하고, 별도로 배포되는 두 정적 경로도 포함한다.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/', {method:'HEAD', redirect:'manual'}).then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "server.js"]
