# 바톤 프론트엔드

바톤은 학원과 강사가 근무 조건을 먼저 확인하고, 양측이 동의하면 면접을 위해 연락처를 주고받는 서비스입니다.

## 이메일 회원가입과 인증

- 개발 서버의 `/auth?mode=signup`에서 원장 또는 강사로 가입할 수 있습니다. 실제 로컬 백엔드에 계정이 생성되므로 테스트용 주소와 비밀번호를 사용하세요. 메일 발송이 꺼진 환경에서는 계정을 만들 수 있어도 인증 메일은 도착하지 않습니다.
- 가입 직후와 로그인 화면에서 메일을 다시 요청할 수 있습니다. 재요청 성공은 접수만 뜻합니다. 메일 링크의 인증 정보는 주소에서 지우고 **이메일 인증하기**를 누를 때만 전송합니다. 인증 후 직접 로그인합니다. 인증 링크나 비밀번호는 로그와 이슈에 남기지 마세요.
- 운영 빌드는 기본적으로 가입 버튼을 비활성화합니다. 같은 출처의 `/api/v1` 연결, 실제 메일 수신 및 인증 링크 연결, 가입 약관 본문 확정과 백엔드 버전(현재 `0.1`) 일치를 확인한 뒤 Next.js 서버 실행 환경에 `BATON_SIGNUP_ENABLED=true`를 설정해 가입 화면을 엽니다. 이 설정은 화면에만 적용되며 서버 API 권한은 백엔드에서 관리합니다.

## 구글·네이버 웹 로그인과 가입

