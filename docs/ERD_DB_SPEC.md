# ERD 및 DB 설계 (쉼표길 — FE 연동 기준)

> **DB 환경:** MySQL 8.0 (`utf8mb4` / `utf8mb4_unicode_ci`) · Spring Data JPA  
> **설계 방향:** 비로그인 Stateless 서버 구조(최근 목적지는 프론트 `useRecentStore.ts`가 `localStorage`에서 관리), 서울시 쉼터·벤치 공공데이터 MySQL 정적 적재, OCR·경로 탐색 최소 로그 기록  
> **ERDCloud:** https://www.erdcloud.com/d/Lyp24zNyQdWrAEwKY

---

## 1. 테이블 및 관계

독립 테이블 3개 구조(외래키 관계 없음):

```text
shelters          (서울시 공공데이터 쉼터·벤치 - 핵심 조회 테이블)
ocr_histories     (CLOVA OCR 인식 로그 - 독립 테이블)
route_histories   (TMAP 경로 탐색 로그 - 독립 테이블)
```

| 테이블명 | 역할 | 주요 컬럼 | FE 연관 지점 |
| --- | --- | --- | --- |
| `shelters` | 도보 경로 주변 쉼터·야외 벤치 좌표 조회 | `id`, `shelter_type`, `name`, `district`, `address`, `latitude`, `longitude`, `operating_hours` | `POST /api/v1/routes/search` 응답 `legs[].shelters` (`RouteShelterDto` → `ShelterSpot`), `NavigationPage.tsx` 50m 로컬 알림 |
| `ocr_histories` | 손글씨 OCR 원문 추출 성공/실패 기록 | `id`, `raw_text`, `status`, `created_at` | `POST /api/v1/ocr/search` 호출 시 BE에서 자동 기록 |
| `route_histories` | 대중교통·도보 경로 탐색 요청 기록 | `id`, `transport_mode`, `start_lat`, `start_lng`, `dest_lat`, `dest_lng`, `route_count`, `status`, `created_at` | `POST /api/v1/routes/search` 호출 시 BE에서 자동 기록 (`route_count` 기본값 `0`) |

- **사용자·최근 목적지 테이블 미생성:** 로그인 기능이 없으며, 프론트엔드([useRecentStore.ts](../src/store/useRecentStore.ts))가 브라우저 `localStorage`(`shimpyo-recent-places`)에 최근 목적지를 직접 저장합니다.

---

## 2. 제약 조건과 인덱스 및 FE 반영 사항

### 제약 조건 (Constraints)

| 테이블명 | 종류 | 대상 컬럼 | 정책 | FE 반영 |
| --- | --- | --- | --- | --- |
| 전체 공통 | `PRIMARY KEY` | `id` | `BIGINT AUTO_INCREMENT` | `RouteShelterDto.id: number` → `ShelterSpot.id: string` 변환 |
| `shelters`, `route_histories` | `DECIMAL(10, 7)` | 위도·경도 컬럼 | 소수점 7자리 좌표 정밀도 고정 | `roundCoordinate()`([location.ts](../src/utils/location.ts))로 GPS 수집 및 API 요청 좌표를 소수점 7자리로 정규화 |
| `route_histories` | `DEFAULT` | `route_count` | 기본값 `0` (경로 없음/오류 시 0 기록) | `routes: []` 및 `404 ROUTE_NOT_FOUND` 모두 `경로 검색 결과 없음` 화면으로 처리 |

### 인덱스 (Indexes)

| 테이블명 | 인덱스명 | 대상 컬럼 | 목적 |
| --- | --- | --- | --- |
| `shelters` | `idx_shelters_location` | `(latitude, longitude)` | 도보 경로 구간 반경 내 쉼터·벤치 `ST_Distance_Sphere` 좌표 조회 최적화 |

---

## 3. 마이그레이션 기록

| 버전 | 날짜 | 변경 내용 | 적용 방식 | 작성자 | 상태 |
| --- | --- | --- | --- | --- | --- |
| `v1.0` | 2026-12-01 | 초안 5개 테이블 설계 (`devices`, `saved_places` 포함) | ERDCloud DDL | 노강민 | 폐기 |
| `v1.1` | 2026-12-01 | 와이어프레임 반영 (`recent_destinations`, `shelters` 추가) | ERDCloud DDL | 노강민 | 폐기 |
| `v1.2` | 2026-12-01 | FE 로컬 스토리지 정책 반영 — `devices`, `recent_destinations` 제거 후 3개 테이블로 단순화 | ERDCloud DDL / JPA | 노강민 | 초안 |
| `v1.3` | 미정 | 서울시 공공데이터(무더위쉼터·야외 벤치) 초기 데이터 적재 | `INSERT` SQL | 노강민 | 예정 |
