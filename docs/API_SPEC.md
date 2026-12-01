# API 명세서 (쉼표길)

> **프로젝트:** Growthon6Team · 쉼표길 (어르신 손글씨 OCR 및 휴식 기반 길 안내 서비스)  
> **작성일:** 2026-12-01 · **상태:** 초안

---

## 1. 기본 URL 및 인증

- **기본 URL:** `미정` (배포 후 `https://{도메인}/api/v1` 형태로 반영 예정, 로컬 개발은 Vite `/api` 프록시 → `http://localhost:8080`)
- **인증 방식:** 인증 없음 (비로그인 공개 API, 최근 목적지 및 음성 설정은 클라이언트 `localStorage`·상태로 관리)
- **CORS 허용 출처:** 개발 환경 `http://localhost:5173` (React + Vite) 및 프론트엔드 배포 도메인
- **공통 오류 응답 형식:** 프론트엔드(`src/types/api.ts`, `src/api/client.ts`)는 `code` 값을 기준으로 오류 화면을 분기 처리합니다.

```json
{
  "code": "ERROR_CODE",
  "message": "오류 안내 메시지"
}
```

---

## 2. 메서드 | 경로 | 설명

| 메서드 | 경로 | FE 연동 파일 | 설명 |
| --- | --- | --- | --- |
| `POST` | `/api/v1/ocr/search` | `src/api/pictureApi.ts` | 종이 목적지 촬영 이미지 OCR 인식 및 장소 후보 검색 |
| `GET` | `/api/v1/places/search` | `src/api/placeApi.ts` | 출발지·목적지 텍스트 직접 검색 (공용) |
| `POST` | `/api/v1/routes/search` | `src/api/routeApi.ts` | 도보·대중교통 추천 경로(최대 3개) + 구간 안내 + 도보 주변 쉼터 조회 |

---

## 3. 공통 오류 코드

| HTTP 상태 | 오류 코드 | 발생 조건 | 대응 화면 |
| --- | --- | --- | --- |
| `400 Bad Request` | `INVALID_REQUEST` | 필수 요청 필드 누락 또는 타입·길이·좌표 범위 위반 | 공통 |
| `400 Bad Request` | `INVALID_IMAGE_FILE` | 이미지 파일 누락, 미지원 확장자(`jpg`, `jpeg`, `png` 외), 용량(10MB) 초과 | 목적지 촬영 |
| `404 Not Found` | `ROUTE_NOT_FOUND` | 출발지~목적지 간 이동 가능한 경로 없음 | 경로 검색 결과 없음 |
| `422 Unprocessable Entity` | `OCR_TEXT_NOT_FOUND` | 사진에서 인식 가능한 글자를 추출하지 못함 | 목적지 글자 인식 실패 |
| `502 Bad Gateway` | `EXTERNAL_API_ERROR` | CLOVA OCR, 카카오맵, TMAP 외부 API 호출 실패 | 경로 검색 연결 오류 |

---

## 4. 엔드포인트 상세 명세

### 1) 종이 목적지 OCR 인식 및 장소 후보 검색 (`pictureApi.ts`)

- **기능 / 화면** — `CameraPage`에서 '사진 찍기' 버튼 클릭 시 호출 (후보 1개면 목적지 확인, 여러 개면 장소 선택, 0개면 결과 없음 화면으로 분기)
- **메서드와 경로** — `POST /api/v1/ocr/search`
- **인증과 권한** — 인증 불필요. `Content-Type: multipart/form-data`
- **요청**
  - 폼 데이터: `image` (파일, 필수 — `jpg`, `jpeg`, `png`, 최대 10MB)
  - 쿼리 파라미터 (선택): `lat`, `lng` (실수 — 현재 위치 위경도, 후보 거리순 정렬 참고용)
- **성공 응답** — `200 OK`
  - `rawText`(문자열, CLOVA OCR 추출 원문), `candidates`(배열, 카카오맵 검색 결과 — 결과가 없으면 빈 배열 `[]` 반환)

```json
{
  "rawText": "서울시청",
  "candidates": [
    {
      "kakaoPlaceId": "11112222",
      "placeName": "서울시청",
      "address": "서울 중구 세종대로 110",
      "latitude": 37.5662952,
      "longitude": 126.9779451
    }
  ]
}
```

- **실패 응답**
  - `400 Bad Request` · `INVALID_IMAGE_FILE` · 파일 누락, 확장자 또는 용량(10MB) 위반
  - `422 Unprocessable Entity` · `OCR_TEXT_NOT_FOUND` · 사진에서 글자를 인식하지 못함
  - `502 Bad Gateway` · `EXTERNAL_API_ERROR` · CLOVA OCR 또는 카카오맵 API 호출 실패

```json
{
  "code": "OCR_TEXT_NOT_FOUND",
  "message": "글자를 읽지 못했어요. 종이가 잘 보이게 다시 찍어 주세요."
}
```

- **담당자 / 상태** — 노강민 / 초안

---

### 2) 출발지·목적지 텍스트 직접 검색 (`placeApi.ts`)

