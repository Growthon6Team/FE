import { apiClient, createApiError } from './client';
import type { Place } from '../types/place';
import type {
  ApiRouteCriterion,
  ApiTransportMode,
  RouteItemDto,
  RouteLegDto,
  RouteOption,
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

function mapShelterDto(dto: RouteShelterDto, referencePoint?: { lat: number; lng: number }): ShelterSpot {
  const lat = roundCoordinate(dto.latitude);
  const lng = roundCoordinate(dto.longitude);
  const computedDistance = referencePoint
    ? Math.max(1, Math.round(haversineMeters(referencePoint, { lat, lng })))
    : 50;

  return {
    id: String(dto.id),
    shelterType: dto.shelterType,
    name: dto.name,
    district: dto.district ?? undefined,
    address: dto.address ?? undefined,
    operatingHours: dto.operatingHours ?? undefined,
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
    const firstShelter = leg.shelters[0] ? mapShelterDto(leg.shelters[0], refPoint) : undefined;
    const stepPrefix = `r${routeIndex}-leg${legIndex}`;

    if (leg.legType === 'WALK') {
      const nextIsTransit = nextLeg && (nextLeg.legType === 'BUS' || nextLeg.legType === 'SUBWAY');

      if (nextIsTransit) {
        const isSubway = nextLeg.legType === 'SUBWAY';
        const nextLineLabel = nextLeg.routeName?.trim() || (isSubway ? '지하철' : '버스');
        const nextLineAndDir = [nextLineLabel, nextLeg.direction?.trim()].filter(Boolean).join(' · ');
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
          });
        }
        return;
      }

      // 순수 도보 경로에 안내 구간이 2개 이상이면 중간 구간 + 마지막 도보 구간으로 분리
      if (!hasBoardedTransit && isLastLeg && leg.guides.length >= 2) {
        leg.guides.forEach((guide, guideIndex) => {
          const isFinalGuide = guideIndex === leg.guides.length - 1;
          if (isFinalGuide) {
            steps.push({
              id: `${stepPrefix}-guide-${guideIndex}`,
              kind: 'final-walk',
              headline: `목적지까지 ${formatDistance(guide.distance)}`,
              instruction: guide.description || '앞으로 걸어가세요',
              subText: `마지막 도보 구간 · 약 ${Math.max(1, Math.round(legMinutes / leg.guides.length))}분`,
              cardLabel: '목적지',
              cardTitle: destination.name,
              cardSubText: destination.address,
              distanceMeters: guide.distance,
              durationMinutes: Math.max(1, Math.round(legMinutes / leg.guides.length)),
            });
          } else {
            const shelterForStep = guideIndex === 0 ? firstShelter : undefined;
            steps.push({
              id: `${stepPrefix}-guide-${guideIndex}`,
              kind: 'walk',
              headline: `${formatDistance(guide.distance)} 앞으로`,
              instruction: guide.description || '계속 걸어가세요',
              subText: `${routeTitle} 안내 중`,
              cardLabel: shelterForStep ? '쉼터 50m 이내 접근 알림' : '목적지',
              cardTitle: shelterForStep
                ? `${shelterForStep.name} · ${shelterForStep.distanceMeters}m`
                : destination.name,
              cardSubText: shelterForStep
                ? `목적지까지 약 ${legMinutes}분 남았어요`
                : destination.address,
              distanceMeters: guide.distance,
              durationMinutes: legMinutes,
              shelterNearby: shelterForStep,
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
        });
        return;
      }

      steps.push({
        id: `${stepPrefix}-walk`,
        kind: 'walk',
        headline: `${formatDistance(leg.distance)} 앞으로`,
        instruction: leg.guides[0]?.description || '계속 걸어가세요',
        subText: `${routeTitle} 안내 중`,
        cardLabel: firstShelter ? '쉼터 50m 이내 접근 알림' : '도보 안내',
        cardTitle: firstShelter
          ? `${firstShelter.name} · ${firstShelter.distanceMeters}m`
          : destination.name,
        cardSubText: firstShelter
          ? `약 ${legMinutes}분 구간`
          : destination.address,
        distanceMeters: leg.distance,
        durationMinutes: legMinutes,
        shelterNearby: firstShelter,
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
    });
  });

  if (steps.length === 0) {
    steps.push({
      id: `r${routeIndex}-fallback-walk`,
      kind: 'final-walk',
      headline: `목적지까지 안내`,
      instruction: '앞으로 걸어가세요',
      subText: routeTitle,
      cardLabel: '목적지',
      cardTitle: destination.name,
      cardSubText: destination.address,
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
          { turnType: 11, distance: 100, description: '계속 걸어가세요' },
          { turnType: 201, distance: 200, description: '앞으로 걸어가세요' },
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
          { turnType: 11, distance: 120, description: '천천히 걸어가세요' },
          { turnType: 201, distance: 150, description: '앞으로 걸어가세요' },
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
          { turnType: 11, distance: 150, description: '큰길을 따라 걸어가세요' },
          { turnType: 201, distance: 180, description: '횡단보도를 건너 걸어가세요' },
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

  const { useMockApi } = getAppEnv();

  if (!useMockApi) {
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
      { signal },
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
