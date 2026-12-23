import type { Coordinates } from '../types/place';
import type { ApiLegType, RouteLegDto, RoutePathPointDto } from '../types/route';
import { haversineMeters, roundCoordinate } from './location';

export interface RouteProjection {
  legIndex: number;
  segmentIndex: number;
  projectedPoint: RoutePathPointDto;
  distanceFromRouteMeters: number;
  passedDistanceMeters: number;
  remainingDistanceMeters: number;
  totalDistanceMeters: number;
}

export interface SplitRouteSegment {
  legIndex: number;
  legType: ApiLegType;
  leg: RouteLegDto;
  path: RoutePathPointDto[];
}

export interface SplitRouteResult {
  passedSegments: SplitRouteSegment[];
  remainingSegments: SplitRouteSegment[];
  projection: RouteProjection | null;
}

const EARTH_RADIUS_METERS = 6371000;
const DEG_TO_RAD = Math.PI / 180;
const SAME_POINT_THRESHOLD_METERS = 0.5;
const MIN_PASSED_SEGMENT_METERS = 2;

function toLocalMeters(
  point: Coordinates,
  refLat: number,
  refLng: number,
): { x: number; y: number } {
  const cosLat = Math.cos(refLat * DEG_TO_RAD);
  return {
    x: (point.lng - refLng) * DEG_TO_RAD * EARTH_RADIUS_METERS * cosLat,
    y: (point.lat - refLat) * DEG_TO_RAD * EARTH_RADIUS_METERS,
  };
}

function projectPointOntoSegment(
  point: Coordinates,
  start: Coordinates,
  end: Coordinates,
): { projected: RoutePathPointDto; distanceMeters: number; t: number } {
  const refLat = point.lat;
  const refLng = point.lng;

  const p = { x: 0, y: 0 };
  const a = toLocalMeters(start, refLat, refLng);
  const b = toLocalMeters(end, refLat, refLng);

  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abLenSq = abx * abx + aby * aby;

  if (abLenSq <= 1e-9) {
    const projected = {
      lat: roundCoordinate(start.lat),
      lng: roundCoordinate(start.lng),
    };
    return {
      projected,
      distanceMeters: haversineMeters(point, projected),
      t: 0,
    };
  }

  const apx = p.x - a.x;
  const apy = p.y - a.y;
  const rawT = (apx * abx + apy * aby) / abLenSq;
  const t = Math.max(0, Math.min(1, rawT));

  const projected: RoutePathPointDto = {
    lat: roundCoordinate(start.lat + t * (end.lat - start.lat)),
    lng: roundCoordinate(start.lng + t * (end.lng - start.lng)),
  };

  return {
    projected,
    distanceMeters: haversineMeters(point, projected),
    t,
  };
}

export function measurePathMeters(path: RoutePathPointDto[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += haversineMeters(path[i - 1], path[i]);
  }
  return total;
}

function appendUniquePoint(path: RoutePathPointDto[], pt: RoutePathPointDto): void {
  const last = path[path.length - 1];
  if (!last || haversineMeters(last, pt) > SAME_POINT_THRESHOLD_METERS) {
    path.push(pt);
  }
}

function deduplicatePath(points: RoutePathPointDto[]): RoutePathPointDto[] {
  const cleaned: RoutePathPointDto[] = [];
  for (const pt of points) {
    appendUniquePoint(cleaned, pt);
  }
  return cleaned;
}

/**
 * 경로의 모든 leg 폴리라인에 대해 현재 좌표에서 가장 가까운 투영 지점과
 * 경로로부터의 이탈 거리, 지나온 거리/남은 거리를 계산합니다.
 */
