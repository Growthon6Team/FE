import axios from 'axios';
import { apiClient, createApiError, normalizeAxiosError } from './client';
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

const CAPITAL_AREA_ADDRESS_PATTERN =
  /^(?:서울(?:특별시|시)?|경기(?:도)?|인천(?:광역시|시)?)(?:\s|$)/;

const NON_CAPITAL_AREA_ADDRESS_PATTERN =
  /^(?:부산|대구|광주|대전|울산|세종|강원|충북|충청북도|충남|충청남도|전북|전라북도|전남|전라남도|경북|경상북도|경남|경상남도|제주)/;

/**
 * 수도권(서울·경기·인천) 지역 장소인지 판별합니다.
 */
export function isCapitalAreaPlace(place: Pick<Place, 'address' | 'lat' | 'lng'>): boolean {
  const address = (place.address ?? '').trim();
  if (address) {
    if (CAPITAL_AREA_ADDRESS_PATTERN.test(address)) return true;
    if (NON_CAPITAL_AREA_ADDRESS_PATTERN.test(address)) return false;
  }

  // 주소에 시/도 정보가 없는 예외 응답은 수도권 위경도 범위로 보조 판별
  return (
    Number.isFinite(place.lat) &&
    Number.isFinite(place.lng) &&
    place.lat >= 36.88 &&
    place.lat <= 38.3 &&
    place.lng >= 126.3 &&
    place.lng <= 127.86
  );
}

export function filterCapitalAreaPlaces(places: Place[]): Place[] {
  return places.filter(isCapitalAreaPlace);
}

interface TmapPoiNewAddress {
  fullAddressRoad?: string;
}

interface TmapPoiItem {
  id?: string;
  pkey?: string;
  name?: string;
  frontLat?: string;
  frontLon?: string;
  noorLat?: string;
  noorLon?: string;
  upperAddrName?: string;
  middleAddrName?: string;
  lowerAddrName?: string;
  detailAddrName?: string;
  firstNo?: string;
  secondNo?: string;
  roadName?: string;
  firstBuildNo?: string;
  secondBuildNo?: string;
  newAddressList?: {
    newAddress?: TmapPoiNewAddress[];
  };
}

interface TmapPoiSearchResponse {
  searchPoiInfo?: {
    pois?: {
      poi?: TmapPoiItem[];
    };
  };
}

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
  const lat = typeof dto.lat === 'number' ? dto.lat : (dto.latitude ?? 0);
  const lng = typeof dto.lng === 'number' ? dto.lng : (dto.longitude ?? 0);
  return {
    id: String(dto.kakaoPlaceId),
    name: dto.placeName,
    address: dto.address,
    lat,
    lng,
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

function formatTmapPoiAddress(poi: TmapPoiItem): string {
  const roadFull = poi.newAddressList?.newAddress?.[0]?.fullAddressRoad?.trim();
  if (roadFull) return roadFull;

  const roadParts = [
    poi.upperAddrName,
    poi.middleAddrName,
    poi.roadName,
    poi.firstBuildNo && poi.secondBuildNo && poi.secondBuildNo !== '0'
      ? `${poi.firstBuildNo}-${poi.secondBuildNo}`
      : poi.firstBuildNo,
  ].filter(Boolean);
  if (poi.roadName && roadParts.length > 0) {
    return roadParts.join(' ').trim();
  }

  const jibunParts = [
    poi.upperAddrName,
    poi.middleAddrName,
    poi.lowerAddrName,
    poi.detailAddrName,
    poi.firstNo && poi.secondNo && poi.secondNo !== '0'
      ? `${poi.firstNo}-${poi.secondNo}`
      : poi.firstNo,
  ].filter(Boolean);
  return jibunParts.join(' ').trim() || '주소 정보 없음';
}

async function searchPlacesWithTmap(
  query: string,
  tmapAppKey: string,
  coords?: Coordinates,
  signal?: AbortSignal,
): Promise<Place[]> {
  try {
    const params: Record<string, string | number> = {
      version: 1,
      searchKeyword: query,
      count: MAX_RESULTS,
      resCoordType: 'WGS84GEO',
      reqCoordType: 'WGS84GEO',
      searchtypCd: 'A',
    };

    if (coords) {
      params.centerLat = roundCoordinate(coords.lat);
      params.centerLon = roundCoordinate(coords.lng);
    }

    const response = await axios.get<TmapPoiSearchResponse>(
      'https://apis.openapi.sk.com/tmap/pois',
      {
        headers: {
          appKey: tmapAppKey,
          Accept: 'application/json',
        },
        params,
        timeout: 10000,
        signal,
      },
    );

    if (response.status === 204) {
      return [];
    }

    const pois = response.data?.searchPoiInfo?.pois?.poi;
    if (!Array.isArray(pois) || pois.length === 0) {
      return [];
    }

    const candidates: PlaceCandidateDto[] = [];
    pois.forEach((poi, idx) => {
      const lat = Number(poi.frontLat || poi.noorLat);
      const lng = Number(poi.frontLon || poi.noorLon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0) {
        return;
      }

      candidates.push({
        kakaoPlaceId: String(poi.id || poi.pkey || `tmap-${idx}`),
        placeName: (poi.name || query).trim(),
        address: formatTmapPoiAddress(poi),
        latitude: roundCoordinate(lat),
        longitude: roundCoordinate(lng),
      });
    });

    return candidates.map(mapPlaceCandidateDto);
  } catch (err) {
    if (axios.isCancel(err)) throw err;
    if (axios.isAxiosError(err) && err.response?.status === 204) {
      return [];
    }
    throw normalizeAxiosError(err);
  }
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
    matched.sort((a, b) => {
      const aLat = a.lat ?? a.latitude ?? 0;
      const aLng = a.lng ?? a.longitude ?? 0;
      const bLat = b.lat ?? b.latitude ?? 0;
      const bLng = b.lng ?? b.longitude ?? 0;
      return haversineMeters(ref, { lat: aLat, lng: aLng }) - haversineMeters(ref, { lat: bLat, lng: bLng });
    });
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
  const coords = hasCoords ? { lat: lat!, lng: lng! } : undefined;
  const { apiMode, tmapAppKey } = getAppEnv();

  if (apiMode === 'direct' && tmapAppKey) {
    const places = await searchPlacesWithTmap(trimmed, tmapAppKey, coords, signal);
    return filterCapitalAreaPlaces(places);
  }

  if (apiMode === 'backend') {
    // BE KakaoLocalClient가 lat/lng 전달 시 sort=distance를 적용해 먼 지명(예: 서울역)이
    // 현재 위치 주변 역/장소로 밀리는 문제가 있어, 정확도순 검색을 위해 query만 전달합니다.
    const response = await apiClient.get<PlaceSearchResponseDto>('/api/v1/places/search', {
      params: { query: trimmed },
      signal,
    });

    const candidates = Array.isArray(response.data?.candidates) ? response.data.candidates : [];
    return filterCapitalAreaPlaces(candidates.map(mapPlaceCandidateDto));
  }

  await delay(500, signal);

  const mockResponse: PlaceSearchResponseDto = {
    candidates: findMockPlaceCandidates(trimmed, coords),
  };
  return filterCapitalAreaPlaces(mockResponse.candidates.map(mapPlaceCandidateDto));
}
