import { apiClient, createApiError } from './client';
import {
  ARRIVAL_FETCH_ERROR_TEXT,
  formatIntervalText,
  isInactiveArrivalMessage,
  isRedArrivalMessage,
} from './busArrivalApi';
import type {
  RouteLegDto,
  SubwayArrivalsResponseDto,
  SubwayDirectionArrivalDto,
} from '../types/route';
import { getAppEnv } from '../utils/env';
import { formatShortTransitName } from '../utils/transitColors';

export const SUBWAY_ARRIVAL_ERROR_TEXT = ARRIVAL_FETCH_ERROR_TEXT;

const SUBWAY_CACHE_TTL_MS = 30_000;
const MAX_SUBWAY_CACHE_ENTRIES = 24;

interface SubwayCacheEntry {
  data: SubwayArrivalsResponseDto;
  expiresAt: number;
}

const subwayCache = new Map<string, SubwayCacheEntry>();

export interface FetchSubwayArrivalsParams {
  stationName: string;
  lineName?: string | null;
  routeType?: string | number | null;
  signal?: AbortSignal;
  bypassCache?: boolean;
}

export function resolveLegSubwayStationName(leg?: RouteLegDto | null): string | null {
  if (!leg || leg.legType !== 'SUBWAY') return null;
  const raw = leg.startStopName?.trim() || leg.stops?.[0]?.name?.trim() || '';
  return raw || null;
}

export function isSubwayRedArrivalMessage(msg?: string | null): boolean {
  if (!msg) return false;
  return isRedArrivalMessage(msg) || /전역\s*도착|전역\s*출발|진입|도착/.test(msg);
}

export function formatSubwayArrivalMessage(
  msg?: string | null,
  sec?: number | null,
): string | null {
  const trimmed = msg?.trim();
  if (trimmed) return trimmed;
  if (typeof sec === 'number' && Number.isFinite(sec) && sec >= 0) {
    if (sec < 60) return '곧 도착';
    return `${Math.max(1, Math.round(sec / 60))}분후`;
  }
  return null;
}

export function formatSubwayIntervalText(
  intervalMinutes?: number | null,
  intervalSource?: string | null,
): string | null {
  const base = formatIntervalText(intervalMinutes);
  if (!base) return null;
  if (intervalSource === 'ESTIMATED') {
    return `평균 ${base}`;
  }
  return base;
}

export function formatSubwayDirectionLabel(item: SubwayDirectionArrivalDto): string | null {
  const parts = [item.updnLine?.trim(), item.direction?.trim()].filter(Boolean);
  if (parts.length === 0) return null;
  return parts.join(' · ');
}

export function sortSubwayArrivals(
  arrivals: SubwayDirectionArrivalDto[] | null | undefined,
): SubwayDirectionArrivalDto[] {
  if (!Array.isArray(arrivals) || arrivals.length === 0) return [];
  return [...arrivals].sort((a, b) => {
    if (a.found !== b.found) return a.found ? -1 : 1;
    const secA =
      typeof a.arrivalSec1 === 'number' && Number.isFinite(a.arrivalSec1)
        ? a.arrivalSec1
        : Infinity;
    const secB =
      typeof b.arrivalSec1 === 'number' && Number.isFinite(b.arrivalSec1)
        ? b.arrivalSec1
        : Infinity;
    return secA - secB;
  });
}

function normalizeDirectionArrival(
  raw: Partial<SubwayDirectionArrivalDto>,
): SubwayDirectionArrivalDto {
  const found = Boolean(raw.found);
  const rawInterval =
    typeof raw.intervalMinutes === 'number' && Number.isFinite(raw.intervalMinutes)
      ? raw.intervalMinutes
      : null;

  return {
    subwayId: typeof raw.subwayId === 'string' && raw.subwayId.trim() ? raw.subwayId.trim() : null,
    lineName: typeof raw.lineName === 'string' && raw.lineName.trim() ? raw.lineName.trim() : null,
    updnLine: typeof raw.updnLine === 'string' && raw.updnLine.trim() ? raw.updnLine.trim() : null,
    direction:
      typeof raw.direction === 'string' && raw.direction.trim() ? raw.direction.trim() : null,
    found,
    // 지하철은 found: false여도 평균 배차간격(ESTIMATED)이 내려오므로 1분 이상이면 유지
    intervalMinutes: rawInterval !== null && rawInterval > 0 ? rawInterval : null,
    intervalSource:
      typeof raw.intervalSource === 'string' && raw.intervalSource.trim()
        ? raw.intervalSource.trim()
        : null,
    arrivalMsg1:
      found && typeof raw.arrivalMsg1 === 'string' && raw.arrivalMsg1.trim()
        ? raw.arrivalMsg1.trim()
        : null,
    arrivalSec1:
      found && typeof raw.arrivalSec1 === 'number' && Number.isFinite(raw.arrivalSec1)
        ? raw.arrivalSec1
        : null,
    currentStation1:
      found && typeof raw.currentStation1 === 'string' && raw.currentStation1.trim()
        ? raw.currentStation1.trim()
        : null,
    trainType1:
      found && typeof raw.trainType1 === 'string' && raw.trainType1.trim()
        ? raw.trainType1.trim()
        : null,
    lastTrain1: found && Boolean(raw.lastTrain1),
    arrivalMsg2:
      found && typeof raw.arrivalMsg2 === 'string' && raw.arrivalMsg2.trim()
        ? raw.arrivalMsg2.trim()
        : null,
    arrivalSec2:
      found && typeof raw.arrivalSec2 === 'number' && Number.isFinite(raw.arrivalSec2)
        ? raw.arrivalSec2
        : null,
  };
}