export function projectOntoRoute(
  legs: RouteLegDto[] | undefined,
  position: Coordinates | null | undefined,
  preferredPassedMeters?: number | null,
): RouteProjection | null {
  if (!legs || legs.length === 0 || !position) return null;

  let bestScore = Infinity;
  let bestMatch: {
    legIndex: number;
    segmentIndex: number;
    projectedPoint: RoutePathPointDto;
    distanceFromRouteMeters: number;
    passedDistanceMeters: number;
  } | null = null;

  let cumulativeDistance = 0;

  for (let legIndex = 0; legIndex < legs.length; legIndex += 1) {
    const path = legs[legIndex]?.path;
    if (!path || path.length < 2) continue;

    for (let segmentIndex = 0; segmentIndex < path.length - 1; segmentIndex += 1) {
      const start = path[segmentIndex];
      const end = path[segmentIndex + 1];
      const segLength = haversineMeters(start, end);

      const { projected, distanceMeters, t } = projectPointOntoSegment(position, start, end);
      const passedAtPoint = cumulativeDistance + segLength * t;

      // 경로가 교차/왕복할 때 이전 진행 위치 근처 구간을 미세하게 우선 선택
      let score = distanceMeters;
      if (typeof preferredPassedMeters === 'number' && Number.isFinite(preferredPassedMeters)) {
        const progressDelta = passedAtPoint - preferredPassedMeters;
        if (progressDelta < -25) {
          score += Math.min(18, Math.abs(progressDelta) * 0.08);
        } else if (progressDelta > 150) {
          score += Math.min(12, (progressDelta - 150) * 0.03);
        }
      }

      if (score < bestScore) {
        bestScore = score;
        bestMatch = {
          legIndex,
          segmentIndex,
          projectedPoint: projected,
          distanceFromRouteMeters: distanceMeters,
          passedDistanceMeters: passedAtPoint,
        };
      }

      cumulativeDistance += segLength;
    }
  }

  const totalDistanceMeters = cumulativeDistance;
  if (!bestMatch) return null;

  return {
    ...bestMatch,
    remainingDistanceMeters: Math.max(0, totalDistanceMeters - bestMatch.passedDistanceMeters),
    totalDistanceMeters,
  };
}

/**
 * 현재 GPS 위치 및 수동/자동 진행 단계(activeLegIndex)를 기준으로 경로를
 * '지나온 구간(passed)'과 '남은 구간(remaining)'으로 분할합니다.
 * - activeLegIndex 이전의 leg는 GPS 위치와 무관하게 완료(passed) 처리합니다.
 * - activeLegIndex 구간은 GPS가 경로 위에서 앞으로 진행한 경우 해당 지점까지 passed로 나눕니다.
 */
