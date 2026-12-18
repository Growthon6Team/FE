import axios from 'axios';
import { apiClient, createApiError, normalizeAxiosError } from './client';
import { findSheltersAlongPath } from './shelterApi';
import type { Place } from '../types/place';
import type {
  ApiLegType,
  ApiRouteCriterion,
  ApiTransportMode,
  RouteGuideDto,
  RouteItemDto,
  RouteLegDto,
  RouteOption,
  RoutePathPointDto,
  RoutePreferenceTag,
  RouteSearchRequestDto,
  RouteSearchResponseDto,
  RouteShelterDto,
  RouteStep,
  ShelterSpot,
  TransportMode,
} from '../types/route';
import { getAppEnv } from '../utils/env';
import { haversineMeters, roundCoordinate } from '../utils/location';

export interface FetchRoutesParams {
  origin: Place;
  destination: Place;
  mode: TransportMode;
  signal?: AbortSignal;
}

interface TmapPedestrianFeature {
  geometry?: {
    type?: string;
    coordinates?: unknown;
  };
  properties?: {
    totalDistance?: number;
    totalTime?: number;
    pointType?: string;
    description?: string;
    turnType?: number;
    distance?: number;
    time?: number;
  };
}

interface TmapPedestrianResponse {
  features?: TmapPedestrianFeature[];
}

interface TmapTransitStep {
  description?: string;
  distance?: number;
  linestring?: string;
}

interface TmapTransitLeg {
  mode?: string;
  distance?: number;
  sectionTime?: number;
  route?: string;
  routeColor?: string;
  start?: { name?: string; lat?: number; lon?: number };
  end?: { name?: string; lat?: number; lon?: number };
  passStopList?: {
    stationList?: Array<{ stationName?: string }>;
  };
  passShape?: {
    linestring?: string;
  };
  steps?: TmapTransitStep[];
}

interface TmapTransitItinerary {
  totalTime?: number;
  totalDistance?: number;
  totalWalkTime?: number;
  transferCount?: number;
  legs?: TmapTransitLeg[];
}

