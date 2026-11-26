import { apiClient } from './client';
import type { ApiResponse } from '../types/api';
import type { Place } from '../types/place';
import type { RouteOption, ShelterSpot, TransportMode } from '../types/route';
import { getAppEnv } from '../utils/env';

export interface FetchRoutesParams {
  origin: Place;
  destination: Place;
  mode: TransportMode;
  signal?: AbortSignal;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

function buildWalkRoutes(destination: Place): RouteOption[] {
  const benchShelter: ShelterSpot = {
    id: 'shelter-bench-1',
    name: '야외 벤치',
    distanceMeters: 50,
    lat: destination.lat - 0.0005,
    lng: destination.lng - 0.0005,
  };

  const pavilionShelter: ShelterSpot = {
    id: 'shelter-pavilion-2',
    name: '소공원 그늘 쉼터',
    distanceMeters: 45,
    lat: destination.lat - 0.0008,
    lng: destination.lng - 0.0003,
  };

  const noStairsRoute: RouteOption = {
    id: 'walk-no-stairs',
    mode: 'walk',
    tag: 'no-stairs',
    title: '계단 피하는 길',
    summary: '약 15분 · 900m',
    description: '계단을 피해서 가요',
    totalMinutes: 15,
    distanceMeters: 900,
    walkMinutes: 15,
    shelterCount: 1,
    shelters: [benchShelter],
    steps: [
      {
        id: 'walk-1',
        kind: 'walk',
        headline: '100m 앞으로',
        instruction: '계속 걸어가세요',
        subText: '계단 피하는 길 안내 중',
        cardLabel: '쉼터 50m 이내 접근 알림',
        cardTitle: '야외 벤치 · 50m',
        cardSubText: '목적지까지 약 6분 남았어요',
        distanceMeters: 100,
        durationMinutes: 6,
        shelterNearby: benchShelter,
      },
      {
        id: 'walk-2',
        kind: 'final-walk',
        headline: '목적지까지 200m',
        instruction: '앞으로 걸어가세요',
        subText: '마지막 도보 구간 · 약 3분',
        cardLabel: '목적지',
        cardTitle: destination.name,
        cardSubText: destination.address,
        distanceMeters: 200,
        durationMinutes: 3,
      },
    ],
  };

  if (destination.id === 'gwanak-gu-office') {
    return [noStairsRoute];
  }

  const restRoute: RouteOption = {
    id: 'walk-rest-spots',
    mode: 'walk',
    tag: 'rest-spots',
    title: '쉬어가는 길',
    summary: '약 18분 · 1.0km',
    description: '쉬어갈 곳 2곳을 지나가요',
    totalMinutes: 18,
    distanceMeters: 1000,
    walkMinutes: 18,
    shelterCount: 2,
    shelters: [benchShelter, pavilionShelter],
    steps: [
      {
        id: 'walk-rest-1',
        kind: 'walk',
        headline: '120m 앞으로',
        instruction: '천천히 걸어가세요',
        subText: '쉬어가는 길 안내 중',
        cardLabel: '쉼터 50m 이내 접근 알림',
        cardTitle: '소공원 그늘 쉼터 · 45m',
        cardSubText: '잠시 앉아서 쉬어갈 수 있어요 · 약 10분 남음',
        distanceMeters: 120,
        durationMinutes: 10,
        shelterNearby: pavilionShelter,
      },
      {
        id: 'walk-rest-2',
        kind: 'final-walk',
        headline: '목적지까지 150m',
        instruction: '앞으로 걸어가세요',
        subText: '마지막 도보 구간 · 약 2분',
        cardLabel: '목적지',
        cardTitle: destination.name,
        cardSubText: destination.address,
        distanceMeters: 150,
        durationMinutes: 2,
      },
    ],
  };

  const mainRoadRoute: RouteOption = {
    id: 'walk-main-road',
    mode: 'walk',
    tag: 'main-road',
    title: '큰길 우선인 길',
    summary: '약 17분 · 1.0km',
    description: '큰길을 우선해서 가요',
    totalMinutes: 17,
    distanceMeters: 1000,
    walkMinutes: 17,
    shelterCount: 1,
    shelters: [benchShelter],
    steps: [
      {
        id: 'walk-main-1',
        kind: 'walk',
        headline: '150m 앞으로',
        instruction: '큰길을 따라 걸어가세요',
        subText: '큰길 우선인 길 안내 중',
        cardLabel: '쉼터 50m 이내 접근 알림',
        cardTitle: '야외 벤치 · 50m',
        cardSubText: '목적지까지 약 7분 남았어요',
        distanceMeters: 150,
        durationMinutes: 7,
        shelterNearby: benchShelter,
      },
      {
        id: 'walk-main-2',
        kind: 'final-walk',
        headline: '목적지까지 180m',
        instruction: '횡단보도를 건너 걸어가세요',
        subText: '마지막 도보 구간 · 약 3분',
        cardLabel: '목적지',
        cardTitle: destination.name,
        cardSubText: destination.address,
        distanceMeters: 180,
        durationMinutes: 3,
      },
    ],
  };

  return [noStairsRoute, restRoute, mainRoadRoute];
}

function buildTransitRoutes(destination: Place): RouteOption[] {
  const stopShelter: ShelterSpot = {
    id: 'shelter-stop-bench',
    name: '정류장 의자',
    distanceMeters: 50,
    lat: destination.lat - 0.001,
    lng: destination.lng - 0.001,
  };

  const buildTransitSteps = (
    busNumber: string,
    includeTransfer: boolean,
  ): RouteOption['steps'] => {
    const steps: RouteOption['steps'] = [
      {
        id: 'transit-1',
        kind: 'to-stop',
        headline: '정류장까지 100m',
        instruction: '정류장으로 걸어가세요',
        subText: `다음 · ${busNumber}번 탑승`,
        cardLabel: '탈 버스',
        cardTitle: `${busNumber}번 · 시청 방면`,
        cardSubText: '정류장까지 약 2분',
        actionLabel: '정류장에 도착했어요',
        distanceMeters: 100,
        durationMinutes: 2,
        busNumber,
        shelterNearby: stopShelter,
      },
      {
        id: 'transit-2',
        kind: 'boarding',
        headline: `${busNumber}번 버스`,
        instruction: '이 버스를 타세요',
        subText: '시청역 정류장 · 2번 승강장',
        cardLabel: '가는 방향',
        cardTitle: '시청 방면',
        cardSubText: '내릴 곳 · 시청 앞',
        actionLabel: '탔어요',
        busNumber,
        stopName: '시청역 정류장',
      },
      {
        id: 'transit-3',
        kind: 'riding',
        headline: `${busNumber}번 버스`,
        instruction: '시청 앞에서 내리세요',
        subText: '3정거장 남았어요',
        cardLabel: '하차 안내',
        cardTitle: '내린 뒤 4분 걸어요',
        cardSubText: `목적지 · ${destination.name}`,
        actionLabel: '내렸어요',
        busNumber,
        remainingStops: 3,
      },
    ];

    if (includeTransfer) {
      steps.push(
        {
          id: 'transit-4',
          kind: 'transfer',
          headline: '버스를 갈아타요',
          instruction: '앞으로 100m 걸어요',
          subText: '다음 · 172번 탑승',
          cardLabel: '다음에 탈 버스',
          cardTitle: '172번 · 시청 방면',
          cardSubText: '정류장까지 걸어서 약 2분',
          actionLabel: '정류장에 도착했어요',
          distanceMeters: 100,
          durationMinutes: 2,
          busNumber: '172',
          shelterNearby: stopShelter,
        },
        {
          id: 'transit-5',
          kind: 'boarding',
          headline: '172번 버스',
          instruction: '이 버스를 타세요',
          subText: '환승 정류장 · 1번 승강장',
          cardLabel: '가는 방향',
          cardTitle: `${destination.name} 방면`,
          cardSubText: `내릴 곳 · ${destination.name} 앞`,
          actionLabel: '탔어요',
          busNumber: '172',
        },
        {
          id: 'transit-6',
          kind: 'riding',
          headline: '172번 버스',
          instruction: `${destination.name} 앞에서 내리세요`,
          subText: '2정거장 남았어요',
          cardLabel: '하차 안내',
          cardTitle: '내린 뒤 3분 걸어요',
          cardSubText: `목적지 · ${destination.name}`,
          actionLabel: '내렸어요',
          busNumber: '172',
          remainingStops: 2,
        },
      );
    }

    steps.push({
      id: 'transit-final-walk',
      kind: 'final-walk',
      headline: '목적지까지 200m',
      instruction: '앞으로 걸어가세요',
      subText: '마지막 도보 구간 · 약 4분',
      cardLabel: '목적지',
      cardTitle: destination.name,
      cardSubText: destination.address,
      distanceMeters: 200,
      durationMinutes: 4,
      shelterNearby: stopShelter,
    });

    return steps;
  };

  return [
    {
      id: 'transit-no-stairs',
      mode: 'transit',
      tag: 'no-stairs',
      title: '계단 피하는 길',
      summary: '총 32분',
      description: '걷기 8분 · 환승 1회',
      totalMinutes: 32,
      walkMinutes: 8,
      transferCount: 1,
      shelterCount: 2,
      shelters: [stopShelter],
      steps: buildTransitSteps('7016', true),
    },
    {
      id: 'transit-rest-spots',
      mode: 'transit',
      tag: 'rest-spots',
      title: '쉬어가는 길',
      summary: '총 38분',
      description: '걷기 12분 · 환승 0회',
      totalMinutes: 38,
      walkMinutes: 12,
      transferCount: 0,
      shelterCount: 3,
      shelters: [stopShelter],
      steps: buildTransitSteps('7016', false),
    },
    {
      id: 'transit-main-road',
      mode: 'transit',
      tag: 'main-road',
      title: '큰길 우선인 길',
      summary: '총 35분',
      description: '걷기 10분 · 환승 1회',
      totalMinutes: 35,
      walkMinutes: 10,
      transferCount: 1,
      shelterCount: 1,
      shelters: [stopShelter],
      steps: buildTransitSteps('402', true),
    },
  ];
}

export async function fetchRoutes({
  origin,
  destination,
  mode,
  signal,
}: FetchRoutesParams): Promise<RouteOption[]> {
  const { useMockApi } = getAppEnv();

  if (!useMockApi) {
    const response = await apiClient.get<ApiResponse<RouteOption[]>>('/routes', {
      params: {
        originLat: origin.lat,
        originLng: origin.lng,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        mode,
      },
      signal,
    });
    return response.data.data;
  }

  await delay(550, signal);

  if (mode === 'transit') {
    return buildTransitRoutes(destination);
  }
  return buildWalkRoutes(destination);
}