export function splitLegsByPosition(
  legs: RouteLegDto[] | undefined,
  position: Coordinates | null | undefined,
  preferredPassedMeters?: number | null,
  activeLegIndex = 0,
): SplitRouteResult {
  if (!legs || legs.length === 0) {
    return { passedSegments: [], remainingSegments: [], projection: null };
  }

  const safeActiveLegIndex = Math.max(0, Math.min(activeLegIndex, legs.length));
  const projection = projectOntoRoute(legs, position, preferredPassedMeters);

  const passedSegments: SplitRouteSegment[] = [];
  const remainingSegments: SplitRouteSegment[] = [];

  legs.forEach((leg, legIndex) => {
    if (!leg.path || leg.path.length < 2) return;

    // 1) 이미 버튼('도착했어요'/'탔어요'/'내렸어요') 또는 단계 전환으로 완료된 이전 leg
    if (legIndex < safeActiveLegIndex) {
      const cleaned = deduplicatePath(leg.path);
      if (cleaned.length >= 2) {
        passedSegments.push({ legIndex, legType: leg.legType, leg, path: cleaned });
      }
      return;
    }

    // 2) GPS 투영이 없거나 GPS가 현재 활성 leg보다 뒤쪽에 있는 경우 -> activeLegIndex 이후는 전부 remaining
    if (!projection || projection.legIndex < safeActiveLegIndex) {
      const cleaned = deduplicatePath(leg.path);
      if (cleaned.length >= 2) {
        remainingSegments.push({ legIndex, legType: leg.legType, leg, path: cleaned });
      }
      return;
    }

    if (legIndex < projection.legIndex) {
      const cleaned = deduplicatePath(leg.path);
      if (cleaned.length >= 2) {
        passedSegments.push({ legIndex, legType: leg.legType, leg, path: cleaned });
      }
      return;
    }

    if (legIndex > projection.legIndex) {
      const cleaned = deduplicatePath(leg.path);
      if (cleaned.length >= 2) {
        remainingSegments.push({ legIndex, legType: leg.legType, leg, path: cleaned });
      }
      return;
    }

    // 3) 현재 진행 중인 leg를 GPS 투영 지점 기준으로 앞(지나온 경로)/뒤(남은 경로)로 분리
    const rawPassed = [...leg.path.slice(0, projection.segmentIndex + 1), projection.projectedPoint];
    const cleanedPassed = deduplicatePath(rawPassed);
    if (cleanedPassed.length >= 2 && measurePathMeters(cleanedPassed) >= MIN_PASSED_SEGMENT_METERS) {
      passedSegments.push({ legIndex, legType: leg.legType, leg, path: cleanedPassed });
    }

    const rawRemaining = [projection.projectedPoint, ...leg.path.slice(projection.segmentIndex + 1)];
    const cleanedRemaining = deduplicatePath(rawRemaining);
    if (cleanedRemaining.length >= 2) {
      remainingSegments.push({ legIndex, legType: leg.legType, leg, path: cleanedRemaining });
    }
  });

  return { passedSegments, remainingSegments, projection };
}

/**
 * TMAP Web V2 Polyline은 strokeStyle: 'dash'를 공식 지원하지 않으므로,
 * 경로 폴리라인을 일정 거리 간격의 짧은 선분(점선 대시) 배열로 분할해 반환합니다.
 */
export function buildDashedSegments(
  path: RoutePathPointDto[],
  baseDashMeters = 10,
  baseGapMeters = 8,
  maxDashes = 65,
): RoutePathPointDto[][] {
  const cleaned = deduplicatePath(path);
  if (cleaned.length < 2) return [];

  const totalMeters = measurePathMeters(cleaned);
  if (totalMeters <= 0) return [];

  const baseCycle = baseDashMeters + baseGapMeters;
  const minCycleForBudget = totalMeters / Math.max(1, maxDashes);
  const scale = minCycleForBudget > baseCycle ? minCycleForBudget / baseCycle : 1;
  const dashLen = baseDashMeters * scale;
  const gapLen = baseGapMeters * scale;
  const cycleLen = dashLen + gapLen;

  const dashes: RoutePathPointDto[][] = [];

  for (let startDist = 0; startDist < totalMeters; startDist += cycleLen) {
    const endDist = Math.min(totalMeters, startDist + dashLen);
    if (endDist - startDist < 0.8) continue;

    const dashPoints: RoutePathPointDto[] = [];
    const startPt = samplePointAlongPath(cleaned, startDist);
    if (startPt) appendUniquePoint(dashPoints, startPt);

    // 대시 구간 내부의 원본 꼭짓점도 보존해 코너가 자연스럽게 꺾이도록 유지
    let traversed = 0;
    for (let i = 1; i < cleaned.length; i += 1) {
      traversed += haversineMeters(cleaned[i - 1], cleaned[i]);
      if (traversed > startDist && traversed < endDist) {
        appendUniquePoint(dashPoints, cleaned[i]);
      }
    }

    const endPt = samplePointAlongPath(cleaned, endDist);
    if (endPt) appendUniquePoint(dashPoints, endPt);

    if (dashPoints.length >= 2) {
      dashes.push(dashPoints);
    }
  }

  return dashes;
}

