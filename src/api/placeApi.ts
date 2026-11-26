import { apiClient } from './client';
import type { ApiResponse } from '../types/api';
import type { Place } from '../types/place';
import { getAppEnv } from '../utils/env';

const MOCK_PLACES: Place[] = [
  {
    id: 'seoul-city-hall',
    name: '서울시청',
    address: '서울 중구 세종대로 110',
    lat: 37.566535,
    lng: 126.977969,
  },
  {
    id: 'seoul-city-hall-seosomun',
    name: '서울시청 서소문청사',
    address: '서울 중구 덕수궁길 15',
    lat: 37.564455,
    lng: 126.975672,
  },
  {
    id: 'city-hall-station-exit-4',
    name: '시청역 4번 출구',
    address: '서울 중구 세종대로',
    lat: 37.565715,
    lng: 126.977088,
  },
  {
    id: 'gwanak-gu-office',
    name: '관악구청',
    address: '서울 관악구 관악로 145',
    lat: 37.478154,
    lng: 126.951484,
  },
  {
    id: 'seoul-station',
    name: '서울역',
    address: '서울 용산구 한강대로 405',
    lat: 37.554678,
    lng: 126.970606,
  },
  {
    id: 'snuh-hospital',
    name: '서울대학교병원',
    address: '서울 종로구 대학로 101',
    lat: 37.579617,
    lng: 126.998992,
  },
  {
    id: 'jongno-gu-office',
    name: '종로구청',
    address: '서울 종로구 종로1길 36',
    lat: 37.573468,
    lng: 126.978984,
  },
  {
    id: 'gyeongbokgung',
    name: '경복궁',
    address: '서울 종로구 사직로 161',
    lat: 37.579617,
    lng: 126.977041,
  },
  {
    id: 'myeongdong-cathedral',
    name: '명동성당',
    address: '서울 중구 명동길 74',
    lat: 37.563274,
    lng: 126.987325,
  },
  {
    id: 'senior-welfare-center',
    name: '종로노인종합복지관',
    address: '서울 종로구 율곡로19길 17-8',
    lat: 37.577294,
    lng: 127.005612,
  },
];

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const { useMockApi } = getAppEnv();
  if (!useMockApi) {
    const response = await apiClient.get<ApiResponse<Place[]>>('/places/search', {
      params: { query: trimmed },
      signal,
    });
    return response.data.data;
  }

  await delay(500, signal);

  const normalized = trimmed.toLowerCase();
  return MOCK_PLACES.filter(
    (place) =>
      place.name.toLowerCase().includes(normalized) ||
      place.address.toLowerCase().includes(normalized),
  );
}
