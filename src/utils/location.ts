import type { Coordinates } from '../types/place';

export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

export type GeoErrorCode = 'UNSUPPORTED' | 'PERMISSION_DENIED' | 'POSITION_UNAVAILABLE' | 'TIMEOUT';

export interface GeoErrorInfo {
  code: GeoErrorCode;
  message: string;
}

export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export function isSecureLocationContext(): boolean {
  return typeof window === 'undefined' ? true : Boolean(window.isSecureContext);
}

/**
 * DB 위도·경도 제약조건 DECIMAL(10, 7)에 맞춰 소수점 7자리로 정규화합니다.
 */
export function roundCoordinate(value: number): number {
  return Number(value.toFixed(7));
}

export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function mapGeolocationError(err: GeolocationPositionError): GeoErrorInfo {
  if (err.code === err.PERMISSION_DENIED) {
    return {
      code: 'PERMISSION_DENIED',
      message: '위치 권한이 꺼져 있어요. 설정에서 허용하거나 출발지를 직접 입력해 주세요.',
    };
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return {
      code: 'POSITION_UNAVAILABLE',
      message: '현재 위치를 확인하기 어려워요. 잠시 후 다시 시도해 주세요.',
    };
  }
  return {
    code: 'TIMEOUT',
    message: '위치 확인 시간이 초과되었어요. 다시 확인해 주세요.',
  };
}

export function getCurrentGeoPosition(options?: PositionOptions): Promise<GeoPosition> {
  return new Promise((resolve, reject) => {
    if (!isSecureLocationContext()) {
      reject({
        code: 'UNSUPPORTED',
        message: 'HTTPS 또는 localhost 환경에서만 현재 위치를 확인할 수 있어요.',
      } satisfies GeoErrorInfo);
      return;
    }

    if (!isGeolocationSupported()) {
      reject({
        code: 'UNSUPPORTED',
        message: '이 기기에서는 위치 확인을 지원하지 않아요.',
      } satisfies GeoErrorInfo);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: roundCoordinate(pos.coords.latitude),
          lng: roundCoordinate(pos.coords.longitude),
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
      },
      (err) => reject(mapGeolocationError(err)),
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 10000,
        ...options,
      },
    );
  });
}

export function watchGeoPosition(
  onSuccess: (position: GeoPosition) => void,
  onError: (error: GeoErrorInfo) => void,
  options?: PositionOptions,
): number | null {
  if (!isSecureLocationContext()) {
    onError({
      code: 'UNSUPPORTED',
      message: 'HTTPS 또는 localhost 환경에서만 실시간 위치를 추적할 수 있어요.',
    });
    return null;
  }

  if (!isGeolocationSupported()) {
    onError({
      code: 'UNSUPPORTED',
      message: '이 기기에서는 위치 추적을 지원하지 않아요.',
    });
    return null;
  }

  return navigator.geolocation.watchPosition(
    (pos) => {
      onSuccess({
        lat: roundCoordinate(pos.coords.latitude),
        lng: roundCoordinate(pos.coords.longitude),
        accuracy: pos.coords.accuracy,
        timestamp: pos.timestamp,
      });
    },
    (err) => onError(mapGeolocationError(err)),
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15000,
      ...options,
    },
  );
}

export function clearGeoWatch(watchId: number | null): void {
  if (watchId !== null && isGeolocationSupported()) {
    navigator.geolocation.clearWatch(watchId);
  }
}
