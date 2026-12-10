import axios from 'axios';
import type { RoutePathPointDto, RouteShelterDto } from '../types/route';
import { getAppEnv } from '../utils/env';
import { haversineMeters, roundCoordinate } from '../utils/location';
import { logger } from '../utils/logger';

/**
 * 서울시 주요 도심·생활권 공공 쉼터/야외 벤치 실제 좌표 폴백 데이터
 * (서울시 열린데이터광장 인증키 미설정 또는 브라우저 HTTP/CORS 제약 시 사용)
 */
const FALLBACK_SEOUL_SHELTERS: RouteShelterDto[] = [
  {
    id: 1001,
    shelterType: 'BENCH',
    name: '서울광장 야외 벤치',
    district: '중구',
    address: '서울 중구 세종대로 110 서울광장',
    latitude: 37.5657891,
    longitude: 126.9779852,
    operatingHours: '상시 개방',
  },
  {
    id: 1002,
    shelterType: 'SHADE',
    name: '덕수궁 돌담길 그늘 쉼터',
    district: '중구',
    address: '서울 중구 덕수궁길 15 인근',
    latitude: 37.5653412,
    longitude: 126.9752145,
    operatingHours: '상시 개방',
  },
  {
    id: 1003,
    shelterType: 'BENCH',
    name: '청계광장 휴식 벤치',
    district: '종로구',
    address: '서울 종로구 서린동 14-1 청계광장',
    latitude: 37.5690814,
    longitude: 126.9776123,
    operatingHours: '상시 개방',
  },
  {
    id: 1004,
    shelterType: 'COOLING_CENTER',
    name: '태평로 주민 쉼터',
    district: '중구',
    address: '서울 중구 태평로2가 310',
    latitude: 37.5628451,
    longitude: 126.9765412,
    operatingHours: '09:00~18:00',
  },
  {
    id: 1005,
    shelterType: 'BENCH',
    name: '시청역 4번 출구 앞 벤치',
    district: '중구',
    address: '서울 중구 세종대로 101',
    latitude: 37.565715,
    longitude: 126.977088,
    operatingHours: '상시 개방',
  },
  {
    id: 1006,
    shelterType: 'SHADE',
    name: '광화문광장 놀이마당 쉼터',
    district: '종로구',
    address: '서울 종로구 세종대로 172',
    latitude: 37.5724156,
    longitude: 126.9768912,
    operatingHours: '상시 개방',
  },
  {
    id: 1007,
    shelterType: 'BENCH',
    name: '서울역 광장 쉼터 벤치',
    district: '용산구',
    address: '서울 용산구 한강대로 405',
    latitude: 37.5553214,
    longitude: 126.9712845,
    operatingHours: '상시 개방',
  },
  {
    id: 1008,
    shelterType: 'SHADE',
    name: '숭례문 광장 그늘 쉼터',
    district: '중구',
    address: '서울 중구 세종대로 40',
    latitude: 37.5599812,
    longitude: 126.9753142,
    operatingHours: '상시 개방',
  },
  {
    id: 1009,
    shelterType: 'COOLING_CENTER',
    name: '종로노인종합복지관 무더위쉼터',
    district: '종로구',
    address: '서울 종로구 율곡로19길 17-8',
    latitude: 37.577294,
    longitude: 127.005612,
    operatingHours: '09:00~18:00',
  },
  {
    id: 1010,
    shelterType: 'BENCH',
    name: '서울대학교병원 정원 벤치',
    district: '종로구',
    address: '서울 종로구 대학로 101',
    latitude: 37.5792412,
    longitude: 126.9983142,
    operatingHours: '상시 개방',
  },
  {
    id: 1011,
    shelterType: 'SHADE',
    name: '명동성당 앞 소공원 쉼터',
    district: '중구',
    address: '서울 중구 명동길 74',
    latitude: 37.5634125,
    longitude: 126.9869142,
    operatingHours: '상시 개방',
  },
  {
    id: 1012,
    shelterType: 'COOLING_CENTER',
    name: '관악구청 광장 무더위쉼터',
    district: '관악구',
    address: '서울 관악구 관악로 145',
    latitude: 37.4783124,
    longitude: 126.9516842,
    operatingHours: '09:00~18:00',
  },
  {
    id: 1013,
    shelterType: 'BENCH',
    name: '경복궁 남측 보행로 벤치',
    district: '종로구',
    address: '서울 종로구 사직로 161',
    latitude: 37.5761245,
    longitude: 126.9768914,
    operatingHours: '상시 개방',
  },
  {
    id: 1014,
    shelterType: 'COOLING_CENTER',
    name: '종로구청 민원실 쉼터',
    district: '종로구',
    address: '서울 종로구 종로1길 36',
    latitude: 37.573468,
    longitude: 126.978984,
    operatingHours: '09:00~18:00',
  },
];

interface SeoulCoolingShelterRow {
  R_SEQ_NO?: string | number;
  R_AREA_NM?: string;
  R_DETL_ADD?: string;
  LOTNO_ADDR?: string;
  LA?: string | number;
  LO?: string | number;
  DTL_POSITION?: string;
  USE_PRNB?: string | number;
}