- **기능 / 화면** — `SearchPage`에서 출발지(`Origin`) 또는 목적지(`Destination`) 검색 버튼 클릭 시 호출
- **메서드와 경로** — `GET /api/v1/places/search`
- **인증과 권한** — 인증 불필요
- **요청**
  - 쿼리 파라미터:
    - `query` (문자열, 필수 — 앞뒤 공백 제거 후 1~100자)
    - `lat`, `lng` (실수, 선택 — 현재 위치 위경도)
  - 예시: `GET /api/v1/places/search?query=서울시청&lat=37.5650&lng=126.9770`
- **성공 응답** — `200 OK`
  - 최대 10건 반환 (페이지네이션 없음). 검색 결과가 없으면 `candidates: []` 반환 (`ErrorView`에서 '검색한 장소가 없어요' 표시)

```json
{
  "candidates": [
    {
      "kakaoPlaceId": "11112222",
      "placeName": "서울시청",
      "address": "서울 중구 세종대로 110",
      "latitude": 37.5662952,
      "longitude": 126.9779451
    },
    {
      "kakaoPlaceId": "11113333",
      "placeName": "서울시청 서소문청사",
      "address": "서울 중구 덕수궁길 15",
      "latitude": 37.564422,
      "longitude": 126.975678
    }
  ]
}
```

- **실패 응답**
  - `400 Bad Request` · `INVALID_REQUEST` · `query` 누락 또는 길이 조건(1~100자) 위반
  - `502 Bad Gateway` · `EXTERNAL_API_ERROR` · 카카오맵 API 호출 실패

```json
{
  "code": "INVALID_REQUEST",
  "message": "장소 이름이나 주소를 1~100자로 입력해 주세요."
}
```

- **담당자 / 상태** — 노강민 / 초안

---

### 3) 도보·대중교통 추천 경로 탐색 (`routeApi.ts`)

- **기능 / 화면** — '여기로 가기' 클릭, `RouteSelect`의 `대중교통`/`걸어서` 탭 전환, 또는 `NavigationPage`에서 '길 다시 찾기' 클릭 시 호출
- **메서드와 경로** — `POST /api/v1/routes/search`
- **인증과 권한** — 인증 불필요. `Content-Type: application/json`
- **요청**
  - JSON 본문:
    - `mode` (문자열, 필수 — `WALK` 또는 `TRANSIT`)
    - `startLat`, `startLng` (실수, 필수 — 출발지 위경도)
    - `destLat`, `destLng` (실수, 필수 — 목적지 위경도)

```json
{
  "mode": "TRANSIT",
  "startLat": 37.5547125,
  "startLng": 126.9707878,
  "destLat": 37.5662952,
  "destLng": 126.9779451
}
```

- **성공 응답** — `200 OK`
  - `routes`: 실제 탐색된 추천 경로만 반환 (최소 1개~최대 3개, 대안이 없으면 억지로 채우지 않음)
  - `criterion`: `NO_STAIRS`(계단 피하는 길), `REST_STOP`(쉬어가는 길), `MAIN_ROAD`(큰길 우선인 길)
  - `legs`: 이동 구간 배열 (`WALK`, `BUS`, `SUBWAY`). 각 `WALK` 구간에 경로 주변 `shelters`를 함께 반환하여 프론트(`useGeolocation.ts`, `NavigationPage.tsx`)가 50m 접근 알림을 로컬에서 계산

```json
{
  "mode": "TRANSIT",
  "routes": [
    {
      "criterion": "NO_STAIRS",
      "title": "계단 피하는 길",
      "summaryText": "계단을 피해서 가요",
      "totalTime": 1920,
      "totalDistance": 2100,
      "walkTime": 480,
      "transferCount": 1,
      "shelterCount": 1,
      "legs": [
        {
          "legType": "WALK",
          "distance": 100,
          "time": 120,
          "routeName": null,
          "direction": null,
          "startStopName": null,
          "platform": null,
          "endStopName": "시청역 정류장",
          "stationCount": null,
          "path": [
            { "lat": 37.5547125, "lng": 126.9707878 },
            { "lat": 37.5553, "lng": 126.9712 }
          ],
          "guides": [
            { "turnType": 11, "distance": 100, "description": "정류장까지 100m 걸어가세요" }
          ],
          "shelters": [
            {
              "id": 101,
              "shelterType": "BENCH",
              "name": "야외 벤치",
              "latitude": 37.55501,
              "longitude": 126.97102
            }
          ]
        },
        {
          "legType": "BUS",
          "distance": 1800,
          "time": 1560,
          "routeName": "7016번",
          "direction": "시청 방면",
          "startStopName": "시청역 정류장",
          "platform": "2번 승강장",
          "endStopName": "시청 앞",
          "stationCount": 3,
          "path": [
            { "lat": 37.5553, "lng": 126.9712 },
            { "lat": 37.5651, "lng": 126.9771 }
          ],
          "guides": [],
          "shelters": []
        }
      ]
    }
  ]
}
```

- **실패 응답**
  - `400 Bad Request` · `INVALID_REQUEST` · `mode` 값 오류 또는 위경도 누락
  - `404 Not Found` · `ROUTE_NOT_FOUND` · 출발지~목적지 간 이동 가능한 경로 없음
  - `502 Bad Gateway` · `EXTERNAL_API_ERROR` · TMAP API 응답 오류

```json
{
  "code": "ROUTE_NOT_FOUND",
  "message": "경로를 찾지 못했어요. 목적지를 바꿔서 다시 검색해 주세요."
}
```

- **담당자 / 상태** — 노강민 / 초안
