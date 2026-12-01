# 쉼표길 Frontend

노인 친화 도보·대중교통 길찾기 웹앱 **쉼표길**의 프론트엔드 프로젝트입니다.

## 기술 스택

- **Core**: React 19 + Vite + TypeScript
- **Styling**: Styled-Components + CSS 디자인 토큰 (`src/styles/tokens.css`)
- **State**: Zustand (최근 목적지 `localStorage` 영속화 포함)
- **HTTP**: Axios (`src/api/client.ts`)
- **Lint**: ESLint + TypeScript ESLint

## 실행 방법

```bash
npm install
npm run dev
```

- 개발 서버에서 `/api/*` 요청은 `vite.config.ts` 프록시를 통해 `http://localhost:8080` 백엔드로 전달됩니다.
- 환경변수 예시는 [.env.example](./.env.example)을 참고하세요.

```bash
# 린트 및 프로덕션 빌드 검증
npm run lint
npm run build
```

## 설계 문서

화면별 요청·응답 형식, 공통 오류 코드(`code` 기준 프론트엔드 처리) 및 ERD/DB 제약 조건 연동 기준은 아래 문서에 정리되어 있습니다.

- [API 명세서 (docs/API_SPEC.md)](./docs/API_SPEC.md)
- [ERD 및 DB 설계 연동 기준 (docs/ERD_DB_SPEC.md)](./docs/ERD_DB_SPEC.md)

## 주요 디렉터리 구조 (`src/`)

```text
src/
├── api/          # Axios 공통 인스턴스 및 OCR·장소·경로 API 호출
├── components/   # 공통 UI(Button) 및 지도(MapView) 컴포넌트
├── hooks/        # 카메라, GPS, 효과음, TTS 커스텀 훅
├── pages/        # Start, Main, Search, Camera, RouteSelect, Navigation, NotFoundPage
├── store/        # Zustand 전역 상태 (경로, 안내 진행, 최근 목적지)
├── styles/       # 시니어 친화 타이포그래피·고대비 디자인 토큰
├── types/        # API·장소·경로 TypeScript 타입 정의
└── utils/        # 카메라, 위치, 환경변수, 음성, 로거 유틸리티
```