interface SeoulCoolingShelterResponse {
  TbGtnCwP?: {
    row?: SeoulCoolingShelterRow[];
  };
}

let cachedPublicShelters: RouteShelterDto[] | null = null;
let inflightLoad: Promise<RouteShelterDto[]> | null = null;

function parseDistrict(address: string): string | null {
  const match = address.match(/([가-힣]+구)/);
  return match ? match[1] : null;
}

async function fetchSeoulOpenDataShelters(
  apiKey: string,
  signal?: AbortSignal,
): Promise<RouteShelterDto[]> {
  const url = `https://openapi.seoul.go.kr:8088/${encodeURIComponent(apiKey)}/json/TbGtnCwP/1/500/`;
  const response = await axios.get<SeoulCoolingShelterResponse>(url, {
    timeout: 6000,
    signal,
  });

  const rows = response.data?.TbGtnCwP?.row;
  if (!Array.isArray(rows) || rows.length === 0) {
    return [];
  }

  const parsed: RouteShelterDto[] = [];
  rows.forEach((row, idx) => {
    const lat = Number(row.LA);
    const lng = Number(row.LO);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 33 || lat > 43 || lng < 124 || lng > 132) {
      return;
    }

    const address = (row.R_DETL_ADD || row.LOTNO_ADDR || '').trim();
    const name = (row.R_AREA_NM || '서울시 무더위쉼터').trim();
    const seq = Number(row.R_SEQ_NO);

    parsed.push({
      id: Number.isFinite(seq) && seq > 0 ? seq : 50000 + idx,
      shelterType: 'COOLING_CENTER',
      name,
      district: parseDistrict(address),
      address: address || null,
      latitude: roundCoordinate(lat),
      longitude: roundCoordinate(lng),
      operatingHours: '운영시간 현장 확인',
    });
  });

  return parsed;
}

export async function loadPublicShelters(signal?: AbortSignal): Promise<RouteShelterDto[]> {
  if (cachedPublicShelters) {
    return cachedPublicShelters;
  }

  const { seoulOpenApiKey } = getAppEnv();
  if (!seoulOpenApiKey) {
    cachedPublicShelters = FALLBACK_SEOUL_SHELTERS;
    return cachedPublicShelters;
  }

  if (!inflightLoad) {
    inflightLoad = fetchSeoulOpenDataShelters(seoulOpenApiKey, signal)
      .then((liveShelters) => {
        if (liveShelters.length > 0) {
          logger.ok(`서울시 공공데이터 쉼터 ${liveShelters.length}건 로드 완료`);
          cachedPublicShelters = [...liveShelters, ...FALLBACK_SEOUL_SHELTERS];
        } else {
          logger.warn('서울시 공공데이터 응답이 비어 있어 내장 쉼터 데이터를 사용합니다.');
          cachedPublicShelters = FALLBACK_SEOUL_SHELTERS;
        }
        return cachedPublicShelters;
      })
      .catch((err) => {
        logger.warn('서울시 공공데이터 조회 실패(내장 서울시 쉼터 데이터로 폴백)', err);
        cachedPublicShelters = FALLBACK_SEOUL_SHELTERS;
        return cachedPublicShelters;
      })
      .finally(() => {
        inflightLoad = null;
      });
  }

  return inflightLoad;
}

function samplePathPoints(path: RoutePathPointDto[], maxSamples = 30): RoutePathPointDto[] {
  if (path.length <= maxSamples) return path;
  const step = Math.max(1, Math.floor(path.length / maxSamples));
  const sampled: RoutePathPointDto[] = [];
  for (let i = 0; i < path.length; i += step) {
    sampled.push(path[i]);
  }
  const last = path[path.length - 1];
  if (sampled[sampled.length - 1] !== last) {
    sampled.push(last);
  }
  return sampled;
}

export async function findSheltersAlongPath(
  path: RoutePathPointDto[],
  maxDistanceMeters = 150,
  signal?: AbortSignal,
): Promise<RouteShelterDto[]> {
  if (!path || path.length === 0) return [];

  const allShelters = await loadPublicShelters(signal);
  const samples = samplePathPoints(path);

  const scored: Array<{ shelter: RouteShelterDto; minDist: number }> = [];

  for (const shelter of allShelters) {
    const shelterCoord = {
      lat: shelter.lat ?? shelter.latitude ?? 0,
      lng: shelter.lng ?? shelter.longitude ?? 0,
    };
    let minDist = Infinity;

    for (const pt of samples) {
      const dist = haversineMeters(pt, shelterCoord);
      if (dist < minDist) {
        minDist = dist;
      }
      if (minDist <= 20) break;
    }

    if (minDist <= maxDistanceMeters) {
      scored.push({ shelter, minDist });
    }
  }

  scored.sort((a, b) => a.minDist - b.minDist);
  return scored.slice(0, 6).map((item) => item.shelter);
}