function normalizeSubwayArrivalsResponse(
  raw: Partial<SubwayArrivalsResponseDto> | null | undefined,
): SubwayArrivalsResponseDto {
  return {
    stationName:
      typeof raw?.stationName === 'string' && raw.stationName.trim()
        ? raw.stationName.trim()
        : null,
    lineName: typeof raw?.lineName === 'string' && raw.lineName.trim() ? raw.lineName.trim() : null,
    arrivals: Array.isArray(raw?.arrivals)
      ? raw.arrivals.map((item) => normalizeDirectionArrival(item))
      : [],
  };
}

function parseOptionalIntRouteType(routeType?: string | number | null): number | null {
  if (typeof routeType === 'number' && Number.isInteger(routeType)) {
    return routeType;
  }
  if (typeof routeType === 'string' && /^\d+$/.test(routeType.trim())) {
    return Number(routeType.trim());
  }
  return null;
}

function buildSubwayCacheKey(
  stationName: string,
  lineName: string | null | undefined,
  routeTypeInt: number | null,
): string {
  return `${stationName.trim()}|${(lineName ?? '').trim()}|${routeTypeInt ?? ''}`;
}

function getCachedSubway(key: string): SubwayArrivalsResponseDto | null {
  const entry = subwayCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    subwayCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedSubway(key: string, data: SubwayArrivalsResponseDto): void {
  if (subwayCache.size >= MAX_SUBWAY_CACHE_ENTRIES) {
    const oldestKey = subwayCache.keys().next().value;
    if (oldestKey) {
      subwayCache.delete(oldestKey);
    }
  }
  subwayCache.set(key, {
    data,
    expiresAt: Date.now() + SUBWAY_CACHE_TTL_MS,
  });
}

function buildMockSubwayArrivals(
  stationName: string,
  lineName?: string | null,
): SubwayArrivalsResponseDto {
  const shortLine = formatShortTransitName(lineName) || '2호선';
  return {
    stationName,
    lineName: shortLine,
    arrivals: [
      {
        subwayId: '1002',
        lineName: shortLine,
        updnLine: '내선',
        direction: '성수행',
        found: true,
        intervalMinutes: 4,
        intervalSource: 'REALTIME',
        arrivalMsg1: '2분후[1번째 전]',
        arrivalSec1: 120,
        currentStation1: '역삼',
        trainType1: '일반',
        lastTrain1: false,
        arrivalMsg2: '6분후[3번째 전]',
        arrivalSec2: 360,
      },
      {
        subwayId: '1002',
        lineName: shortLine,
        updnLine: '외선',
        direction: '사당방면',
        found: true,
        intervalMinutes: 4,
        intervalSource: 'REALTIME',
        arrivalMsg1: '5분후[2번째 전]',
        arrivalSec1: 300,
        currentStation1: '교대',
        trainType1: '일반',
        lastTrain1: false,
        arrivalMsg2: '9분후[4번째 전]',
        arrivalSec2: 540,
      },
    ],
  };
}

export { isInactiveArrivalMessage };

export async function fetchSubwayArrivals({
  stationName,
  lineName,
  routeType,
  signal,
  bypassCache = false,
}: FetchSubwayArrivalsParams): Promise<SubwayArrivalsResponseDto> {
  const trimmedStation = stationName.trim();
  if (!trimmedStation) {
    throw createApiError('INVALID_REQUEST', '지하철역 이름이 올바르지 않아요.', 400);
  }

  const routeTypeInt = parseOptionalIntRouteType(routeType);
  const cacheKey = buildSubwayCacheKey(trimmedStation, lineName, routeTypeInt);

  if (!bypassCache) {
    const cached = getCachedSubway(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const { apiMode } = getAppEnv();
  if (apiMode !== 'backend') {
    const mockData = buildMockSubwayArrivals(trimmedStation, lineName);
    setCachedSubway(cacheKey, mockData);
    return mockData;
  }

  const query = new URLSearchParams();
  query.set('stationName', trimmedStation);
  if (lineName && lineName.trim()) {
    query.set('lineName', lineName.trim());
  }
  if (routeTypeInt !== null) {
    query.set('routeType', String(routeTypeInt));
  }

  const response = await apiClient.get<SubwayArrivalsResponseDto>(
    `/api/v1/subways/arrivals?${query.toString()}`,
    { signal, timeout: 10000 },
  );

  const normalized = normalizeSubwayArrivalsResponse(response.data);
  setCachedSubway(cacheKey, normalized);
  return normalized;
}
