import { apiClient, createApiError } from './client';
import type { BusArrivalItemDto, BusArrivalsResponseDto, RouteLegDto } from '../types/route';
import { getAppEnv } from '../utils/env';
import { roundCoordinate } from '../utils/location';
import { formatShortTransitName } from '../utils/transitColors';

export const NON_SEOUL_BUS_UNAVAILABLE_TEXT = '⚠️ 서울외 지역버스는 조회불가합니다';
export const ARRIVAL_FETCH_ERROR_TEXT = '실시간 도착 정보를 불러오지 못했어요';

const ARRIVAL_CACHE_TTL_MS = 30_000;
const MAX_ARRIVAL_CACHE_ENTRIES = 24;

interface ArrivalCacheEntry {
  data: BusArrivalsResponseDto;
  expiresAt: number;
}

const arrivalCache = new Map<string, ArrivalCacheEntry>();

export interface FetchBusArrivalsParams {
  stopName?: string | null;
  lat: number;
  lng: number;
  busNames?: string[];
  signal?: AbortSignal;
  bypassCache?: boolean;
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

/**
 * "운행종료" 또는 "출발대기" 등 실제 운행 중이 아닌 도착 안내 문구인지 판별합니다.
 */
export function isInactiveArrivalMessage(msg?: string | null): boolean {
  if (!msg) return true;
  return /운행종료|출발대기/.test(msg);
}

/**
 * "운행종료", "N분후", "곧 도착" 등 빨간색으로 강조 표시할 도착 안내 문구인지 판별합니다.
 */
export function isRedArrivalMessage(msg?: string | null): boolean {
  if (!msg) return false;
  return /운행종료|\d+\s*분\s*후|곧\s*도착/.test(msg);
}

/**
 * "운행종료" 문구인지 판별합니다.
 */
export function isServiceEndedMessage(msg?: string | null): boolean {
  if (!msg) return false;
  return /운행종료/.test(msg);
}

/**
 * 해당 버스의 도착 정보가 운행종료 상태인지 판별합니다.
 */
export function isServiceEndedArrival(arrival?: BusArrivalItemDto | null): boolean {
  if (!arrival || !arrival.found) return false;
  if (!arrival.arrivalMsg1) return false;
  return (
    isServiceEndedMessage(arrival.arrivalMsg1) &&
    (!arrival.arrivalMsg2 || isServiceEndedMessage(arrival.arrivalMsg2))
  );
}

/**
 * 도착 예정 문구("곧 도착", "3분후[0번째 전]" 등)에서 남은 시간(분)을 추출합니다.
 */
export function parseArrivalMinutes(msg?: string | null): number | null {
  if (!msg || isInactiveArrivalMessage(msg)) return null;
  if (/곧\s*도착|잠시\s*후/.test(msg)) return 0;
  if (/전역\s*출발/.test(msg)) return 0.5;
  const minMatch = msg.match(/(\d+)\s*분/);
  if (minMatch) return Number(minMatch[1]);
  const secMatch = msg.match(/(\d+)\s*초/);
  if (secMatch) return Number(secMatch[1]) / 60;
  return null;
}

/**
 * 버스 목록을 "운행 중이며 남은 시간이 짧은 순 -> 출발대기 -> 운행종료 -> 조회불가" 순으로 정렬합니다.
 */
export function sortBusItemsByArrival<T extends { rawName: string }>(
  items: T[],
  arrivals?: BusArrivalItemDto[] | null,
): T[] {
  if (!Array.isArray(arrivals) || arrivals.length === 0) return items;

  const getRank = (rawName: string): { tier: number; minutes: number } => {
    const match = findBusArrivalMatch(arrivals, rawName);
    if (!match || !match.found) {
      return { tier: 3, minutes: Infinity };
    }
    const mins =
      parseArrivalMinutes(match.arrivalMsg1) ?? parseArrivalMinutes(match.arrivalMsg2);
    if (mins !== null) {
      return { tier: 0, minutes: mins };
    }
    if (isServiceEndedArrival(match)) {
      return { tier: 2, minutes: Infinity };
    }
    return { tier: 1, minutes: Infinity };
  };

  return items
    .map((item, idx) => ({ item, idx, rank: getRank(item.rawName) }))
    .sort((a, b) => {
      if (a.rank.tier !== b.rank.tier) return a.rank.tier - b.rank.tier;
      if (a.rank.minutes !== b.rank.minutes) return a.rank.minutes - b.rank.minutes;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

/**
 * 노선명이 심야버스(올빼미버스, N버스 등)인지 판별합니다.
 */
export function isNightBusName(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/심야/.test(trimmed)) return true;
  const short = formatShortTransitName(trimmed) || trimmed;
  return /^N\d+/i.test(short);
}

/**
 * 해당 구간에 심야버스만 존재하는지(또는 실시간 조회 결과 운행 중인 버스가 심야버스만 남았는지) 판별합니다.
 */
export function isNightBusOnlyNames(
  rawNames: Array<string | null | undefined>,
  textColor?: string | null,
  arrivals?: BusArrivalItemDto[] | null,
): boolean {
  const cleaned = rawNames.map((n) => (n ?? '').trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return textColor?.trim().toUpperCase() === '#FFC600';
  }

  if (cleaned.every((name) => isNightBusName(name))) {
    return true;
  }

  if (cleaned.length === 1 && textColor?.trim().toUpperCase() === '#FFC600') {
    return true;
  }

  if (Array.isArray(arrivals) && arrivals.length > 0) {
    const operatingNames = cleaned.filter((name) => {
      const match = findBusArrivalMatch(arrivals, name);
      return Boolean(match && match.found && !isServiceEndedArrival(match));
    });
    if (operatingNames.length > 0 && operatingNames.every((name) => isNightBusName(name))) {
      return true;
    }
  }

  return false;
}

/**
 * 배차간격이 1분 이상일 때만 표시 문구를 반환합니다. (null 또는 0 이하이면 숨김)
 */
export function formatIntervalText(intervalMinutes?: number | null): string | null {
  if (typeof intervalMinutes !== 'number' || !Number.isFinite(intervalMinutes)) {
    return null;
  }
  const rounded = Math.round(intervalMinutes);
  if (rounded <= 0) return null;
  return `배차 ${rounded}분`;
}

export function resolveLegBoardingPoint(leg?: RouteLegDto | null): { lat: number; lng: number } | null {
  if (!leg) return null;
  const candidate = leg.path?.[0] ?? leg.stops?.[0];
  if (!candidate || !isValidCoordinates(candidate.lat, candidate.lng)) {
    return null;
  }
  return { lat: candidate.lat, lng: candidate.lng };
}

export function collectLegRawBusNames(leg?: RouteLegDto | null): string[] {
  if (!leg || leg.legType !== 'BUS') return [];
  const rawList = [
    ...(leg.routeName?.trim() ? [leg.routeName.trim()] : []),
    ...(leg.otherBusNames ?? []).map((n) => n.trim()).filter(Boolean),
  ];
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of rawList) {
    if (!seen.has(name)) {
      seen.add(name);
      unique.push(name);
    }
  }
  return unique;
}

function normalizeBusKey(raw?: string | null): string {
  const short = formatShortTransitName(raw);
  return (short || (raw ?? '')).trim().toLowerCase();
}

export function findBusArrivalMatch(
  buses: BusArrivalItemDto[] | null | undefined,
  rawBusName: string,
): BusArrivalItemDto | null {
  if (!Array.isArray(buses) || buses.length === 0) return null;
  const trimmed = rawBusName.trim();
  const normalizedTarget = normalizeBusKey(trimmed);

  const exact = buses.find(
    (item) => item.requestedName.trim() === trimmed || item.busNumber.trim() === trimmed,
  );
  if (exact) return exact;

  if (!normalizedTarget) return null;
  return (
    buses.find(
      (item) =>
        normalizeBusKey(item.requestedName) === normalizedTarget ||
        normalizeBusKey(item.busNumber) === normalizedTarget,
    ) ?? null
  );
}

function normalizeBusArrivalItem(raw: Partial<BusArrivalItemDto>): BusArrivalItemDto {
  const found = Boolean(raw.found);
  const rawInterval =
    typeof raw.intervalMinutes === 'number' && Number.isFinite(raw.intervalMinutes)
      ? raw.intervalMinutes
      : null;

  return {
    requestedName: typeof raw.requestedName === 'string' ? raw.requestedName.trim() : '',
    busNumber: typeof raw.busNumber === 'string' ? raw.busNumber.trim() : '',
    found,
    intervalMinutes: found && rawInterval !== null && rawInterval > 0 ? rawInterval : null,
    arrivalMsg1:
      found && typeof raw.arrivalMsg1 === 'string' && raw.arrivalMsg1.trim()
        ? raw.arrivalMsg1.trim()
        : null,
    arrivalMsg2:
      found && typeof raw.arrivalMsg2 === 'string' && raw.arrivalMsg2.trim()
        ? raw.arrivalMsg2.trim()
        : null,
    lowFloor1: found && Boolean(raw.lowFloor1),
    lowFloor2: found && Boolean(raw.lowFloor2),
    direction:
      found && typeof raw.direction === 'string' && raw.direction.trim()
        ? raw.direction.trim()
        : null,
  };
}

function normalizeBusArrivalsResponse(raw: Partial<BusArrivalsResponseDto> | null | undefined): BusArrivalsResponseDto {
  return {
    arsId: typeof raw?.arsId === 'string' && raw.arsId.trim() ? raw.arsId.trim() : null,
    stationName:
      typeof raw?.stationName === 'string' && raw.stationName.trim()
        ? raw.stationName.trim()
        : null,
    buses: Array.isArray(raw?.buses) ? raw.buses.map((item) => normalizeBusArrivalItem(item)) : [],
  };
}

function buildArrivalCacheKey(
  stopName: string | null | undefined,
  lat: number,
  lng: number,
  busNames: string[],
): string {
  const normalizedStop = (stopName ?? '').trim();
  const sortedNames = [...busNames].map((n) => n.trim()).filter(Boolean).join('|');
  return `${normalizedStop}:${lat.toFixed(5)},${lng.toFixed(5)}:${sortedNames}`;
}

function getCachedArrivals(key: string): BusArrivalsResponseDto | null {
  const entry = arrivalCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    arrivalCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCachedArrivals(key: string, data: BusArrivalsResponseDto): void {
  if (arrivalCache.size >= MAX_ARRIVAL_CACHE_ENTRIES) {
    const oldestKey = arrivalCache.keys().next().value;
    if (oldestKey) {
      arrivalCache.delete(oldestKey);
    }
  }
  arrivalCache.set(key, {
    data,
    expiresAt: Date.now() + ARRIVAL_CACHE_TTL_MS,
  });
}

function buildMockBusArrivals(
  stopName: string | null | undefined,
  busNames: string[],
): BusArrivalsResponseDto {
  const names = busNames.length > 0 ? busNames : ['7016'];
  return {
    arsId: '01001',
    stationName: stopName?.trim() || '정류장',
    buses: names.map((name, idx) => {
      const short = formatShortTransitName(name) || name;
      return {
        requestedName: name,
        busNumber: short,
        found: true,
        intervalMinutes: 7 + idx * 3,
        arrivalMsg1: idx === 0 ? '3분후[1번째 전]' : `${5 + idx * 2}분후[2번째 전]`,
        arrivalMsg2: `${12 + idx * 3}분후[5번째 전]`,
        lowFloor1: idx % 2 === 0,
        lowFloor2: true,
        direction: null,
      };
    }),
  };
}

export async function fetchBusArrivals({
  stopName,
  lat,
  lng,
  busNames = [],
  signal,
  bypassCache = false,
}: FetchBusArrivalsParams): Promise<BusArrivalsResponseDto> {
  if (!isValidCoordinates(lat, lng)) {
    throw createApiError('INVALID_REQUEST', '정류장 좌표가 올바르지 않아요.', 400);
  }

  const cleanedBusNames = busNames.map((n) => n.trim()).filter(Boolean);
  const cacheKey = buildArrivalCacheKey(stopName, lat, lng, cleanedBusNames);

  if (!bypassCache) {
    const cached = getCachedArrivals(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const { apiMode } = getAppEnv();
  if (apiMode !== 'backend') {
    const mockData = buildMockBusArrivals(stopName, cleanedBusNames);
    setCachedArrivals(cacheKey, mockData);
    return mockData;
  }

  const query = new URLSearchParams();
  if (stopName && stopName.trim()) {
    query.set('stopName', stopName.trim());
  }
  query.set('lat', String(roundCoordinate(lat)));
  query.set('lng', String(roundCoordinate(lng)));
  cleanedBusNames.forEach((name) => {
    query.append('busNames', name);
  });

  const response = await apiClient.get<BusArrivalsResponseDto>(
    `/api/v1/buses/arrivals?${query.toString()}`,
    { signal, timeout: 10000 },
  );

  const normalized = normalizeBusArrivalsResponse(response.data);
  setCachedArrivals(cacheKey, normalized);
  return normalized;
}