- Next.js 서버 실행 환경에서 `BATON_GOOGLE_ENABLED=true`는 **Google로 계속하기**를, `BATON_NAVER_ENABLED=true`는 **네이버로 계속하기**를 활성화합니다. 두 설정은 기본적으로 꺼져 있으며 개별로 켤 수 있습니다. 배포 시 프론트 컨테이너에 필요한 활성화 설정을 전달하고 [백엔드 제공자 설정](https://github.com/baton-26/baton-backend/blob/develop/docs/social-login-api.md)도 확인하세요. 클라이언트 ID와 비밀키는 백엔드에서만 관리합니다.
- 네이버 인증은 이메일과 프로필을 요청하지 않습니다. 소셜 가입 화면에서는 역할과 약관만 제출합니다. 로그인 수단과 가입할 계정은 백엔드가 인증 결과로 확인합니다.
- 기존 회원은 신규 가입을 닫아도 로그인할 수 있습니다. 신규 가입은 프론트 가입 화면과 백엔드의 가입 허용 설정이 모두 열려 있어야 합니다. 신규 회원은 구글 또는 네이버 인증 후 역할을 선택하고 필수 약관에 동의해야 가입이 완료됩니다. 이메일이 같아도 다른 수단으로 가입한 계정과 합치지 않습니다.
- 백엔드는 등록된 HTTPS 주소에서 각 제공자의 응답을 처리합니다. 로컬에서는 모의 응답으로 복귀와 가입을 확인하고 실제 계정으로는 해당 사이트에서 검증하세요. 인증 주소, 코드, 쿠키를 공유하거나 기록하지 마세요.

## 비밀번호 재설정

- 로그인 화면의 **비밀번호를 잊으셨나요?** 또는 내 계정의 **이메일 계정 비밀번호 재설정**에서 `/auth?mode=reset`을 엽니다. 현재 회원 API가 로그인 이메일과 가입 수단을 제공하지 않아 주소를 직접 입력합니다.
- `POST /api/v1/password-resets`의 202 응답은 접수를 뜻합니다. 가입 여부나 발송 제한은 구분하지 않습니다. 실제 메일 수신에는 백엔드의 메일 설정과 웹 연결이 필요합니다.
- 메일 링크의 인증 정보는 주소에서 바로 지웁니다. 새로고침하면 원래 메일 링크를 다시 열어야 합니다. 새 비밀번호를 제출한 뒤 `POST /api/v1/password-resets/confirm`에서 204를 받아야 변경이 완료됩니다. 기존 로그인은 무효가 되므로 새 비밀번호로 다시 로그인하세요.

## 로그인과 개발용 미리보기

- `/jobs`와 `/jobs/BT-{공개번호}`는 같은 출처의 [익명 공고 API](https://github.com/baton-26/baton-backend/blob/develop/docs/job-board-api.md)를 사용합니다. 공개되지 않은 상세에 HTTP 404를 반환하기 위해 Next.js에서도 쿠키 없이 공개 여부를 확인합니다. 이때 개발 서버는 `http://127.0.0.1:8080`, 운영 빌드는 Compose 내부의 `http://backend:8080`을 사용합니다. 별도 로컬 검증 환경에서는 서버 전용 `BATON_BOARD_API_ORIGIN`으로 확인 주소를 지정할 수 있습니다.

- `npm run dev`에서 실제 로그인은 로컬 Spring Boot 서버(`127.0.0.1:8080`)를 사용합니다. `/api/v1/auth/me`에서 확인한 역할에 따라 원장은 `/owner`, 강사는 `/instructor`, 운영자는 `/admin`을 사용합니다. 아직 연결하지 않은 업무 화면에는 준비 중 안내가 표시됩니다.
- 학원 정보, 구인 조건 작성, 강사 프로필의 지역 선택은 로그인 후 `GET /api/v1/regions`를 사용합니다. 상위 지역의 10자리 코드를 `parentId`로 보내 하위 지역을 조회합니다. 현재는 지역을 확인하고 선택할 수 있으며, 화면을 벗어나면 초기화됩니다. 실제 회원 화면에서는 조회에 실패해도 예시 지역을 사용하지 않습니다.
- 기존 디자인과 가상 데이터를 확인하려면 개발 서버의 `/auth`에서 **개발용 미리보기** 역할을 선택하세요. 실제 계정으로 로그인한 동안에는 먼저 로그아웃해야 합니다. 상단의 **미리보기 종료**를 누르면 로그인 화면으로 돌아갑니다.
- 운영 빌드와 Vercel 미리보기 배포에서는 개발용 세션을 발급하거나 읽지 않습니다. 실제 로그인에는 같은 출처의 `/api/v1` 경로를 Spring Boot로 연결하는 환경이 필요합니다.
- Node.js 26에서 `node --test tests/api.test.mjs tests/access.test.mjs`로 API와 역할별 접근 규칙을 확인합니다.

## 전체 테스트와 CI

Node.js 26에서 다음 순서로 실행합니다. [GitHub Actions CI](.github/workflows/ci.yml)도 `develop`과 `release` 대상 PR 및 `develop` 푸시에서 같은 검사를 수행합니다.

```sh
npm ci
npm run lint
npm run typecheck
npm run build
npm test
```

- `npm run typecheck`는 Next.js 라우트 타입을 먼저 생성하므로 첫 빌드 전에도 실행할 수 있습니다.
- `npm test`는 `tests/` 아래의 모든 `*.test.mjs`를 실행합니다. 웹 응답 테스트는 직전 프로덕션 빌드를 사용하므로 앱 코드를 바꿨다면 먼저 다시 빌드하세요.
- CI는 회원가입, 구글·네이버 로그인과 검색 소유 확인 태그를 켠 상태에서도 웹 응답을 한 번 더 검사합니다. 이 단계에서만 테스트용 설정을 사용하며 실제 로그인이나 메일 발송은 하지 않습니다.

## 검색 노출과 로컬 검증

[공개 페이지 목록](app/_lib/seo.ts)에 등록한 홈, 원장 이용 안내, 강사 이용 안내만 [사이트맵](app/sitemap.ts)에 포함합니다. 대표 주소는 `https://www.baton26.kr`로 고정합니다. [robots.txt](app/robots.ts)는 검색로봇이 각 화면의 `noindex`를 읽을 수 있게 합니다. 회원의 접근 권한은 기존 세션과 권한 검사로 확인합니다.

- 세션 쿠키가 있거나 디자인 미리보기 옵션을 사용하면 홈과 이용 안내도 검색에서 제외합니다. Vercel 미리보기에도 `noindex`를 적용합니다.
- [Next.js 설정](next.config.ts)에서 첫 HTML의 `head`에 검색 정보를 포함합니다. 응답을 늦추지 않도록 메타데이터를 정할 때는 요청의 쿼리와 쿠키만 확인하고 외부 API를 호출하지 않습니다.
- HTML 태그로 사이트 소유를 확인할 때는 운영 환경에 `GOOGLE_SITE_VERIFICATION` 또는 `NAVER_SITE_VERIFICATION`을 설정합니다. 발급된 태그의 공개 `content` 값만 넣습니다. 값이 없거나 공백이면 해당 태그를 생략합니다. Vercel에서 EC2로 이전할 때도 서버 실행 환경에 같은 값을 전달하고, 비회원 홈에서 태그를 다시 확인합니다.

위 빌드 후 웹 응답 테스트만 실행할 수도 있습니다.

```sh
node --test tests/seo.test.mjs
```

[검사 코드](tests/seo.test.mjs)가 `127.0.0.1`의 빈 포트에서 Next.js 서버를 열고 완료 후 종료합니다. 별도 터미널에서 서버를 실행할 필요가 없습니다. 검색엔진 소유 확인과 사이트맵 제출은 운영 배포 후 별도로 진행합니다.

## Docker로 실행하기

평소에는 `npm ci`로 설치하고 `npm run dev`로 실행합니다. 배포용 이미지는 이 저장소의 루트에서 만듭니다.

```sh
docker build -t baton-front:stage3 .
docker run --rm -p 127.0.0.1:13000:3000 baton-front:stage3
```

[로컬 홈](http://127.0.0.1:13000/)을 열어 확인합니다. 위 포트는 단독 확인용입니다. 다섯 컨테이너를 함께 실행할 때는 이미지만 만들고 백엔드 저장소의 `infra/docker/README.md`를 따릅니다. Nginx에서만 요청을 받으며 Next.js의 3000번 포트는 호스트에 직접 열지 않습니다.

- [Dockerfile](Dockerfile)의 빌드 단계에서만 `BATON_DOCKER=1`로 [독립 실행 출력](next.config.ts)을 켭니다. 일반 빌드와 Vercel에서는 이 변수를 설정하지 않습니다.
- 실행 이미지는 Node.js 26의 일반 사용자로 `server.js`를 실행합니다. 홈에 대한 HEAD 요청으로 상태를 확인합니다. `public`과 `.next/static`을 함께 복사합니다.
- [개발용 미리보기 세션](app/jobs/_lib/preview-store.ts)은 로컬 임시 파일을 사용합니다. 실제 회원의 로그인 상태는 Spring Boot에서 확인합니다.

## AWS 자동 배포

[Release CD](.github/workflows/cd.yml)는 원본의 보호된 `release` 브랜치가 갱신될 때 실행합니다. 포크와 개발 PR은 배포 대상에서 제외합니다. AWS 전환 전에는 Vercel의 운영 브랜치와 배포 영향을 별도로 확인합니다.

1. [백엔드 배포 절차](https://github.com/baton-26/baton-backend/blob/develop/infra/scripts/README.md)에 따라 서버를 준비하고 백엔드 첫 배포를 확인합니다.
2. 이 원본 저장소의 Actions Variables에 프론트엔드 전용 `BATON_DEPLOY_ROLE_ARN`과 대상 `BATON_INSTANCE_ID`를 등록합니다. GitHub OIDC로 인증하며 AWS 키나 DB 비밀번호는 등록하지 않습니다.
3. `develop`에서 `release`로 PR을 열어 CI 통과 후 **Create a merge commit**으로 병합합니다. 커밋 SHA 태그의 `linux/amd64` 이미지를 `baton-frontend` ECR에 게시하고 `BatonDeploy-frontend` 문서로 Next.js만 교체합니다. 재시도 시 동일한 태그를 재사용합니다.
4. Docker 상태와 Nginx를 거친 홈·정적 파일 응답을 검증합니다. Actions 성공과 SSM 최종 결과를 모두 확인합니다. 실패하면 마지막 정상 이미지로 복귀하지만 해당 CD는 실패로 남습니다. 첫 배포에 실패하면 해당 앱을 중지합니다. 시간 초과나 취소 시 기존 명령 ID로 상태를 확인합니다.

이 워크플로는 Vercel 연결, 도메인과 인증서를 변경하지 않습니다.

### Docker에서 프론트엔드를 전환할 때

Release CD는 이미지 태그와 동일한 전체 커밋 SHA를 `BATON_DEPLOYMENT_ID` 빌드 인수로 전달합니다. [Next.js 배포 버전](https://nextjs.org/docs/app/api-reference/config/next-config-js/deploymentId)은 이미지 안에 고정됩니다. 일반 로컬 빌드와 Vercel 설정은 유지합니다. 식별자를 생략한 로컬 이미지는 기존 단일 배포 시험에만 사용합니다.

서버에서 [Blue-Green 전환 도구](https://github.com/baton-26/baton-backend/blob/develop/infra/scripts/bluegreen/README.md)를 별도로 설치하고 활성화해야 합니다. 기존 화면도 버전이 있어야 하므로 최초 전환 전에 현재 서비스에 식별자가 포함된 이미지를 먼저 배포합니다. 새 문서 요청은 최신 앱으로, 이전 탭의 버전이 붙은 정적 파일과 화면 이동·서버 액션 요청은 직전 앱으로 보냅니다. Spring API와 로그인 세션은 그대로 유지합니다.

직전 버전 한 개를 다음 프론트 배포 준비 또는 운영자의 정리 시점까지 보존합니다. 그보다 오래된 탭이나 명시적인 새로고침까지 입력 유지를 보장하지 않습니다. 운영 전 로컬에서 서로 다른 두 빌드로 기존 탭의 공고 입력·저장 및 새 탭의 조회를 확인합니다. 구버전과 신버전 모두 같은 Spring API와 호환돼야 합니다.
