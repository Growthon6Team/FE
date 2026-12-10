# 쉼표길 Frontend
실제 API 연동이 되어서 카메라글자인식, 길찾기 전부 정상작동합니다.

## 기술 스택

- React 19 + Vite + TypeScript
- Styled-Components + CSS 디자인 토큰 (`src/styles/tokens.css`)
- Zustand (최근 목적지 `localStorage` 영속화 포함)
- Axios (`src/api/client.ts`)
- ESLint + TypeScript ESLint

## 실행 방법

```bash
npm install
cp .env.example .env   # 실제 지도·길안내 사용 시 VITE_TMAP_APP_KEY 입력
npm run dev
```

### 동작 모드 (`.env`)
- **`VITE_API_MODE=auto` (기본값)**:
  - `VITE_API_BASE_URL` 입력 시 → `backend` 모드 (Spring Boot `/api/v1/...` 연동)
  - `VITE_API_BASE_URL` 비어 있고 `VITE_TMAP_APP_KEY` 입력 시 → `direct` 모드 (FE에서 **TMAP Web SDK JS V2 + TMAP POI/보행자/대중교통 API + 서울시 공공데이터 쉼터** 직접 연동)
  - 둘 다 비어 있으면 → `mock` 모드 (오프라인 테스트)
- `VITE_TMAP_APP_KEY`를 설정하면 `vite.config.ts`가 `index.html`에 TMAP Web SDK(JS V2)를 자동 주입해 실제 인터랙티브 지도를 렌더링합니다.
- `VITE_SEOUL_OPEN_API_KEY`를 설정하면 서울시 열린데이터광장 무더위쉼터(`TbGtnCwP`)를 조회하며, 미설정 시 내장된 서울시 주요 쉼터 실제 좌표를 사용합니다.
- 개발 서버에서 `/api/*` 요청은 `vite.config.ts` 프록시를 통해 `http://localhost:8080` 백엔드로 전달됩니다.


npm run lint
npm run build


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
