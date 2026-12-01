import { apiClient, createApiError } from './client';
import type {
  Coordinates,
  Place,
  PlaceCandidateDto,
  PlaceSearchResponseDto,
} from '../types/place';
import { getAppEnv } from '../utils/env';
import { haversineMeters, roundCoordinate } from '../utils/location';

const MAX_QUERY_LENGTH = 100;
const MAX_RESULTS = 10;

export const MOCK_PLACE_CANDIDATES: PlaceCandidateDto[] = [
  {
    kakaoPlaceId: '11112222',
    placeName: '서울시청',
    address: '서울 중구 세종대로 110',
    latitude: 37.5662952,
    longitude: 126.9779451,
  },
  {
    kakaoPlaceId: '11113333',
    placeName: '서울시청 서소문청사',
    address: '서울 중구 덕수궁길 15',
    latitude: 37.564422,
    longitude: 126.975678,
  },
  {
    kakaoPlaceId: '11114444',
    placeName: '시청역 4번 출구',
    address: '서울 중구 세종대로',
    latitude: 37.565715,
    longitude: 126.977088,
  },
  {
    kakaoPlaceId: '11115555',
    placeName: '관악구청',
    address: '서울 관악구 관악로 145',
    latitude: 37.478154,
    longitude: 126.951484,
  },
  {
    kakaoPlaceId: '11116666',
    placeName: '서울역',
    address: '서울 용산구 한강대로 405',
    latitude: 37.554678,
    longitude: 126.970606,
  },
  {
    kakaoPlaceId: '11117777',
    placeName: '서울대학교병원',
    address: '서울 종로구 대학로 101',
    latitude: 37.579617,
    longitude: 126.998992,
  },
  {
    kakaoPlaceId: '11118888',
    placeName: '종로구청',
    address: '서울 종로구 종로1길 36',
    latitude: 37.573468,
    longitude: 126.978984,
  },
  {
    kakaoPlaceId: '11119999',
    placeName: '경복궁',
    address: '서울 종로구 사직로 161',
    latitude: 37.579617,
    longitude: 126.977041,
  },
  {
    kakaoPlaceId: '11120000',
    placeName: '명동성당',
    address: '서울 중구 명동길 74',
    latitude: 37.563274,
    longitude: 126.987325,
  },
  {
    kakaoPlaceId: '11121111',
    placeName: '종로노인종합복지관',
    address: '서울 종로구 율곡로19길 17-8',
    latitude: 37.577294,
    longitude: 127.005612,
  },
];

export interface SearchPlacesOptions {
  lat?: number;
  lng?: number;
  signal?: AbortSignal;
}

export function mapPlaceCandidateDto(dto: PlaceCandidateDto): Place {
  return {
    id: String(dto.kakaoPlaceId),
    name: dto.placeName,
    address: dto.address,
    lat: dto.latitude,
    lng: dto.longitude,
  };
}

function isValidCoordinatePair(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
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

export function findMockPlaceCandidates(
  query: string,
  coords?: Partial<Coordinates>,
): PlaceCandidateDto[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const matched = MOCK_PLACE_CANDIDATES.filter(
    (place) =>
      place.placeName.toLowerCase().includes(normalized) ||
      place.address.toLowerCase().includes(normalized),
  );

  if (isValidCoordinatePair(coords?.lat, coords?.lng)) {
    const ref: Coordinates = { lat: coords!.lat!, lng: coords!.lng! };
    matched.sort(
      (a, b) =>
        haversineMeters(ref, { lat: a.latitude, lng: a.longitude }) -
        haversineMeters(ref, { lat: b.latitude, lng: b.longitude }),
    );
  }

  return matched.slice(0, MAX_RESULTS);
}

export async function searchPlaces(
  query: string,
  options: SearchPlacesOptions = {},
): Promise<Place[]> {
  const { lat, lng, signal } = options;
  const trimmed = query.trim();

  if (!trimmed || trimmed.length > MAX_QUERY_LENGTH) {
    throw createApiError(
      'INVALID_REQUEST',
      '장소 이름이나 주소를 1~100자로 입력해 주세요.',
      400,
    );
  }

  const hasCoords = isValidCoordinatePair(lat, lng);
  const { useMockApi } = getAppEnv();

  if (!useMockApi) {
    const params: Record<string, string | number> = { query: trimmed };
    if (hasCoords) {
      params.lat = roundCoordinate(lat!);
      params.lng = roundCoordinate(lng!);
    }

    const response = await apiClient.get<PlaceSearchResponseDto>('/api/v1/places/search', {
      params,
      signal,
    });

    const candidates = Array.isArray(response.data?.candidates) ? response.data.candidates : [];
    return candidates.map(mapPlaceCandidateDto);
  }

  await delay(500, signal);

  const mockResponse: PlaceSearchResponseDto = {
    candidates: findMockPlaceCandidates(trimmed, hasCoords ? { lat, lng } : undefined),
  };
  return mockResponse.candidates.map(mapPlaceCandidateDto);
}