/**
 * 경로 폴리라인 위에서 시작점으로부터 targetMeters 지점의 좌표를 보간하여 반환합니다.
 * 백엔드 가이드 항목에 lat/lng가 누락된 경우 단계별 경유지 좌표를 추정하는 데 사용합니다.
 */
export function samplePointAlongPath(
  path: RoutePathPointDto[],
  targetMeters: number,
): RoutePathPointDto | null {
  if (!path || path.length === 0) return null;
  if (path.length === 1 || targetMeters <= 0) return path[0];

  let traversed = 0;
  for (let i = 1; i < path.length; i += 1) {
    const start = path[i - 1];
    const end = path[i];
    const segLen = haversineMeters(start, end);
    if (traversed + segLen >= targetMeters && segLen > 0) {
      const ratio = Math.max(0, Math.min(1, (targetMeters - traversed) / segLen));
      return {
        lat: roundCoordinate(start.lat + ratio * (end.lat - start.lat)),
        lng: roundCoordinate(start.lng + ratio * (end.lng - start.lng)),
      };
    }
    traversed += segLen;
  }

  return path[path.length - 1];
}

export interface DirectionalChevronPoint {
  lat: number;
  lng: number;
  angleDeg: number;
}

export interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

/**
 * 지도 화면 경계(bounds)를 상하좌우 paddingFactor 배만큼 확장합니다.
 * 예: paddingFactor = 1.2 -> 가로·세로 각각 현재 화면의 3.4배 버퍼 영역 생성
 */
export function expandGeoBounds(bounds: GeoBounds, paddingFactor = 1.2): GeoBounds {
  const latSpan = Math.max(0.0005, bounds.maxLat - bounds.minLat);
  const lngSpan = Math.max(0.0005, bounds.maxLng - bounds.minLng);
  return {
    minLat: bounds.minLat - latSpan * paddingFactor,
    maxLat: bounds.maxLat + latSpan * paddingFactor,
    minLng: bounds.minLng - lngSpan * paddingFactor,
    maxLng: bounds.maxLng + lngSpan * paddingFactor,
  };
}

/**
 * Liang-Barsky 알고리즘으로 선분 (a -> b)을 사각 경계(bounds) 내부로 정확히 절단합니다.
 */
