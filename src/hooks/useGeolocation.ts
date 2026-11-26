import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearGeoWatch,
  getCurrentGeoPosition,
  watchGeoPosition,
  type GeoErrorInfo,
  type GeoPosition,
} from '../utils/location';
import { logger } from '../utils/logger';

export type GeolocationStatus = 'idle' | 'locating' | 'active' | 'lost' | 'error';

interface UseGeolocationOptions {
  watch?: boolean;
  staleTimeoutMs?: number;
}

export function useGeolocation(options: UseGeolocationOptions = {}) {
  const { watch = false, staleTimeoutMs = 30000 } = options;

  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [error, setError] = useState<GeoErrorInfo | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const staleTimerRef = useRef<number | null>(null);

  const clearStaleTimer = useCallback(() => {
    if (staleTimerRef.current !== null) {
      window.clearTimeout(staleTimerRef.current);
      staleTimerRef.current = null;
    }
  }, []);

  const armStaleTimer = useCallback(() => {
    clearStaleTimer();
    staleTimerRef.current = window.setTimeout(() => {
      setStatus((prev) => (prev === 'active' ? 'lost' : prev));
      logger.warn('GPS 수신이 일정 시간 동안 갱신되지 않았습니다.');
    }, staleTimeoutMs);
  }, [clearStaleTimer, staleTimeoutMs]);

  const stopTracking = useCallback(() => {
    clearGeoWatch(watchIdRef.current);
    watchIdRef.current = null;
    clearStaleTimer();
  }, [clearStaleTimer]);

  const requestCurrentPosition = useCallback(async (): Promise<GeoPosition | null> => {
    setStatus('locating');
    setError(null);
    try {
      const pos = await getCurrentGeoPosition();
      setPosition(pos);
      setStatus('active');
      logger.ok('현재 위치 1회 측정 성공', pos);
      return pos;
    } catch (err) {
      const geoErr = err as GeoErrorInfo;
      setError(geoErr);
      setStatus('error');
      logger.error('현재 위치 측정 실패', geoErr);
      return null;
    }
  }, []);

  const startTracking = useCallback(() => {
    stopTracking();
    setStatus('locating');
    setError(null);

    watchIdRef.current = watchGeoPosition(
      (pos) => {
        setPosition(pos);
        setError(null);
        setStatus('active');
        armStaleTimer();
      },
      (geoErr) => {
        setError(geoErr);
        setStatus('lost');
        clearStaleTimer();
        logger.warn('실시간 GPS 수신 오류', geoErr);
      },
    );
  }, [armStaleTimer, clearStaleTimer, stopTracking]);

  useEffect(() => {
    if (!watch) return;
    const id = window.setTimeout(() => {
      startTracking();
    }, 0);
    return () => {
      window.clearTimeout(id);
      stopTracking();
    };
  }, [startTracking, stopTracking, watch]);

  return {
    position,
    status,
    error,
    requestCurrentPosition,
    startTracking,
    stopTracking,
  };
}
