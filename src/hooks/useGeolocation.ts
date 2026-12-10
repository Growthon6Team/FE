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
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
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

  const startTracking = useCallback(
    (silent = false) => {
      stopTracking();
      if (!silent) {
        setStatus('locating');
      }
      setError(null);

      watchIdRef.current = watchGeoPosition(
        (pos) => {
          setPosition(pos);
          setError(null);
          setStatus('active');
          armStaleTimer();
        },
        (geoErr) => {
          // 다른 앱 전환·통화 중 백그라운드에서 발생한 일시적 타임아웃/수신 오류는 무시
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
            clearStaleTimer();
            return;
          }
          setError(geoErr);
          setStatus('lost');
          clearStaleTimer();
          logger.warn('실시간 GPS 수신 오류', geoErr);
        },
      );
    },
    [armStaleTimer, clearStaleTimer, stopTracking],
  );

  useEffect(() => {
    if (!watch) return;
    const id = window.setTimeout(() => {
      startTracking();
    }, 0);

    // 다른 창/앱 전환 또는 전화 통화 후 복귀 시 GPS 감시 자동 재개
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearStaleTimer();
        return;
      }
      logger.info('화면 복귀 감지: GPS 위치 추적을 재개합니다.');
      startTracking(true);
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        logger.info('브라우저 캐시 복귀 감지: GPS 위치 추적을 재개합니다.');
        startTracking(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      stopTracking();
    };
  }, [clearStaleTimer, startTracking, stopTracking, watch]);

  return {
    position,
    status,
    error,
    requestCurrentPosition,
    startTracking,
    stopTracking,
  };
}