function clipSegmentToBounds(
  a: RoutePathPointDto,
  b: RoutePathPointDto,
  bounds: GeoBounds,
): [RoutePathPointDto, RoutePathPointDto] | null {
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;

  let t0 = 0;
  let t1 = 1;

  const p = [-dx, dx, -dy, dy];
  const q = [
    a.lng - bounds.minLng,
    bounds.maxLng - a.lng,
    a.lat - bounds.minLat,
    bounds.maxLat - a.lat,
  ];

  for (let i = 0; i < 4; i += 1) {
    if (Math.abs(p[i]) < 1e-12) {
      if (q[i] < 0) return null;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return null;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }

  const start: RoutePathPointDto =
    t0 <= 0
      ? a
      : {
          lat: roundCoordinate(a.lat + t0 * dy),
          lng: roundCoordinate(a.lng + t0 * dx),
        };
  const end: RoutePathPointDto =
    t1 >= 1
      ? b
      : {
          lat: roundCoordinate(a.lat + t1 * dy),
          lng: roundCoordinate(a.lng + t1 * dx),
        };

  return [start, end];
}

/**
 * 긴 폴리라인을 지정한 경계(확장 뷰포트) 내부에 걸치는 연속 구간들로 절단합니다.
 * 고배율 줌인·드래그 시 화면 밖 수 km 좌표로 인해 TMAP Polyline이 클리핑되어 사라지는 현상을 방지합니다.
 */
export function clipPathToBounds(
  path: RoutePathPointDto[],
  bounds: GeoBounds,
): RoutePathPointDto[][] {
  const cleaned = deduplicatePath(path);
  if (cleaned.length < 2) return [];

  const result: RoutePathPointDto[][] = [];
  let currentPiece: RoutePathPointDto[] = [];

  for (let i = 1; i < cleaned.length; i += 1) {
    const clipped = clipSegmentToBounds(cleaned[i - 1], cleaned[i], bounds);
    if (!clipped) {
      if (currentPiece.length >= 2) {
        result.push(currentPiece);
      }
      currentPiece = [];
      continue;
    }

    const [segStart, segEnd] = clipped;
    if (currentPiece.length === 0) {
      currentPiece.push(segStart, segEnd);
    } else {
      const prevEnd = currentPiece[currentPiece.length - 1];
      if (haversineMeters(prevEnd, segStart) <= 1.5) {
        appendUniquePoint(currentPiece, segEnd);
      } else {
        if (currentPiece.length >= 2) {
          result.push(currentPiece);
        }
        currentPiece = [segStart, segEnd];
      }
    }
  }

  if (currentPiece.length >= 2) {
    result.push(currentPiece);
  }

  return result;
}

/**
 * 꼭짓점 간격이 긴 구간(예: 전철 역간 직선 구간)에 중간 좌표를 보강해
 * 고배율 줌인 시 지도 렌더링 엔진의 폴리라인 컬링을 방지합니다.
 */
export function densifyPath(
  path: RoutePathPointDto[],
  maxSegmentMeters = 120,
): RoutePathPointDto[] {
  const cleaned = deduplicatePath(path);
  if (cleaned.length < 2 || maxSegmentMeters <= 0) return cleaned;

  const dense: RoutePathPointDto[] = [cleaned[0]];
  for (let i = 1; i < cleaned.length; i += 1) {
    const start = cleaned[i - 1];
    const end = cleaned[i];
    const dist = haversineMeters(start, end);
    if (dist > maxSegmentMeters) {
      const steps = Math.min(40, Math.ceil(dist / maxSegmentMeters));
      for (let s = 1; s < steps; s += 1) {
        const ratio = s / steps;
        dense.push({
          lat: roundCoordinate(start.lat + ratio * (end.lat - start.lat)),
          lng: roundCoordinate(start.lng + ratio * (end.lng - start.lng)),
        });
      }
    }
    appendUniquePoint(dense, end);
  }

  return dense;
}

/**
 * Web Mercator 기준 현재 위도와 TMAP 줌 레벨에서의 1픽셀당 미터(m/px)를 계산합니다.
 */
export function getMetersPerPixel(lat: number, zoom: number): number {
  const safeLat = Math.max(-85, Math.min(85, Number.isFinite(lat) ? lat : 37.5665));
  const safeZoom = Math.max(1, Math.min(22, Number.isFinite(zoom) ? zoom : 16));
  return (156543.03392 * Math.cos(safeLat * DEG_TO_RAD)) / Math.pow(2, safeZoom);
}

/**
 * 경로 폴리라인을 따라 일정 거리 간격으로 진행 방향 화살표(>) 위치와 화면 회전 각도(deg)를 샘플링합니다.
 * - angleDeg: 0 = 동쪽(오른쪽), -90 = 북쪽(위), 90 = 남쪽(아래), 180 = 서쪽(왼쪽)
 */
export function sampleDirectionalChevrons(
  path: RoutePathPointDto[],
  spacingMeters: number,
  maxChevrons = 36,
): DirectionalChevronPoint[] {
  const cleaned = deduplicatePath(path);
  if (cleaned.length < 2) return [];

  const totalMeters = measurePathMeters(cleaned);
  if (totalMeters < spacingMeters * 1.1) return [];

  const effectiveSpacing = Math.max(spacingMeters, totalMeters / Math.max(1, maxChevrons + 1));
  const margin = effectiveSpacing * 0.5;
  const chevrons: DirectionalChevronPoint[] = [];

  for (let dist = margin; dist <= totalMeters - margin; dist += effectiveSpacing) {
    const prevPt = samplePointAlongPath(cleaned, Math.max(0, dist - 2));
    const centerPt = samplePointAlongPath(cleaned, dist);
    const nextPt = samplePointAlongPath(cleaned, Math.min(totalMeters, dist + 2));
    if (!prevPt || !centerPt || !nextPt) continue;

    const delta = toLocalMeters(nextPt, prevPt.lat, prevPt.lng);
    if (Math.hypot(delta.x, delta.y) < 0.01) continue;

    // 화면 Y축은 아래쪽이 양수이므로 위도 변화(delta.y, 북쪽 양수)를 음수로 반전
    const angleDeg = (Math.atan2(-delta.y, delta.x) * 180) / Math.PI;
    chevrons.push({
      lat: centerPt.lat,
      lng: centerPt.lng,
      angleDeg,
    });
  }

  return chevrons;
}

export interface IntermediateStopPoint {
  index: number;
  id: string | null;
  name: string;
  lat: number;
  lng: number;
}

/**
 * 대중교통(BUS/SUBWAY) 구간의 실제 leg.stops 배열에서 승차·하차 지점을 제외한
 * 경유 역·버스 정류장의 실제 좌표를 반환합니다.
 * WALK 구간이거나 stops가 비어 있으면 빈 배열을 반환합니다.
 */
export function getIntermediateStops(
  leg: RouteLegDto,
  boardingPt?: Coordinates | null,
  alightingPt?: Coordinates | null,
): IntermediateStopPoint[] {
  if (leg.legType !== 'BUS' && leg.legType !== 'SUBWAY') return [];
  if (!Array.isArray(leg.stops) || leg.stops.length === 0) return [];

  const minEndpointOverlapMeters = 15;
  const totalStops = leg.stops.length;

  return leg.stops.filter((stop, idx) => {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return false;

    if (idx === 0 && boardingPt && haversineMeters(stop, boardingPt) < minEndpointOverlapMeters) {
      return false;
    }
    if (
      idx === totalStops - 1 &&
      alightingPt &&
      haversineMeters(stop, alightingPt) < minEndpointOverlapMeters
    ) {
      return false;
    }
    if (boardingPt && haversineMeters(stop, boardingPt) < minEndpointOverlapMeters) {
      return false;
    }
    if (alightingPt && haversineMeters(stop, alightingPt) < minEndpointOverlapMeters) {
      return false;
    }
    return true;
  });
}

export function resolveStepLegIndex(step: { id: string; legIndex?: number } | null | undefined): number {
  if (!step) return 0;
  if (typeof step.legIndex === 'number' && Number.isFinite(step.legIndex) && step.legIndex >= 0) {
    return step.legIndex;
  }
  const match = step.id.match(/leg(\d+)/);
  return match ? Number(match[1]) : 0;
}

/**
 * legs 좌표 배열이 실질적으로 바뀌었는지 판별하기 위한 간결한 시그니처를 생성합니다.
 */
export function buildRouteSignature(
  legs: RouteLegDto[] | undefined,
  destinationCoords?: Coordinates | null,
): string {
  const destPart = destinationCoords
    ? `${destinationCoords.lat.toFixed(5)},${destinationCoords.lng.toFixed(5)}`
    : 'none';

  if (!legs || legs.length === 0) {
    return `empty:${destPart}`;
  }

  const legsPart = legs
    .map((leg) => {
      const len = leg.path?.length ?? 0;
      const first = leg.path?.[0];
      const mid = leg.path?.[Math.floor(len / 2)];
      const last = leg.path?.[len - 1];
      const f = first ? `${first.lat.toFixed(5)},${first.lng.toFixed(5)}` : '-';
      const m = mid ? `${mid.lat.toFixed(5)},${mid.lng.toFixed(5)}` : '-';
      const l = last ? `${last.lat.toFixed(5)},${last.lng.toFixed(5)}` : '-';
      return `${leg.legType}:${len}:${f}:${m}:${l}`;
    })
    .join('|');

  return `${destPart}::${legsPart}`;
}
