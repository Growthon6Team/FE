import axios from 'axios';
import { createApiError, normalizeAxiosError } from './client';
import { normalizeRouteLegDto, normalizeStopPoints } from './routeApi';
import { findSheltersAlongPath } from './shelterApi';
import type { Place } from '../types/place';
import type {
  ApiLegType,
  ApiRouteCriterion,
  RouteGuideDto,
  RouteItemDto,
  RouteLegDto,
  RoutePathPointDto,
  RouteSearchResponseDto,
  TransportMode,
} from '../types/route';
import type { ApiMode } from '../utils/env';
import { haversineMeters, roundCoordinate } from '../utils/location';
import { normalizeHexColor } from '../utils/transitColors';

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
    stationList?: Array<{
      stationName?: string;
      lat?: string | number;
      lon?: string | number;
    }>;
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

function cleanTmapRouteName(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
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

function mapTmapTransitMode(mode?: string): ApiLegType {
  if (mode === 'SUBWAY' || mode === 'TRAIN') return 'SUBWAY';
  if (mode === 'BUS' || mode === 'EXPRESSBUS') return 'BUS';
  return 'WALK';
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
          lat:
            lat !== undefined && isValidCoordinates(lat, lng ?? 0)
              ? roundCoordinate(lat)
              : undefined,
          lng:
            lng !== undefined && isValidCoordinates(lat ?? 0, lng)
              ? roundCoordinate(lng)
              : undefined,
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
          const stops = normalizeStopPoints(stations);

          legs.push(
            normalizeRouteLegDto({
              legType,
              distance: Number(rawLeg.distance) || 0,
              time: Number(rawLeg.sectionTime) || 0,
              routeName: legType === 'WALK' ? null : cleanTmapRouteName(rawLeg.route),
              routeType: null,
              color: legType === 'WALK' ? null : normalizeHexColor(rawLeg.routeColor),
              textColor: null,
              otherBusNames: [],
              direction:
                legType === 'WALK' ? null : rawLeg.end?.name ? `${rawLeg.end.name} 방면` : null,
              startStopName: rawLeg.start?.name?.trim() || null,
              platform: null,
              endStopName: rawLeg.end?.name?.trim() || null,
              stationCount,
              stops,
              path,
              guides,
              shelters,
            }),
          );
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
          {
            turnType: 11,
            distance: 150,
            description: '큰길을 따라 걸어가세요',
            lat: midLat,
            lng: midLng,
          },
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
        routeType: 12,
        color: '#53B332',
        textColor: '#FFFFFF',
        otherBusNames: ['7011번', '7018번'],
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
          routeType: 11,
          color: '#0068B7',
          textColor: '#FFFFFF',
          otherBusNames: [],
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

export interface FetchFallbackRouteDtoParams {
  origin: Place;
  destination: Place;
  mode: TransportMode;
  apiMode: ApiMode;
  tmapAppKey: string;
  signal?: AbortSignal;
}

export async function fetchFallbackRouteDto({
  origin,
  destination,
  mode,
  apiMode,
  tmapAppKey,
  signal,
}: FetchFallbackRouteDtoParams): Promise<RouteSearchResponseDto> {
  if (apiMode === 'direct' && tmapAppKey) {
    return mode === 'transit'
      ? fetchTransitRoutesWithTmap(origin, destination, tmapAppKey, signal)
      : fetchWalkRoutesWithTmap(origin, destination, tmapAppKey, signal);
  }

  await delay(550, signal);

  return mode === 'transit'
    ? buildMockTransitResponseDto(origin, destination)
    : buildMockWalkResponseDto(origin, destination);
}
