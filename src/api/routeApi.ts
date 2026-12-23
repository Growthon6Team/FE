import { apiClient, createApiError } from './client';
import type { Place } from '../types/place';
import type {
  ApiLegType,
  ApiRouteCriterion,
  ApiTransportMode,
  RouteItemDto,
  RouteLegDto,
  RouteOption,
  RoutePathPointDto,
  RoutePreferenceTag,
  RouteSearchRequestDto,
  RouteSearchResponseDto,
  RouteShelterDto,
  RouteStep,
  RouteStopPointDto,
  ShelterSpot,
  TransportMode,
} from '../types/route';
import { getAppEnv } from '../utils/env';
import { haversineMeters, roundCoordinate } from '../utils/location';
import { samplePointAlongPath } from '../utils/routeGeometry';
import { formatShortTransitName, normalizeHexColor, resolveLegColor } from '../utils/transitColors';

export interface FetchRoutesParams {
  origin: Place;
  destination: Place;
  mode: TransportMode;
  signal?: AbortSignal;
  bypassCache?: boolean;
}

const ROUTE_CACHE_TTL_MS = 90_000;
const MAX_ROUTE_CACHE_ENTRIES = 12;

interface RouteCacheEntry {
  routes: RouteOption[];
  expiresAt: number;
}

const routeCache = new Map<string, RouteCacheEntry>();

function buildRouteCacheKey(
  apiMode: string,
  mode: TransportMode,
  origin: Place,
  destination: Place,
): string {
  return `${apiMode}:${mode}:${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}:${destination.id}`;
}

function getCachedRoutes(key: string): RouteOption[] | null {
  const entry = routeCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    routeCache.delete(key);
    return null;
  }
  return entry.routes;
}

function setCachedRoutes(key: string, routes: RouteOption[]): void {
  if (routeCache.size >= MAX_ROUTE_CACHE_ENTRIES) {
    const oldestKey = routeCache.keys().next().value;
    if (oldestKey) {
      routeCache.delete(oldestKey);
    }
  }
  routeCache.set(key, {
    routes,
    expiresAt: Date.now() + ROUTE_CACHE_TTL_MS,
  });
}

function isValidCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function toApiMode(mode: TransportMode): ApiTransportMode {
  return mode === 'transit' ? 'TRANSIT' : 'WALK';
}

function fromApiMode(mode: ApiTransportMode | undefined, fallback: TransportMode): TransportMode {
  if (mode === 'TRANSIT') return 'transit';
  if (mode === 'WALK') return 'walk';
  return fallback;
}

function mapCriterionToTag(criterion: ApiRouteCriterion): RoutePreferenceTag {
  switch (criterion) {
    case 'NO_STAIRS':
      return 'no-stairs';
    case 'REST_STOP':
      return 'rest-spots';
    case 'MAIN_ROAD':
      return 'main-road';
  }
}

