# 바톤 프론트엔드

바톤은 학원과 강사가 근무 조건을 먼저 확인하고, 양측이 동의하면 면접을 위해 연락처를 주고받는 서비스입니다.

## Docker로 실행하기

평소에는 `npm ci`로 설치하고 `npm run dev`로 실행합니다. 배포용 이미지는 이 저장소의 루트에서 만듭니다.

```sh
docker build -t baton-front:stage3 .
docker run --rm -p 127.0.0.1:13000:3000 baton-front:stage3
```

[로컬 홈](http://127.0.0.1:13000/)을 열어 확인합니다. 위 포트는 단독 확인용입니다. 다섯 컨테이너를 함께 실행할 때는 이미지만 만들고 백엔드 저장소의 `infra/docker/README.md`를 따릅니다. Nginx에서만 요청을 받으며 Next.js의 3000번 포트는 호스트에 직접 열지 않습니다.

- [Dockerfile](Dockerfile)의 빌드 단계에서만 `BATON_DOCKER=1`로 [독립 실행 출력](next.config.ts)을 켭니다. 일반 빌드와 Vercel에서는 이 변수를 설정하지 않습니다.
- 실행 이미지는 Node.js 26의 일반 사용자로 `server.js`를 실행합니다. 홈에 대한 HEAD 요청으로 상태를 확인합니다. `public`과 `.next/static`을 함께 복사합니다.
- 현재 예시 계정의 [미리보기 세션](app/jobs/_lib/preview-store.ts)은 서버의 임시 파일에 저장되어 컨테이너 교체 시 사라집니다. 실제 회원을 받기 전에 Spring Boot 인증과 연동해야 합니다.