interface TmapTransitResponse {
  result?: {
    status?: number;
    message?: string;
  };
  metaData?: {
    plan?: {
      itineraries?: TmapTransitItinerary[];
    };
  };
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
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

function formatTransitLineTitle(leg: RouteLegDto): string {
  const raw = leg.routeName?.trim();
  if (!raw) {
    return leg.legType === 'SUBWAY' ? '지하철' : '버스';
  }
  if (leg.legType === 'BUS' && !raw.includes('버스')) {
    return `${raw} 버스`;
  }
  return raw;
}

function cleanTmapRouteName(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // TMAP 대중교통은 "간선:7016" 형태로 내려오는 경우가 있어 콜론 뒤 핵심 노선명 추출
  const parts = trimmed.split(':');
  const candidate = (parts[parts.length - 1] || trimmed).trim();
  return /^\d+$/.test(candidate) ? `${candidate}번` : candidate;
}

function parseLineString(lineString?: string): RoutePathPointDto[] {
  if (!lineString) return [];
  const points: RoutePathPointDto[] = [];
  lineString
    .trim()
    .split(/\s+/)
    .forEach((pair) => {
      const [lonStr, latStr] = pair.split(',');
      const lng = Number(lonStr);
      const lat = Number(latStr);
      if (isValidCoordinates(lat, lng)) {
        points.push({ lat: roundCoordinate(lat), lng: roundCoordinate(lng) });
      }
    });
  return points;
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
        const nextLineLabel = nextLeg.routeName?.trim() || (isSubway ? '지하철' : '버스');
        const nextLineAndDir = [nextLineLabel, nextLeg.direction?.trim()]
          .filter(Boolean)
          .join(' · ');
        const stopLabel = isSubway ? '역' : '정류장';

        if (hasBoardedTransit) {
          steps.push({
            id: `${stepPrefix}-transfer`,
            kind: 'transfer',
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
            stopName: leg.endStopName ?? nextLeg.startStopName ?? undefined,
            shelterNearby: firstShelter,
            targetCoords: endPoint,
          });
        } else {
          steps.push({
            id: `${stepPrefix}-to-stop`,
            kind: 'to-stop',
            headline: `${stopLabel}까지 ${formatDistance(leg.distance)}`,
            instruction: leg.guides[0]?.description || `${stopLabel}으로 걸어가세요`,
            subText: `다음 · ${nextLineLabel} 탑승`,
            cardLabel: isSubway ? '탈 지하철' : '탈 버스',
            cardTitle: nextLineAndDir || nextLineLabel,
            cardSubText: `${stopLabel}까지 약 ${legMinutes}분`,
            actionLabel: isSubway ? '역에 도착했어요' : '정류장에 도착했어요',
            distanceMeters: leg.distance,
            durationMinutes: legMinutes,
            busNumber: nextLeg.routeName ?? undefined,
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
        cappedGuides.forEach((guide, guideIndex) => {
          const isFinalGuide = guideIndex === cappedGuides.length - 1;
          const stepTarget: RoutePathPointDto =
            typeof guide.lat === 'number' && typeof guide.lng === 'number'
              ? { lat: guide.lat, lng: guide.lng }
              : endPoint;
          const remainingMinutes = Math.max(
            1,
            Math.round((legMinutes * (cappedGuides.length - guideIndex)) / cappedGuides.length),
          );

          if (isFinalGuide) {
            steps.push({
              id: `${stepPrefix}-guide-${guideIndex}`,
              kind: 'final-walk',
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
              headline: guide.distance > 0 ? `${formatDistance(guide.distance)} 앞으로` : '앞으로 이동해요',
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
    const transitTitle = formatTransitLineTitle(leg);
    const startStopPlatform = [leg.startStopName, leg.platform].filter(Boolean).join(' · ');
    const nextWalkMinutes =
      nextLeg && nextLeg.legType === 'WALK' ? secondsToMinutes(nextLeg.time) : null;

    steps.push({
      id: `${stepPrefix}-boarding`,
      kind: 'boarding',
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
      stopName: leg.startStopName ?? undefined,
      targetCoords: refPoint,
    });

    steps.push({
      id: `${stepPrefix}-riding`,
      kind: 'riding',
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

function mapRouteItemDto(
  dto: RouteItemDto,
  mode: TransportMode,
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

  const shelterMap = new Map<string, ShelterSpot>();
  dto.legs.forEach((leg) => {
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
    steps: mapLegsToSteps(dto.legs, dto.title, destination, index),
    legs: dto.legs,
  };
}

function mapRouteSearchResponse(
  dto: RouteSearchResponseDto,
  requestedMode: TransportMode,
  destination: Place,
): RouteOption[] {
  const resolvedMode = fromApiMode(dto?.mode, requestedMode);
  const routes = Array.isArray(dto?.routes) ? dto.routes : [];
  return routes.map((item, idx) => mapRouteItemDto(item, resolvedMode, destination, idx));
}

// ---------------------------------------------------------------------------
// Direct Mode: TMAP 보행자 경로 API + TMAP 대중교통 API + 서울시 공공데이터 쉼터
// ---------------------------------------------------------------------------

async function fetchSingleTmapPedestrianRoute(
  origin: Place,
  destination: Place,
  tmapAppKey: string,
  searchOption: '0' | '4' | '30',
  criterion: ApiRouteCriterion,
  title: string,
  defaultSummary: string,
  signal?: AbortSignal,
): Promise<RouteItemDto | null> {
  const response = await axios.post<TmapPedestrianResponse>(
    'https://apis.openapi.sk.com/tmap/routes/pedestrian?version=1',
    {
      startX: roundCoordinate(origin.lng),
      startY: roundCoordinate(origin.lat),
      endX: roundCoordinate(destination.lng),
      endY: roundCoordinate(destination.lat),
      reqCoordType: 'WGS84GEO',
      resCoordType: 'WGS84GEO',
      startName: encodeURIComponent(origin.name || '출발지'),
      endName: encodeURIComponent(destination.name || '목적지'),
      searchOption,
    },
    {
      headers: {
        appKey: tmapAppKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      timeout: 10000,
      signal,
    },
  );

  const features = response.data?.features;
  if (!Array.isArray(features) || features.length === 0) {
    return null;
  }

  let totalDistance = 0;
  let totalTime = 0;
  const path: RoutePathPointDto[] = [];
  const guides: RouteGuideDto[] = [];

  for (const feature of features) {
    const geomType = feature.geometry?.type;
    const coords = feature.geometry?.coordinates;
    const props = feature.properties;

    if (geomType === 'LineString' && Array.isArray(coords)) {
      const segDistance = Number(props?.distance) || 0;
      const lastGuide = guides[guides.length - 1];
      if (lastGuide && segDistance > 0) {
        lastGuide.distance += segDistance;
      }

      coords.forEach((pair) => {
        if (Array.isArray(pair) && pair.length >= 2) {
          const lng = Number(pair[0]);
          const lat = Number(pair[1]);
          if (isValidCoordinates(lat, lng)) {
            const prev = path[path.length - 1];
            const nextPt = { lat: roundCoordinate(lat), lng: roundCoordinate(lng) };
            if (!prev || prev.lat !== nextPt.lat || prev.lng !== nextPt.lng) {
              path.push(nextPt);
            }
          }
        }
      });
    } else if (geomType === 'Point' && props) {
      if (props.pointType === 'SP') {
        totalDistance = Number(props.totalDistance) || totalDistance;
        totalTime = Number(props.totalTime) || totalTime;
      }

      const description = props.description?.trim();
      const ptCoords = Array.isArray(coords) && coords.length >= 2 ? coords : null;
      const lng = ptCoords ? Number(ptCoords[0]) : undefined;
      const lat = ptCoords ? Number(ptCoords[1]) : undefined;

      if (description && props.pointType !== 'EP') {
        guides.push({
          turnType: Number(props.turnType) || 11,
          distance: Number(props.distance) || 0,
          description,
          lat: lat !== undefined && isValidCoordinates(lat, lng ?? 0) ? roundCoordinate(lat) : undefined,
          lng: lng !== undefined && isValidCoordinates(lat ?? 0, lng) ? roundCoordinate(lng) : undefined,
        });
      }
    }
  }

  if (path.length < 2) {
    path.push(
      { lat: roundCoordinate(origin.lat), lng: roundCoordinate(origin.lng) },
      { lat: roundCoordinate(destination.lat), lng: roundCoordinate(destination.lng) },
    );
  }

  if (totalDistance <= 0) {
    totalDistance = Math.max(50, Math.round(haversineMeters(origin, destination)));
  }
  if (totalTime <= 0) {
    totalTime = Math.max(60, Math.round(totalDistance / 1.1));
  }

  const shelters = await findSheltersAlongPath(path, 150, signal);
  const summaryText =
    criterion === 'REST_STOP' && shelters.length > 0
      ? `쉬어갈 곳 ${shelters.length}곳을 지나가요`
      : defaultSummary;

  const walkLeg: RouteLegDto = {
    legType: 'WALK',
    distance: totalDistance,
    time: totalTime,
    routeName: null,
    direction: null,
    startStopName: null,
    platform: null,
    endStopName: null,
    stationCount: null,
    path,
    guides:
      guides.length > 0
        ? guides
        : [
            {
              turnType: 11,
              distance: totalDistance,
              description: `${destination.name} 방향으로 걸어가세요`,
              lat: roundCoordinate(destination.lat),
              lng: roundCoordinate(destination.lng),
            },
          ],
    shelters,
  };

  return {
    criterion,
    title,
    summaryText,
    totalTime,
    totalDistance,
    walkTime: totalTime,
    transferCount: 0,
    shelterCount: shelters.length,
    legs: [walkLeg],
  };
}

async function fetchWalkRoutesWithTmap(
  origin: Place,
  destination: Place,
  tmapAppKey: string,
  signal?: AbortSignal,
): Promise<RouteSearchResponseDto> {
  const specs: Array<{
    searchOption: '0' | '4' | '30';
    criterion: ApiRouteCriterion;
    title: string;
    summary: string;
  }> = [
    {
      searchOption: '30',
      criterion: 'NO_STAIRS',
      title: '계단 피하는 길',
      summary: '계단을 피해서 가요',
    },
    {
      searchOption: '0',
      criterion: 'REST_STOP',
      title: '쉬어가는 길',
      summary: '주변 쉼터를 확인하며 걸어요',
    },
    {
      searchOption: '4',
      criterion: 'MAIN_ROAD',
      title: '큰길 우선인 길',
      summary: '큰길을 우선해서 가요',
    },
  ];

  const settled = await Promise.allSettled(
    specs.map((spec) =>
      fetchSingleTmapPedestrianRoute(
        origin,
        destination,
        tmapAppKey,
        spec.searchOption,
        spec.criterion,
        spec.title,
        spec.summary,
        signal,
      ),
    ),
  );

  const routes: RouteItemDto[] = [];
  const seenSignatures = new Set<string>();
  let firstError: unknown = null;

  for (const res of settled) {
    if (res.status === 'rejected') {
      if (axios.isCancel(res.reason)) throw res.reason;
      if (!firstError) firstError = res.reason;
      continue;
    }
    const item = res.value;
    if (!item) continue;

    // 동일한 거리·시간의 중복 대안은 제거 (대안이 없으면 억지로 3개를 채우지 않음)
    const sig = `${Math.round(item.totalDistance / 20)}-${Math.round(item.totalTime / 30)}`;
    if (seenSignatures.has(sig)) continue;
    seenSignatures.add(sig);
    routes.push(item);
  }

  if (routes.length === 0) {
    if (firstError) {
      throw normalizeAxiosError(firstError);
    }
    throw createApiError('ROUTE_NOT_FOUND', undefined, 404);
  }

  return {
    mode: 'WALK',
    routes,
  };
}

function mapTmapTransitMode(mode?: string): ApiLegType {
  if (mode === 'SUBWAY' || mode === 'TRAIN') return 'SUBWAY';
  if (mode === 'BUS' || mode === 'EXPRESSBUS') return 'BUS';
  return 'WALK';
}

async function fetchTransitRoutesWithTmap(
  origin: Place,
  destination: Place,
  tmapAppKey: string,
  signal?: AbortSignal,
): Promise<RouteSearchResponseDto> {
  try {
    const response = await axios.post<TmapTransitResponse>(
      'https://apis.openapi.sk.com/transit/routes',
      {
        startX: String(roundCoordinate(origin.lng)),
        startY: String(roundCoordinate(origin.lat)),
        endX: String(roundCoordinate(destination.lng)),
        endY: String(roundCoordinate(destination.lat)),
        lang: 0,
        format: 'json',
        count: 5,
      },
      {
        headers: {
          appKey: tmapAppKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        timeout: 10000,
        signal,
      },
    );

    const status = response.data?.result?.status;
    if (status && status !== 0) {
      throw createApiError(
        'ROUTE_NOT_FOUND',
        status === 11
          ? '출발지와 목적지가 가까워 걸어서 가는 길을 추천해요.'
          : '대중교통 경로를 찾지 못했어요. 목적지를 바꾸거나 걸어서 탭을 확인해 주세요.',
        404,
      );
    }

    const itineraries = response.data?.metaData?.plan?.itineraries ?? [];
    if (!Array.isArray(itineraries) || itineraries.length === 0) {
      throw createApiError('ROUTE_NOT_FOUND', undefined, 404);
    }

    const parsedItems = await Promise.all(
      itineraries.slice(0, 3).map(async (itinerary, idx) => {
        const legs: RouteLegDto[] = [];
        let totalShelters = 0;

        for (const rawLeg of itinerary.legs ?? []) {
          const legType = mapTmapTransitMode(rawLeg.mode);
          let path: RoutePathPointDto[] = [];

          if (rawLeg.passShape?.linestring) {
            path = parseLineString(rawLeg.passShape.linestring);
          } else if (Array.isArray(rawLeg.steps)) {
            rawLeg.steps.forEach((st) => {
              path.push(...parseLineString(st.linestring));
            });
          }

          if (
            path.length < 2 &&
            rawLeg.start?.lat !== undefined &&
            rawLeg.start?.lon !== undefined &&
            rawLeg.end?.lat !== undefined &&
            rawLeg.end?.lon !== undefined
          ) {
            path = [
              { lat: roundCoordinate(rawLeg.start.lat), lng: roundCoordinate(rawLeg.start.lon) },
              { lat: roundCoordinate(rawLeg.end.lat), lng: roundCoordinate(rawLeg.end.lon) },
            ];
          }

          const guides: RouteGuideDto[] =
            legType === 'WALK' && Array.isArray(rawLeg.steps)
              ? rawLeg.steps
                  .filter((st) => Boolean(st.description?.trim()))
                  .map((st) => ({
                    turnType: 11,
                    distance: Number(st.distance) || 0,
                    description: st.description!.trim(),
                  }))
              : [];

          const shelters =
            legType === 'WALK' && path.length > 0
              ? await findSheltersAlongPath(path, 150, signal)
              : [];
          totalShelters += shelters.length;

          const stations = rawLeg.passStopList?.stationList;
          const stationCount =
            Array.isArray(stations) && stations.length > 1 ? stations.length - 1 : null;

          legs.push({
            legType,
            distance: Number(rawLeg.distance) || 0,
            time: Number(rawLeg.sectionTime) || 0,
            routeName: legType === 'WALK' ? null : cleanTmapRouteName(rawLeg.route),
            direction: legType === 'WALK' ? null : (rawLeg.end?.name ? `${rawLeg.end.name} 방면` : null),
            startStopName: rawLeg.start?.name?.trim() || null,
            platform: null,
            endStopName: rawLeg.end?.name?.trim() || null,
            stationCount,
            path,
            guides,
            shelters,
          });
        }

        const criteriaMeta: Array<{ criterion: ApiRouteCriterion; title: string; summary: string }> =
          [
            {
              criterion: 'NO_STAIRS',
              title: '계단 피하는 길',
              summary: '걷기 부담이 적은 추천 경로예요',
            },
            {
              criterion: 'REST_STOP',
              title: '쉬어가는 길',
              summary: '환승과 도보를 고려한 경로예요',
            },
            {
              criterion: 'MAIN_ROAD',
              title: '큰길 우선인 길',
              summary: '큰길 정류장을 우선 이용해요',
            },
          ];

        const meta = criteriaMeta[idx] ?? criteriaMeta[0];

        return {
          criterion: meta.criterion,
          title: meta.title,
          summaryText: meta.summary,
          totalTime: Number(itinerary.totalTime) || 0,
          totalDistance: Number(itinerary.totalDistance) || 0,
          walkTime: Number(itinerary.totalWalkTime) || 0,
          transferCount: Number(itinerary.transferCount) || 0,
          shelterCount: totalShelters,
          legs,
        } satisfies RouteItemDto;
      }),
    );

    return {
      mode: 'TRANSIT',
      routes: parsedItems,
    };
  } catch (err) {
    if (axios.isCancel(err)) throw err;
    if (typeof err === 'object' && err !== null && 'code' in err) throw err;
    throw normalizeAxiosError(err);
  }
}

// ---------------------------------------------------------------------------
// Mock Mode (오프라인 / API 키 미설정 시)
// ---------------------------------------------------------------------------

function buildMockWalkResponseDto(origin: Place, destination: Place): RouteSearchResponseDto {
  const midLat = (origin.lat + destination.lat) / 2;
  const midLng = (origin.lng + destination.lng) / 2;

  const noStairs: RouteItemDto = {
    criterion: 'NO_STAIRS',
    title: '계단 피하는 길',
    summaryText: '계단을 피해서 가요',
    totalTime: 900,
    totalDistance: 900,
    walkTime: 900,
    transferCount: 0,
    shelterCount: 1,
    legs: [
      {
        legType: 'WALK',
        distance: 900,
        time: 900,
        routeName: null,
        direction: null,
        startStopName: null,
        platform: null,
        endStopName: null,
        stationCount: null,
        path: [
          { lat: origin.lat, lng: origin.lng },
          { lat: midLat, lng: midLng },
          { lat: destination.lat, lng: destination.lng },
        ],
        guides: [
          { turnType: 11, distance: 100, description: '계속 걸어가세요', lat: midLat, lng: midLng },
          {
            turnType: 201,
            distance: 200,
            description: '앞으로 걸어가세요',
            lat: destination.lat,
            lng: destination.lng,
          },
        ],
        shelters: [
          {
            id: 101,
            shelterType: 'BENCH',
            name: '야외 벤치',
            district: '중구',
            address: '서울 중구 세종대로 110 앞',
            latitude: roundCoordinate(origin.lat + 0.0003),
            longitude: roundCoordinate(origin.lng + 0.0003),
            operatingHours: '상시 개방',
          },
        ],
      },
    ],
  };

  if (destination.id === '11115555' || destination.id === 'gwanak-gu-office') {
    return { mode: 'WALK', routes: [noStairs] };
  }

  const restStop: RouteItemDto = {
    criterion: 'REST_STOP',
    title: '쉬어가는 길',
    summaryText: '쉬어갈 곳 2곳을 지나가요',
    totalTime: 1080,
    totalDistance: 1000,
    walkTime: 1080,
    transferCount: 0,
    shelterCount: 2,
    legs: [
      {
        legType: 'WALK',
        distance: 1000,
        time: 1080,
        routeName: null,
        direction: null,
        startStopName: null,
        platform: null,
        endStopName: null,
        stationCount: null,
        path: [
          { lat: origin.lat, lng: origin.lng },
          { lat: midLat, lng: midLng },
          { lat: destination.lat, lng: destination.lng },
        ],
        guides: [
          { turnType: 11, distance: 120, description: '천천히 걸어가세요', lat: midLat, lng: midLng },
          {
            turnType: 201,
            distance: 150,
            description: '앞으로 걸어가세요',
            lat: destination.lat,
            lng: destination.lng,
          },
        ],
        shelters: [
          {
            id: 102,
            shelterType: 'SHADE',
            name: '소공원 그늘 쉼터',
            district: '중구',
            address: '서울 중구 덕수궁길 부근',
            latitude: roundCoordinate(origin.lat + 0.00025),
            longitude: roundCoordinate(origin.lng + 0.00025),
            operatingHours: '상시 개방',
          },
          {
            id: 101,
            shelterType: 'BENCH',
            name: '야외 벤치',
            district: '중구',
            address: '서울 중구 세종대로 110 앞',
            latitude: roundCoordinate(midLat),
            longitude: roundCoordinate(midLng),
            operatingHours: '상시 개방',
          },
        ],
      },
    ],
  };

  const mainRoad: RouteItemDto = {
    criterion: 'MAIN_ROAD',
    title: '큰길 우선인 길',
    summaryText: '큰길을 우선해서 가요',
    totalTime: 1020,
    totalDistance: 1000,
    walkTime: 1020,
    transferCount: 0,
    shelterCount: 1,
    legs: [
      {
        legType: 'WALK',
        distance: 1000,
        time: 1020,
        routeName: null,
        direction: null,
        startStopName: null,
        platform: null,
        endStopName: null,
        stationCount: null,
        path: [
          { lat: origin.lat, lng: origin.lng },
          { lat: destination.lat, lng: destination.lng },
        ],
        guides: [
          { turnType: 11, distance: 150, description: '큰길을 따라 걸어가세요', lat: midLat, lng: midLng },
          {
            turnType: 201,
            distance: 180,
            description: '횡단보도를 건너 걸어가세요',
            lat: destination.lat,
            lng: destination.lng,
          },
        ],
        shelters: [
          {
            id: 103,
            shelterType: 'BENCH',
            name: '야외 벤치',
            district: '중구',
            address: '서울 중구 세종대로 큰길가',
            latitude: roundCoordinate(origin.lat + 0.0003),
            longitude: roundCoordinate(origin.lng + 0.0002),
            operatingHours: '상시 개방',
          },
        ],
      },
    ],
  };

  return { mode: 'WALK', routes: [noStairs, restStop, mainRoad] };
}

function buildMockTransitResponseDto(origin: Place, destination: Place): RouteSearchResponseDto {
  const buildLegs = (busName: string, includeTransfer: boolean): RouteLegDto[] => {
    const legs: RouteLegDto[] = [
      {
        legType: 'WALK',
        distance: 100,
        time: 120,
        routeName: null,
        direction: null,
        startStopName: null,
        platform: null,
        endStopName: '시청역 정류장',
        stationCount: null,
        path: [
          { lat: origin.lat, lng: origin.lng },
          { lat: origin.lat + 0.0006, lng: origin.lng + 0.0004 },
        ],
        guides: [{ turnType: 11, distance: 100, description: '정류장까지 100m 걸어가세요' }],
        shelters: [
          {
            id: 201,
            shelterType: 'BENCH',
            name: '정류장 의자',
            district: '중구',
            address: '서울 중구 시청역 정류장',
            latitude: roundCoordinate(origin.lat + 0.0003),
            longitude: roundCoordinate(origin.lng + 0.0002),
            operatingHours: '상시 개방',
          },
        ],
      },
      {
        legType: 'BUS',
        distance: 1800,
        time: 1200,
        routeName: busName,
        direction: '시청 방면',
        startStopName: '시청역 정류장',
        platform: '2번 승강장',
        endStopName: '시청 앞',
        stationCount: 3,
        path: [
          { lat: origin.lat + 0.0006, lng: origin.lng + 0.0004 },
          { lat: destination.lat - 0.0008, lng: destination.lng - 0.0005 },
        ],
        guides: [],
        shelters: [],
      },
    ];

    if (includeTransfer) {
      legs.push(
        {
          legType: 'WALK',
          distance: 100,
          time: 120,
          routeName: null,
          direction: null,
          startStopName: '시청 앞',
          platform: null,
          endStopName: '환승 정류장',
          stationCount: null,
          path: [
            { lat: destination.lat - 0.0008, lng: destination.lng - 0.0005 },
            { lat: destination.lat - 0.0005, lng: destination.lng - 0.0004 },
          ],
          guides: [{ turnType: 11, distance: 100, description: '앞으로 100m 걸어요' }],
          shelters: [],
        },
        {
          legType: 'BUS',
          distance: 900,
          time: 240,
          routeName: '172번',
          direction: `${destination.name} 방면`,
          startStopName: '환승 정류장',
          platform: '1번 승강장',
          endStopName: `${destination.name} 앞`,
          stationCount: 2,
          path: [
            { lat: destination.lat - 0.0005, lng: destination.lng - 0.0004 },
            { lat: destination.lat - 0.0002, lng: destination.lng - 0.0002 },
          ],
          guides: [],
          shelters: [],
        },
      );
    }

    legs.push({
      legType: 'WALK',
      distance: 200,
      time: 240,
      routeName: null,
      direction: null,
      startStopName: `${destination.name} 앞`,
      platform: null,
      endStopName: null,
      stationCount: null,
      path: [
        { lat: destination.lat - 0.0002, lng: destination.lng - 0.0002 },
        { lat: destination.lat, lng: destination.lng },
      ],
      guides: [{ turnType: 201, distance: 200, description: '앞으로 걸어가세요' }],
      shelters: [],
    });

    return legs;
  };

  return {
    mode: 'TRANSIT',
    routes: [
      {
        criterion: 'NO_STAIRS',
        title: '계단 피하는 길',
        summaryText: '계단을 피해서 가요',
        totalTime: 1920,
        totalDistance: 3100,
        walkTime: 480,
        transferCount: 1,
        shelterCount: 2,
        legs: buildLegs('7016번', true),
      },
      {
        criterion: 'REST_STOP',
        title: '쉬어가는 길',
        summaryText: '환승 없이 편안하게 가요',
        totalTime: 2280,
        totalDistance: 2900,
        walkTime: 720,
        transferCount: 0,
        shelterCount: 3,
        legs: buildLegs('7016번', false),
      },
      {
        criterion: 'MAIN_ROAD',
        title: '큰길 우선인 길',
        summaryText: '큰길을 우선해서 가요',
        totalTime: 2100,
        totalDistance: 3000,
        walkTime: 600,
        transferCount: 1,
        shelterCount: 1,
        legs: buildLegs('402번', true),
      },
    ],
  };
}

export async function fetchRoutes({
  origin,
  destination,
  mode,
  signal,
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

  if (apiMode === 'direct' && tmapAppKey) {
    const directDto =
      mode === 'transit'
        ? await fetchTransitRoutesWithTmap(origin, destination, tmapAppKey, signal)
        : await fetchWalkRoutesWithTmap(origin, destination, tmapAppKey, signal);
    return mapRouteSearchResponse(directDto, mode, destination);
  }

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

    return mapRouteSearchResponse(response.data, mode, destination);
  }

  await delay(550, signal);

  const mockDto =
    mode === 'transit'
      ? buildMockTransitResponseDto(origin, destination)
      : buildMockWalkResponseDto(origin, destination);

  return mapRouteSearchResponse(mockDto, mode, destination);
}