function secondsToMinutes(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.max(1, Math.round(seconds / 60));
}

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0m';
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)}km`;
  }
  return `${Math.round(meters)}m`;
}

function formatShortDisplayLine(rawName: string | null | undefined, isSubway: boolean): string {
  const short = formatShortTransitName(rawName);
  if (!short) {
    return isSubway ? '지하철' : '버스';
  }
  if (!isSubway && /^\d+[A-Za-z-]*$/.test(short)) {
    return `${short}번`;
  }
  return short;
}

function formatTransitLineTitle(leg: RouteLegDto): string {
  const isSubway = leg.legType === 'SUBWAY';
  const short = formatShortTransitName(leg.routeName);
  if (!short) {
    return isSubway ? '지하철' : '버스';
  }
  if (leg.legType === 'BUS' && !short.includes('버스')) {
    return /^\d+[A-Za-z-]*$/.test(short) ? `${short}번 버스` : `${short} 버스`;
  }
  return short;
}

function normalizeOtherBusNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
  }
  return cleaned;
}

export function normalizeStopPoints(raw: unknown): RouteStopPointDto[] {
  if (!Array.isArray(raw)) return [];
  const stops: RouteStopPointDto[] = [];
  raw.forEach((item, fallbackIndex) => {
    if (!item || typeof item !== 'object') return;
    const rec = item as Record<string, unknown>;
    const rawLat = rec.lat ?? rec.latitude;
    const rawLng = rec.lng ?? rec.lon ?? rec.longitude;
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (!isValidCoordinates(lat, lng)) return;

    const rawIndex =
      typeof rec.index === 'number' && Number.isFinite(rec.index) ? rec.index : fallbackIndex;
    const rawId = rec.id ?? rec.stationID;
    const id =
      typeof rawId === 'string' && rawId.trim().length > 0
        ? rawId.trim()
        : typeof rawId === 'number' && Number.isFinite(rawId)
          ? String(rawId)
          : null;
    const rawName = rec.name ?? rec.stationName ?? rec.stopName;
    const name = typeof rawName === 'string' ? rawName.trim() : '';

    stops.push({
      index: rawIndex,
      id,
      name,
      lat,
      lng,
    });
  });

  stops.sort((a, b) => a.index - b.index);
  return stops;
}

export function normalizeRouteLegDto(raw: Partial<RouteLegDto>): RouteLegDto {
  const legType: ApiLegType =
    raw.legType === 'BUS' || raw.legType === 'SUBWAY' ? raw.legType : 'WALK';
  const routeName =
    typeof raw.routeName === 'string' && raw.routeName.trim().length > 0
      ? raw.routeName.trim()
      : null;
  const routeType =
    typeof raw.routeType === 'number' && Number.isFinite(raw.routeType)
      ? raw.routeType
      : typeof raw.routeType === 'string' && raw.routeType.trim().length > 0
        ? raw.routeType.trim()
        : null;

  return {
    legType,
    distance: typeof raw.distance === 'number' && Number.isFinite(raw.distance) ? raw.distance : 0,
    time: typeof raw.time === 'number' && Number.isFinite(raw.time) ? raw.time : 0,
    routeName,
    routeType,
    color: legType === 'WALK' ? null : normalizeHexColor(raw.color),
    textColor: legType === 'WALK' ? null : normalizeHexColor(raw.textColor),
    otherBusNames: normalizeOtherBusNames(raw.otherBusNames),
    direction:
      typeof raw.direction === 'string' && raw.direction.trim().length > 0
        ? raw.direction.trim()
        : null,
    startStopName:
      typeof raw.startStopName === 'string' && raw.startStopName.trim().length > 0
        ? raw.startStopName.trim()
        : null,
    platform:
      typeof raw.platform === 'string' && raw.platform.trim().length > 0
        ? raw.platform.trim()
        : null,
    endStopName:
      typeof raw.endStopName === 'string' && raw.endStopName.trim().length > 0
        ? raw.endStopName.trim()
        : null,
    stationCount:
      typeof raw.stationCount === 'number' && Number.isFinite(raw.stationCount)
        ? raw.stationCount
        : null,
    stops: legType === 'WALK' ? [] : normalizeStopPoints(raw.stops),
    path: Array.isArray(raw.path) ? raw.path : [],
    guides: Array.isArray(raw.guides) ? raw.guides : [],
    shelters: Array.isArray(raw.shelters) ? raw.shelters : [],
  };
}

function mapShelterDto(
  dto: RouteShelterDto,
  referencePoint?: { lat: number; lng: number },
): ShelterSpot {
  const rawLat = typeof dto.lat === 'number' ? dto.lat : (dto.latitude ?? 0);
  const rawLng = typeof dto.lng === 'number' ? dto.lng : (dto.longitude ?? 0);
  const lat = roundCoordinate(rawLat);
  const lng = roundCoordinate(rawLng);
  const computedDistance = referencePoint
    ? Math.max(1, Math.round(haversineMeters(referencePoint, { lat, lng })))
    : 50;

  return {
    id: String(dto.id),
    shelterType: dto.shelterType,
    name: dto.name,
    district: dto.district ?? undefined,
    address: dto.address ?? undefined,
    operatingHours: dto.openHours ?? dto.operatingHours ?? undefined,
    distanceMeters: computedDistance,
    lat,
    lng,
  };
}

function mapLegsToSteps(
  legs: RouteLegDto[],
  routeTitle: string,
  destination: Place,
  routeIndex: number,
): RouteStep[] {
  const steps: RouteStep[] = [];
  let hasBoardedTransit = false;

  legs.forEach((leg, legIndex) => {
    const isLastLeg = legIndex === legs.length - 1;
    const nextLeg = legs[legIndex + 1];
    const legMinutes = secondsToMinutes(leg.time);
    const refPoint = leg.path[0] ?? { lat: destination.lat, lng: destination.lng };
    const endPoint = leg.path[leg.path.length - 1] ?? {
      lat: destination.lat,
      lng: destination.lng,
    };
    const firstShelter = leg.shelters[0] ? mapShelterDto(leg.shelters[0], refPoint) : undefined;
    const stepPrefix = `r${routeIndex}-leg${legIndex}`;

    if (leg.legType === 'WALK') {
      const nextIsTransit =
        nextLeg && (nextLeg.legType === 'BUS' || nextLeg.legType === 'SUBWAY');

      if (nextIsTransit) {
        const isSubway = nextLeg.legType === 'SUBWAY';
        const nextLineColor = resolveLegColor(nextLeg);
        const nextOtherBusNames =
          nextLeg.legType === 'BUS' ? (nextLeg.otherBusNames ?? []) : [];
        const nextLineLabel = formatShortDisplayLine(nextLeg.routeName, isSubway);
        const nextLineAndDir = [nextLineLabel, nextLeg.direction?.trim()]
          .filter(Boolean)
          .join(' · ');
        const stopLabel = isSubway ? '역' : '정류장';

        if (hasBoardedTransit) {
          steps.push({
            id: `${stepPrefix}-transfer`,
            kind: 'transfer',
            legIndex,
            legType: nextLeg.legType,
            headline: isSubway ? '지하철을 갈아타요' : '버스를 갈아타요',
            instruction:
              leg.guides[0]?.description || `앞으로 ${formatDistance(leg.distance)} 걸어요`,
            subText: `다음 · ${nextLineLabel} 탑승`,
            cardLabel: isSubway ? '다음에 탈 노선' : '다음에 탈 버스',
            cardTitle: nextLineAndDir || nextLineLabel,
            cardSubText: `${stopLabel}까지 걸어서 약 ${legMinutes}분`,
            actionLabel: isSubway ? '역에 도착했어요' : '정류장에 도착했어요',
            distanceMeters: leg.distance,
            durationMinutes: legMinutes,
            busNumber: nextLeg.routeName ?? undefined,
            lineColor: nextLineColor.color,
            lineTextColor: nextLineColor.textColor,
            lineTypeLabel: nextLineColor.label,
            otherBusNames: nextOtherBusNames,
            stopName: leg.endStopName ?? nextLeg.startStopName ?? undefined,
            shelterNearby: firstShelter,
            targetCoords: endPoint,
          });
        } else {
          steps.push({
            id: `${stepPrefix}-to-stop`,
            kind: 'to-stop',
            legIndex,
            legType: nextLeg.legType,
            headline: `${stopLabel}까지 ${formatDistance(leg.distance)}`,
            instruction: '',
            subText: `다음 · ${nextLineLabel} 탑승`,
            cardLabel: isSubway ? '탈 지하철' : '탈 버스',
            cardTitle: nextLineAndDir || nextLineLabel,
            cardSubText: `${stopLabel}까지 약 ${legMinutes}분`,
            actionLabel: isSubway ? '역에 도착했어요' : '정류장에 도착했어요',
            distanceMeters: leg.distance,
            durationMinutes: legMinutes,
            busNumber: nextLeg.routeName ?? undefined,
            lineColor: nextLineColor.color,
            lineTextColor: nextLineColor.textColor,
            lineTypeLabel: nextLineColor.label,
            otherBusNames: nextOtherBusNames,
            stopName: leg.endStopName ?? nextLeg.startStopName ?? undefined,
            shelterNearby: firstShelter,
            targetCoords: endPoint,
          });
        }
        return;
      }

      // 순수 도보 경로에 안내 구간이 2개 이상이면 단계별 도보 안내 생성
      if (!hasBoardedTransit && isLastLeg && leg.guides.length >= 2) {
        const cappedGuides = leg.guides.slice(0, 8);
        let cumulativeGuideMeters = 0;
        cappedGuides.forEach((guide, guideIndex) => {
          const isFinalGuide = guideIndex === cappedGuides.length - 1;
          cumulativeGuideMeters += Math.max(0, guide.distance || 0);
          const sampledPoint =
            cumulativeGuideMeters > 0
              ? samplePointAlongPath(leg.path, cumulativeGuideMeters)
              : null;
          const stepTarget: RoutePathPointDto =
            typeof guide.lat === 'number' && typeof guide.lng === 'number'
              ? { lat: guide.lat, lng: guide.lng }
              : (sampledPoint ?? endPoint);
          const remainingMinutes = Math.max(
            1,
            Math.round((legMinutes * (cappedGuides.length - guideIndex)) / cappedGuides.length),
          );

          if (isFinalGuide) {
            steps.push({
              id: `${stepPrefix}-guide-${guideIndex}`,
              kind: 'final-walk',
              legIndex,
              headline: `목적지까지 ${formatDistance(guide.distance || leg.distance)}`,
              instruction: guide.description || '앞으로 걸어가세요',
              subText: `마지막 도보 구간 · 약 ${remainingMinutes}분`,
              cardLabel: '목적지',
              cardTitle: destination.name,
              cardSubText: destination.address,
              distanceMeters: guide.distance || leg.distance,
              durationMinutes: remainingMinutes,
              targetCoords: { lat: destination.lat, lng: destination.lng },
            });
          } else {
            const shelterForStep = guideIndex === 0 ? firstShelter : undefined;
            steps.push({
              id: `${stepPrefix}-guide-${guideIndex}`,
              kind: 'walk',
              legIndex,
              headline:
                guide.distance > 0 ? `${formatDistance(guide.distance)} 앞으로` : '앞으로 이동해요',
              instruction: guide.description || '계속 걸어가세요',
              subText: `${routeTitle} 안내 중`,
              cardLabel: shelterForStep ? '쉼터 접근 안내' : '목적지',
              cardTitle: shelterForStep
                ? `${shelterForStep.name} · ${shelterForStep.distanceMeters}m`
                : destination.name,
              cardSubText: shelterForStep
                ? `목적지까지 약 ${remainingMinutes}분 남았어요`
                : destination.address,
              distanceMeters: guide.distance,
              durationMinutes: remainingMinutes,
              shelterNearby: shelterForStep,
              targetCoords: stepTarget,
            });
          }
        });
        return;
      }

      if (isLastLeg) {
        steps.push({
          id: `${stepPrefix}-final-walk`,
          kind: 'final-walk',
          legIndex,
          headline: `목적지까지 ${formatDistance(leg.distance)}`,
          instruction: leg.guides[0]?.description || '앞으로 걸어가세요',
          subText: `마지막 도보 구간 · 약 ${legMinutes}분`,
          cardLabel: '목적지',
          cardTitle: destination.name,
          cardSubText: destination.address,
          distanceMeters: leg.distance,
          durationMinutes: legMinutes,
          shelterNearby: firstShelter,
          targetCoords: { lat: destination.lat, lng: destination.lng },
        });
        return;
      }

      steps.push({
        id: `${stepPrefix}-walk`,
        kind: 'walk',
        legIndex,
        headline: `${formatDistance(leg.distance)} 앞으로`,
        instruction: leg.guides[0]?.description || '계속 걸어가세요',
        subText: `${routeTitle} 안내 중`,
        cardLabel: firstShelter ? '쉼터 접근 안내' : '도보 안내',
        cardTitle: firstShelter
          ? `${firstShelter.name} · ${firstShelter.distanceMeters}m`
          : destination.name,
        cardSubText: firstShelter ? `약 ${legMinutes}분 구간` : destination.address,
        distanceMeters: leg.distance,
        durationMinutes: legMinutes,
        shelterNearby: firstShelter,
        targetCoords: endPoint,
      });
      return;
    }

    // BUS 또는 SUBWAY 구간 -> 탑승(boarding) + 승차/하차(riding) 2단계로 변환
    hasBoardedTransit = true;
    const isSubway = leg.legType === 'SUBWAY';
    const legColorStyle = resolveLegColor(leg);
    const otherBusNames = leg.legType === 'BUS' ? (leg.otherBusNames ?? []) : [];
    const transitTitle = formatTransitLineTitle(leg);
    const startStopPlatform = [leg.startStopName, leg.platform].filter(Boolean).join(' · ');
    const nextWalkMinutes =
      nextLeg && nextLeg.legType === 'WALK' ? secondsToMinutes(nextLeg.time) : null;

    steps.push({
      id: `${stepPrefix}-boarding`,
      kind: 'boarding',
      legIndex,
      legType: leg.legType,
      headline: transitTitle,
      instruction: isSubway ? '이 열차를 타세요' : '이 버스를 타세요',
      subText: startStopPlatform || (isSubway ? '승강장에서 탑승하세요' : '정류장에서 탑승하세요'),
      cardLabel: '가는 방향',
      cardTitle: leg.direction || (leg.endStopName ? `${leg.endStopName} 방면` : '목적지 방면'),
      cardSubText: leg.endStopName ? `내릴 곳 · ${leg.endStopName}` : '안내에 따라 하차하세요',
      actionLabel: '탔어요',
      distanceMeters: leg.distance,
      durationMinutes: legMinutes,
      busNumber: leg.routeName ?? undefined,
      lineColor: legColorStyle.color,
      lineTextColor: legColorStyle.textColor,
      lineTypeLabel: legColorStyle.label,
      otherBusNames,
      stopName: leg.startStopName ?? undefined,
      targetCoords: refPoint,
    });

    steps.push({
      id: `${stepPrefix}-riding`,
      kind: 'riding',
      legIndex,
      legType: leg.legType,
      headline: transitTitle,
      instruction: leg.endStopName
        ? `${leg.endStopName}에서 내리세요`
        : '목적지 정류장에서 내리세요',
      subText:
        typeof leg.stationCount === 'number'
          ? `${leg.stationCount}정거장 남았어요`
          : `약 ${legMinutes}분 이동해요`,
      cardLabel: '하차 안내',
      cardTitle:
        nextWalkMinutes !== null
          ? `내린 뒤 ${nextWalkMinutes}분 걸어요`
          : '내린 뒤 다음 교통편으로 갈아타요',
      cardSubText: `목적지 · ${destination.name}`,
      actionLabel: '내렸어요',
      distanceMeters: leg.distance,
      durationMinutes: legMinutes,
      busNumber: leg.routeName ?? undefined,
      lineColor: legColorStyle.color,
      lineTextColor: legColorStyle.textColor,
      lineTypeLabel: legColorStyle.label,
      otherBusNames,
      stopName: leg.endStopName ?? undefined,
      remainingStops: leg.stationCount ?? undefined,
      targetCoords: endPoint,
    });
  });

  if (steps.length === 0) {
    steps.push({
      id: `r${routeIndex}-fallback-walk`,
      kind: 'final-walk',
      headline: '목적지까지 안내',
      instruction: '앞으로 걸어가세요',
      subText: routeTitle,
      cardLabel: '목적지',
      cardTitle: destination.name,
      cardSubText: destination.address,
      targetCoords: { lat: destination.lat, lng: destination.lng },
    });
  }

  return steps;
}

function resolveLegStartPoint(leg?: RouteLegDto | null): RoutePathPointDto | null {
  if (!leg) return null;
  if (Array.isArray(leg.stops) && leg.stops.length > 0) {
    const firstStop = leg.stops[0];
    if (isValidCoordinates(firstStop.lat, firstStop.lng)) {
      return { lat: roundCoordinate(firstStop.lat), lng: roundCoordinate(firstStop.lng) };
    }
  }
  if (Array.isArray(leg.path) && leg.path.length > 0) {
    const firstPt = leg.path[0];
    if (isValidCoordinates(firstPt.lat, firstPt.lng)) {
      return { lat: roundCoordinate(firstPt.lat), lng: roundCoordinate(firstPt.lng) };
    }
  }
  return null;
}

function resolveLegEndPoint(leg?: RouteLegDto | null): RoutePathPointDto | null {
  if (!leg) return null;
  if (Array.isArray(leg.stops) && leg.stops.length > 0) {
    const lastStop = leg.stops[leg.stops.length - 1];
    if (isValidCoordinates(lastStop.lat, lastStop.lng)) {
      return { lat: roundCoordinate(lastStop.lat), lng: roundCoordinate(lastStop.lng) };
    }
  }
  if (Array.isArray(leg.path) && leg.path.length > 0) {
    const lastPt = leg.path[leg.path.length - 1];
    if (isValidCoordinates(lastPt.lat, lastPt.lng)) {
      return { lat: roundCoordinate(lastPt.lat), lng: roundCoordinate(lastPt.lng) };
    }
  }
  return null;
}

/**
 * 대중교통 응답에서 첫/환승/마지막 WALK 구간의 path가 비어 내려오는 경우,
 * 출발지·인접 정류장·목적지 좌표로 최소 도보 경로선을 즉시 보완합니다.
 */
export function fillMissingWalkLegPaths(
  legs: RouteLegDto[],
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
): RouteLegDto[] {
  if (!Array.isArray(legs) || legs.length === 0) return legs;

  return legs.map((leg, idx) => {
    if (leg.legType !== 'WALK' || (Array.isArray(leg.path) && leg.path.length >= 2)) {
      return leg;
    }

    const startPt: RoutePathPointDto | null =
      idx === 0
        ? isValidCoordinates(origin.lat, origin.lng)
          ? { lat: roundCoordinate(origin.lat), lng: roundCoordinate(origin.lng) }
          : null
        : resolveLegEndPoint(legs[idx - 1]);

    const endPt: RoutePathPointDto | null =
      idx === legs.length - 1
        ? isValidCoordinates(destination.lat, destination.lng)
          ? { lat: roundCoordinate(destination.lat), lng: roundCoordinate(destination.lng) }
          : null
        : resolveLegStartPoint(legs[idx + 1]);

    if (!startPt || !endPt || haversineMeters(startPt, endPt) < 2) {
      return leg;
    }

    return {
      ...leg,
      path: [startPt, endPt],
    };
  });
}

const walkSegmentPathCache = new Map<string, RoutePathPointDto[]>();
const MAX_WALK_SEGMENT_CACHE = 24;

async function fetchPedestrianSegmentPath(
  start: RoutePathPointDto,
  end: RoutePathPointDto,
  signal?: AbortSignal,
): Promise<RoutePathPointDto[] | null> {
  const { apiMode } = getAppEnv();
  if (apiMode !== 'backend') return null;

  const key = `${start.lat.toFixed(5)},${start.lng.toFixed(5)}->${end.lat.toFixed(5)},${end.lng.toFixed(5)}`;
  const cached = walkSegmentPathCache.get(key);
  if (cached) return cached;

  try {
    const requestBody: RouteSearchRequestDto = {
      mode: 'WALK',
      startLat: roundCoordinate(start.lat),
      startLng: roundCoordinate(start.lng),
      destLat: roundCoordinate(end.lat),
      destLng: roundCoordinate(end.lng),
    };
    const response = await apiClient.post<RouteSearchResponseDto>(
      '/api/v1/routes/search',
      requestBody,
      { signal, timeout: 10000 },
    );
    const firstWalkLeg = response.data?.routes?.[0]?.legs?.find(
      (item) => item.legType === 'WALK' && Array.isArray(item.path) && item.path.length >= 2,
    );
    if (!firstWalkLeg || firstWalkLeg.path.length < 2) return null;

    if (walkSegmentPathCache.size >= MAX_WALK_SEGMENT_CACHE) {
      const oldestKey = walkSegmentPathCache.keys().next().value;
      if (oldestKey) walkSegmentPathCache.delete(oldestKey);
    }
    walkSegmentPathCache.set(key, firstWalkLeg.path);
    return firstWalkLeg.path;
  } catch {
    return null;
  }
}

/**
 * 2점 직선으로 임시 보완된 WALK 구간(거리 25m 이상)에 대해
 * 실제 보행자 도로 경로(mode: WALK)를 백그라운드로 보강합니다.
 */
export async function enrichSyntheticWalkLegs(
  legs: RouteLegDto[] | undefined,
  signal?: AbortSignal,
): Promise<RouteLegDto[] | null> {
  if (!Array.isArray(legs) || legs.length === 0) return null;

  const targetIndices: number[] = [];
  legs.forEach((leg, idx) => {
    if (
      leg.legType === 'WALK' &&
      Array.isArray(leg.path) &&
      leg.path.length === 2 &&
      haversineMeters(leg.path[0], leg.path[1]) >= 25
    ) {
      targetIndices.push(idx);
    }
  });

  if (targetIndices.length === 0) return null;

  const fetched = await Promise.all(
    targetIndices.map(async (idx) => {
      const leg = legs[idx];
      const realPath = await fetchPedestrianSegmentPath(leg.path[0], leg.path[1], signal);
      return { idx, realPath };
    }),
  );
  if (signal?.aborted) return null;

  let changed = false;
  const nextLegs = legs.map((leg) => leg);
  for (const { idx, realPath } of fetched) {
    if (realPath && realPath.length >= 2) {
      nextLegs[idx] = { ...nextLegs[idx], path: realPath };
      changed = true;
    }
  }

  return changed ? nextLegs : null;
}

function mapRouteItemDto(
  dto: RouteItemDto,
  mode: TransportMode,
  origin: Place,
  destination: Place,
  index: number,
): RouteOption {
  const totalMinutes = secondsToMinutes(dto.totalTime);
  const walkMinutes = Math.round((dto.walkTime ?? 0) / 60);
  const summary =
    mode === 'transit'
      ? `총 ${totalMinutes}분`
      : `약 ${totalMinutes}분 · ${formatDistance(dto.totalDistance)}`;
  const description =
    mode === 'transit'
      ? `걷기 ${walkMinutes}분 · 환승 ${dto.transferCount}회`
      : dto.summaryText;

  const rawNormalizedLegs = Array.isArray(dto.legs)
    ? dto.legs.map((leg) => normalizeRouteLegDto(leg))
    : [];
  const normalizedLegs = fillMissingWalkLegPaths(rawNormalizedLegs, origin, destination);

  const shelterMap = new Map<string, ShelterSpot>();
  normalizedLegs.forEach((leg) => {
    const refPoint = leg.path[0] ?? { lat: destination.lat, lng: destination.lng };
    leg.shelters.forEach((shelterDto) => {
      const mapped = mapShelterDto(shelterDto, refPoint);
      if (!shelterMap.has(mapped.id)) {
        shelterMap.set(mapped.id, mapped);
      }
    });
  });

  return {
    id: `${mode}-${dto.criterion.toLowerCase()}-${index}`,
    mode,
    tag: mapCriterionToTag(dto.criterion),
    title: dto.title,
    summary,
    description,
    totalMinutes,
    distanceMeters: dto.totalDistance,
    walkMinutes,
    transferCount: dto.transferCount,
    shelterCount: dto.shelterCount,
    shelters: Array.from(shelterMap.values()),
    steps: mapLegsToSteps(normalizedLegs, dto.title, destination, index),
    legs: normalizedLegs,
  };
}

function mapRouteSearchResponse(
  dto: RouteSearchResponseDto,
  requestedMode: TransportMode,
  origin: Place,
  destination: Place,
): RouteOption[] {
  const resolvedMode = fromApiMode(dto?.mode, requestedMode);
  const routes = Array.isArray(dto?.routes) ? dto.routes : [];
  return routes.map((item, idx) => mapRouteItemDto(item, resolvedMode, origin, destination, idx));
}

export async function fetchRoutes({
  origin,
  destination,
  mode,
  signal,
  bypassCache = false,
}: FetchRoutesParams): Promise<RouteOption[]> {
  if (
    !isValidCoordinates(origin.lat, origin.lng) ||
    !isValidCoordinates(destination.lat, destination.lng)
  ) {
    throw createApiError(
      'INVALID_REQUEST',
      '출발지 또는 목적지 위치 정보가 올바르지 않아요.',
      400,
    );
  }

  if (mode !== 'walk' && mode !== 'transit') {
    throw createApiError('INVALID_REQUEST', '이동 수단 값이 올바르지 않아요.', 400);
  }

  const { apiMode, tmapAppKey } = getAppEnv();
  const cacheKey = buildRouteCacheKey(apiMode, mode, origin, destination);

  if (!bypassCache) {
    const cached = getCachedRoutes(cacheKey);
    if (cached) {
      return cached;
    }
  }

  let mapped: RouteOption[];
  if (apiMode === 'backend') {
    const requestBody: RouteSearchRequestDto = {
      mode: toApiMode(mode),
      startLat: roundCoordinate(origin.lat),
      startLng: roundCoordinate(origin.lng),
      destLat: roundCoordinate(destination.lat),
      destLng: roundCoordinate(destination.lng),
    };

    const response = await apiClient.post<RouteSearchResponseDto>(
      '/api/v1/routes/search',
      requestBody,
      { signal, timeout: 20000 },
    );

    mapped = mapRouteSearchResponse(response.data, mode, origin, destination);
  } else {
    const { fetchFallbackRouteDto } = await import('./routeFallbackApi');
    const fallbackDto = await fetchFallbackRouteDto({
      origin,
      destination,
      mode,
      apiMode,
      tmapAppKey,
      signal,
    });
    mapped = mapRouteSearchResponse(fallbackDto, mode, origin, destination);
  }

  if (mapped.length > 0) {
    setCachedRoutes(cacheKey, mapped);
  }
  return mapped;
}
