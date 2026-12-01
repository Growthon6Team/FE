# 쉼표길 Frontend
아직 실제 API 연동은 안되어있습니다. 

## 기술 스택

- React 19 + Vite + TypeScript
- Styled-Components + CSS 디자인 토큰 (`src/styles/tokens.css`)
- Zustand (최근 목적지 `localStorage` 영속화 포함)
- Axios (`src/api/client.ts`)
- ESLint + TypeScript ESLint

## 실행 방법

```bash
npm install
npm run dev
```

- 개발 서버에서 `/api/*` 요청은 `vite.config.ts` 프록시를 통해 `http://localhost:8080` 백엔드로 전달됩니다.
- 환경변수 예시는 [.env.example](./.env.example)을 참고하세요.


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
