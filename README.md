# PODO App

Expo + React Native 기반 클라이언트 프로젝트다.

## 실행

```bash
npm install
npm run start
```

추가 실행:

```bash
npm run android
npm run ios
npm run web
```

## 웹 배포

정적 웹 빌드는 아래 명령으로 생성한다.

```bash
npm run build
```

빌드 결과물은 `dist/` 디렉터리에 생성된다. 정적 파일 호스팅(Vercel, Netlify, S3/CloudFront, Nginx 등)에 그대로 배포할 수 있다.

빌드 산출물 기준의 간단한 성능 게이트는 아래 명령으로 확인한다.

```bash
npm run build:perf
```

이미 `dist/`가 준비되어 있으면 아래 체크만 단독 실행할 수 있다.

```bash
npm run perf:bundle
```

현재 게이트는 로컬 Node 스크립트로 다음을 검사한다.

- `dist/` 전체 크기
- 전체 JavaScript raw 크기
- 전체 JavaScript gzip 크기

기본 예산은 현재 산출물 기준으로 `dist <= 2500 KiB`, `js raw <= 1900 KiB`, `js gzip <= 550 KiB`다. 필요하면 `BUNDLE_BUDGET_TOTAL_BYTES`, `BUNDLE_BUDGET_JS_BYTES`, `BUNDLE_BUDGET_JS_GZIP_BYTES` 환경 변수로 조정할 수 있다.

Lighthouse나 외부 네트워크에 의존하는 성능 측정은 아직 연결하지 않았다. 이 저장소 범위에서는 설치/실행 비용 대비 안정성이 낮아, 우선 재현 가능한 bundle size smoke check만 유지한다.

웹 환경의 API 주소는 `app.config.js`의 `expo.extra.apiBaseUrlWeb` 값을 사용한다. 배포 빌드에서는 환경변수로 운영 API 주소를 주입한다.

```bash
EXPO_PUBLIC_API_BASE_URL_WEB=https://api.example.com/api npm run build:perf
```

## 구조

```text
src/
  app/        # expo-router 라우트
  entities/   # 서버 계약과 가까운 타입
  features/   # 인증, 교환글 같은 기능 단위
  shared/     # API 클라이언트, 테마, 공통 UI
```

## API 설정

기본 API 주소는 `app.config.js`의 `expo.extra.apiBaseUrl`을 사용한다.

실기기에서 테스트할 때는 `localhost` 대신 실제 서버 주소로 바꿔야 한다.
# podo-web
