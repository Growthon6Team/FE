import type { ApiLegType, RouteLegDto } from '../types/route';

export interface TransitColorStyle {
  color: string;
  textColor: string;
  label: string;
}

export const WALK_ROUTE_COLOR = '#1b7a3e';
export const WALK_TEXT_COLOR = '#FFFFFF';
export const DEFAULT_TRANSIT_COLOR = '#808080';
export const DEFAULT_TRANSIT_TEXT_COLOR = '#FFFFFF';

/**
 * 서버에서 내려온 HEX 색상 문자열을 검증해 #RRGGBB 형식으로 정규화합니다.
 * 누락되었거나 형식이 잘못된 경우 null을 반환합니다.
 */
export function normalizeHexColor(raw?: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const cleaned = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

export interface LegColorInput {
  legType: ApiLegType;
  routeName?: string | null;
  routeType?: string | number | null;
  color?: string | null;
  textColor?: string | null;
}

/**
 * 경로 구간(도보 / 버스 / 지하철)의 색상을 결정합니다.
 * - 도보(WALK): 기존 도보 스타일(#1b7a3e)을 유지합니다.
 * - 버스/지하철(BUS/SUBWAY): 별도 프론트 매핑 없이 서버가 내려준 color / textColor를 그대로 사용하며,
 *   누락·오류 시 기본값(배경 #808080, 글자 #FFFFFF)을 적용합니다.
 */
export function resolveLegColor(leg: LegColorInput): TransitColorStyle {
  if (leg.legType === 'WALK') {
    return {
      color: WALK_ROUTE_COLOR,
      textColor: WALK_TEXT_COLOR,
      label: '도보',
    };
  }

  const color = normalizeHexColor(leg.color) ?? DEFAULT_TRANSIT_COLOR;
  const textColor = normalizeHexColor(leg.textColor) ?? DEFAULT_TRANSIT_TEXT_COLOR;
  const routeTypeLabel =
    typeof leg.routeType === 'string' &&
    leg.routeType.trim().length > 0 &&
    !/^\d+$/.test(leg.routeType.trim())
      ? leg.routeType.trim()
      : leg.legType === 'SUBWAY'
        ? '지하철'
        : '버스';

  return {
    color,
    textColor,
    label: routeTypeLabel,
  };
}

/**
 * 경로 선택 타임라인 배지에 표시할 간소화된 구간 라벨을 생성합니다.
 * 예: "도보 3분", "전철 12분", "버스 8분"
 */
export function formatLegBadgeLabel(leg: RouteLegDto): string {
  const mins = Math.max(1, Math.round((leg.time || 0) / 60));
  if (leg.legType === 'WALK') {
    return `도보 ${mins}분`;
  }
  if (leg.legType === 'SUBWAY') {
    return `전철 ${mins}분`;
  }
  return `버스 ${mins}분`;
}

const UNAMBIGUOUS_TRANSIT_PREFIX_PATTERN =
  /^(?:수도권|광역전철|광역철도|도시철도|지하철|전철|광역버스|간선버스|지선버스|일반버스|마을버스|순환버스|심야버스|좌석버스|공항버스|급행버스|시외버스|고속버스|시내버스|농어촌버스)[\s·-]*/;

const SHORT_TRANSIT_PREFIX_PATTERN =
  /^(?:광역급행|간선급행|직행좌석|광역|간선|지선|일반|마을|순환|심야|직행|좌석|급행|시외|고속|시내|농어촌|공항|버스)(?:[\s·-]+|(?=\d|[A-Za-z]))/;

/**
 * 노선명에서 "간선:", "지선:", "광역", "전철", "수도권" 등의 분류 키워드를 제거하고
 * 버스 번호 또는 지하철 호선명만 반환합니다.
 * 예: "간선:472" -> "472", "직행좌석:G8110" -> "G8110", "수도권7호선" -> "7호선"
 */
export function formatShortTransitName(raw?: string | null): string {
  if (!raw) return '';
  let text = raw.trim();
  if (!text) return '';

  const colonIdx = text.indexOf(':');
  if (colonIdx >= 0) {
    const afterColon = text.slice(colonIdx + 1).trim();
    if (afterColon) {
      text = afterColon;
    }
  }

  for (let i = 0; i < 4; i += 1) {
    const next = text
      .replace(UNAMBIGUOUS_TRANSIT_PREFIX_PATTERN, '')
      .replace(SHORT_TRANSIT_PREFIX_PATTERN, '')
      .trim();
    if (!next || next === text) break;
    text = next;
  }

  return text;
}
