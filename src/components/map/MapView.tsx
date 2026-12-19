import { memo, useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Coordinates } from '../../types/place';
import type { RouteLegDto, ShelterSpot, TransportMode } from '../../types/route';
import { getAppEnv } from '../../utils/env';
import { logger } from '../../utils/logger';
import {
  TMAP_MARKER_ICONS,
  waitForTmapV2,
  type TmapMapInstance,
  type TmapMarkerInstance,
  type TmapPolylineInstance,
} from '../../utils/tmap';
import * as S from './MapView.styles';

interface MapViewProps {
  mode?: TransportMode;
  originCoords?: Coordinates | null;
  destinationCoords?: Coordinates | null;
  destinationName?: string;
  originLabel?: string;
  legs?: RouteLegDto[];
  shelters?: ShelterSpot[];
  shelter?: ShelterSpot | null;
  busStopLabel?: string;
  arrived?: boolean;
  height?: number;
  minHeight?: number;
}

const DEFAULT_CENTER: Coordinates = {
  lat: 37.5662952,
  lng: 126.9779451,
};

const SHOW_RECENTER_BUTTON = false;
const MIN_TMAP_ZOOM = 10;
const MAX_TMAP_ZOOM = 19;
const MIN_SVG_ZOOM = 0.8;
const MAX_SVG_ZOOM = 2.0;
const TRACK_DOT_COUNT = 6;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function tmapZoomToRatio(zoom: number): number {
  return clamp((zoom - MIN_TMAP_ZOOM) / (MAX_TMAP_ZOOM - MIN_TMAP_ZOOM), 0, 1);
}

function ratioToTmapZoom(ratio: number): number {
  return Math.round(MIN_TMAP_ZOOM + clamp(ratio, 0, 1) * (MAX_TMAP_ZOOM - MIN_TMAP_ZOOM));
}

function ratioToSvgZoom(ratio: number): number {
  return Number((MIN_SVG_ZOOM + clamp(ratio, 0, 1) * (MAX_SVG_ZOOM - MIN_SVG_ZOOM)).toFixed(2));
}

function MapView({
  mode = 'walk',
  originCoords,
  destinationCoords,
  destinationName = '목적지',
  originLabel = '현재 위치',
  legs,
  shelters,
  shelter,
  busStopLabel,
  arrived = false,
  height,
  minHeight = 360,
}: MapViewProps) {
  const { tmapAppKey } = getAppEnv();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<TmapMapInstance | null>(null);
  const overlaysRef = useRef<Array<TmapMarkerInstance | TmapPolylineInstance>>([]);
  const currentMarkerRef = useRef<TmapMarkerInstance | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const lastAppliedTmapZoomRef = useRef<number>(arrived ? 17 : 16);

  const [sdkState, setSdkState] = useState<'idle' | 'ready' | 'fallback'>(() =>
    tmapAppKey ? 'idle' : 'fallback',
  );
  const [zoomRatio, setZoomRatio] = useState<number>(() =>
    tmapAppKey ? tmapZoomToRatio(arrived ? 17 : 16) : 0.2,
  );
  const [isDragging, setIsDragging] = useState(false);

  const initialCenterRef = useRef<Coordinates>(
    arrived
      ? (destinationCoords ?? originCoords ?? DEFAULT_CENTER)
      : (originCoords ?? destinationCoords ?? DEFAULT_CENTER),
  );
  const originCoordsRef = useRef<Coordinates | null | undefined>(originCoords);

  useEffect(() => {
    originCoordsRef.current = originCoords;
  }, [originCoords]);

  // 1) TMAP Web SDK(JS V2) 초기화
  useEffect(() => {
    if (!tmapAppKey) return;

    let cancelled = false;

    void waitForTmapV2(4000).then((Tmapv2) => {
      if (cancelled) return;
      if (!Tmapv2 || !containerRef.current) {
        logger.warn('TMAP Web SDK를 불러오지 못해 미리보기 지도로 전환합니다.');
        setSdkState('fallback');
        return;
      }

      try {
        const center = initialCenterRef.current;
        const initialZoom = arrived ? 17 : 16;
        const map = new Tmapv2.Map(containerRef.current, {
          center: new Tmapv2.LatLng(center.lat, center.lng),
          width: '100%',
          height: height ? `${height}px` : '100%',
          zoom: initialZoom,
          zoomControl: false,
          scrollwheel: true,
        });
        mapRef.current = map;
        lastAppliedTmapZoomRef.current = initialZoom;
        setZoomRatio(tmapZoomToRatio(initialZoom));

        map.addListener?.('zoom_changed', () => {
          if (isDraggingRef.current) return;
          const currentZoom = map.getZoom?.();
          if (typeof currentZoom === 'number') {
            lastAppliedTmapZoomRef.current = currentZoom;
            setZoomRatio(tmapZoomToRatio(currentZoom));
          }
        });

        setSdkState('ready');
      } catch (err) {
        logger.error('TMAP 지도 초기화 실패', err);
        setSdkState('fallback');
      }
    });

    return () => {
      cancelled = true;
      overlaysRef.current.forEach((overlay) => overlay.setMap(null));
      overlaysRef.current = [];
      if (currentMarkerRef.current) {
        currentMarkerRef.current.setMap(null);
        currentMarkerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
    };
  }, [arrived, height, tmapAppKey]);

  // MapFrame 세로/가로 크기 변동 시 TMAP 캔버스도 100% 크기에 맞춰 갱신
  useEffect(() => {
    if (sdkState !== 'ready' || !frameRef.current || !mapRef.current) return;

    const frame = frameRef.current;
    let lastWidth = 0;
    let lastHeight = 0;

    const syncMapSize = () => {
      if (!mapRef.current) return;
      const nextWidth = Math.round(frame.clientWidth);
      const nextHeight = Math.round(frame.clientHeight);
      if (nextWidth <= 0 || nextHeight <= 0) return;
      if (nextWidth === lastWidth && nextHeight === lastHeight) return;

      lastWidth = nextWidth;
      lastHeight = nextHeight;
      try {
        mapRef.current.resize?.(nextWidth, nextHeight);
        window.dispatchEvent(new Event('resize'));
      } catch {
        // 일부 SDK 버전에서 resize 인자 미지원 시 무시
      }
    };

    const rafId = window.requestAnimationFrame(syncMapSize);

    if (typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(rafId);
    }

    const observer = new ResizeObserver(syncMapSize);
    observer.observe(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [sdkState]);

  // 2) 경로 폴리라인 · 목적지 · 정류장 · 쉼터 마커 렌더링
  useEffect(() => {
    if (sdkState !== 'ready' || !mapRef.current || !window.Tmapv2) return;

    const Tmapv2 = window.Tmapv2;
    const map = mapRef.current;

    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    overlaysRef.current = [];

    const bounds = new Tmapv2.LatLngBounds();
    let hasBoundsPoint = false;
    const addBound = (lat: number, lng: number) => {
      bounds.extend(new Tmapv2.LatLng(lat, lng));
      hasBoundsPoint = true;
    };

    if (!arrived && legs && legs.length > 0) {
      legs.forEach((leg) => {
        if (!leg.path || leg.path.length < 2) return;
        const path = leg.path.map((pt) => {
          addBound(pt.lat, pt.lng);
          return new Tmapv2.LatLng(pt.lat, pt.lng);
        });

        const isTransitLeg = leg.legType === 'BUS' || leg.legType === 'SUBWAY';
        const polyline = new Tmapv2.Polyline({
          path,
          strokeColor: isTransitLeg ? '#1f5fa8' : '#222222',
          strokeWeight: isTransitLeg ? 7 : 6,
          strokeOpacity: 0.92,
          strokeStyle: isTransitLeg ? 'dash' : 'solid',
          map,
        });
        overlaysRef.current.push(polyline);

        if (isTransitLeg && leg.path.length > 0) {
          const startPt = leg.path[0];
          const stopMarker = new Tmapv2.Marker({
            position: new Tmapv2.LatLng(startPt.lat, startPt.lng),
            map,
            icon: TMAP_MARKER_ICONS.stop,
            iconSize: new Tmapv2.Size(20, 20),
            title: leg.startStopName ?? leg.routeName ?? '정류장',
          });
          overlaysRef.current.push(stopMarker);
        }
      });
    } else if (!arrived && originCoordsRef.current && destinationCoords) {
      const startCoords = originCoordsRef.current;
      addBound(startCoords.lat, startCoords.lng);
      addBound(destinationCoords.lat, destinationCoords.lng);
      const fallbackLine = new Tmapv2.Polyline({
        path: [
          new Tmapv2.LatLng(startCoords.lat, startCoords.lng),
          new Tmapv2.LatLng(destinationCoords.lat, destinationCoords.lng),
        ],
        strokeColor: mode === 'transit' ? '#1f5fa8' : '#222222',
        strokeWeight: 5,
        strokeStyle: mode === 'transit' ? 'dash' : 'solid',
        map,
      });
      overlaysRef.current.push(fallbackLine);
    }

    const shelterList: ShelterSpot[] = [];
    const seenShelterIds = new Set<string>();
    (shelters ?? []).forEach((item) => {
      if (!seenShelterIds.has(item.id)) {
        seenShelterIds.add(item.id);
        shelterList.push(item);
      }
    });
    if (shelter && !seenShelterIds.has(shelter.id)) {
      shelterList.push(shelter);
    }

    if (!arrived) {
      shelterList.forEach((spot) => {
        addBound(spot.lat, spot.lng);
        const shelterMarker = new Tmapv2.Marker({
          position: new Tmapv2.LatLng(spot.lat, spot.lng),
          map,
          icon: TMAP_MARKER_ICONS.shelter,
          iconSize: new Tmapv2.Size(24, 24),
          title: `${spot.name} (${spot.distanceMeters}m)`,
        });
        overlaysRef.current.push(shelterMarker);
      });
    }

    if (destinationCoords) {
      addBound(destinationCoords.lat, destinationCoords.lng);
      const destMarker = new Tmapv2.Marker({
        position: new Tmapv2.LatLng(destinationCoords.lat, destinationCoords.lng),
        map,
        icon: TMAP_MARKER_ICONS.destination,
        iconSize: new Tmapv2.Size(30, 36),
        title: destinationName,
      });
      overlaysRef.current.push(destMarker);
    }

    let rafId: number | null = null;
    if (arrived && destinationCoords) {
      map.setCenter(new Tmapv2.LatLng(destinationCoords.lat, destinationCoords.lng));
      map.setZoom(17);
      lastAppliedTmapZoomRef.current = 17;
      rafId = window.requestAnimationFrame(() => setZoomRatio(tmapZoomToRatio(17)));
    } else if (hasBoundsPoint) {
      map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 });
      const fittedZoom = map.getZoom?.();
      if (typeof fittedZoom === 'number') {
        lastAppliedTmapZoomRef.current = fittedZoom;
        rafId = window.requestAnimationFrame(() => setZoomRatio(tmapZoomToRatio(fittedZoom)));
      }
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [arrived, destinationCoords, destinationName, legs, mode, sdkState, shelter, shelters]);

  // 3) 현재 GPS 위치 마커 실시간 갱신
  useEffect(() => {
    if (sdkState !== 'ready' || !mapRef.current || !window.Tmapv2) return;
    if (arrived || !originCoords) {
      if (currentMarkerRef.current) {
        currentMarkerRef.current.setMap(null);
        currentMarkerRef.current = null;
      }
      return;
    }

    const Tmapv2 = window.Tmapv2;
    const pos = new Tmapv2.LatLng(originCoords.lat, originCoords.lng);

    if (currentMarkerRef.current) {
      currentMarkerRef.current.setPosition(pos);
    } else {
      currentMarkerRef.current = new Tmapv2.Marker({
        position: pos,
        map: mapRef.current,
        icon: TMAP_MARKER_ICONS.current,
        iconSize: new Tmapv2.Size(28, 28),
        title: originLabel,
      });
    }
  }, [arrived, originCoords, originLabel, sdkState]);

  const handleRecenter = useCallback(() => {
    if (!mapRef.current || !window.Tmapv2) return;
    const target = arrived ? destinationCoords : (originCoords ?? destinationCoords);
    if (!target) return;
    mapRef.current.setCenter(new window.Tmapv2.LatLng(target.lat, target.lng));
    mapRef.current.setZoom(17);
    lastAppliedTmapZoomRef.current = 17;
    setZoomRatio(tmapZoomToRatio(17));
  }, [arrived, destinationCoords, originCoords]);

  const applyZoomRatio = useCallback(
    (nextRatio: number) => {
      const clamped = clamp(nextRatio, 0, 1);
      setZoomRatio(clamped);

      if (sdkState === 'ready' && mapRef.current) {
        const nextLevel = ratioToTmapZoom(clamped);
        if (nextLevel !== lastAppliedTmapZoomRef.current) {
          lastAppliedTmapZoomRef.current = nextLevel;
          mapRef.current.setZoom(nextLevel);
        }
      }
    },
    [sdkState],
  );

  const ratioFromClientY = useCallback((clientY: number): number | null => {
    const track = trackRef.current;
    if (!track) return null;
    const rect = track.getBoundingClientRect();
    if (rect.height <= 0) return null;
    const topRatio = clamp((clientY - rect.top) / rect.height, 0, 1);
    return 1 - topRatio;
  }, []);

  const handleTrackPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      isDraggingRef.current = true;
      setIsDragging(true);
      const ratio = ratioFromClientY(event.clientY);
      if (ratio !== null) {
        applyZoomRatio(ratio);
      }
    },
    [applyZoomRatio, ratioFromClientY],
  );

  const handleTrackPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current) return;
      event.preventDefault();
      event.stopPropagation();
      const ratio = ratioFromClientY(event.clientY);
      if (ratio !== null) {
        applyZoomRatio(ratio);
      }
    },
    [applyZoomRatio, ratioFromClientY],
  );

  const handleTrackPointerEnd = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current) return;
      event.stopPropagation();
      isDraggingRef.current = false;
      setIsDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      if (sdkState === 'ready' && mapRef.current) {
        const currentZoom = mapRef.current.getZoom?.() ?? lastAppliedTmapZoomRef.current;
        setZoomRatio(tmapZoomToRatio(currentZoom));
      }
    },
    [sdkState],
  );

  const handleStepZoom = useCallback(
    (delta: 1 | -1) => {
      if (sdkState === 'ready' && mapRef.current) {
        const current = mapRef.current.getZoom?.() ?? lastAppliedTmapZoomRef.current;
        const nextLevel = clamp(current + delta, MIN_TMAP_ZOOM, MAX_TMAP_ZOOM);
        lastAppliedTmapZoomRef.current = nextLevel;
        mapRef.current.setZoom(nextLevel);
        setZoomRatio(tmapZoomToRatio(nextLevel));
        return;
      }
      applyZoomRatio(zoomRatio + delta * 0.15);
    },
    [applyZoomRatio, sdkState, zoomRatio],
  );

  const thumbTopPercent = clamp((1 - zoomRatio) * 100, 6, 94);

  const zoomBarElement = (
    <S.ZoomControlGroup role="group" aria-label="지도 확대 축소">
      <S.ZoomButton
        type="button"
        aria-label="지도 확대"
        onClick={() => handleStepZoom(1)}
        disabled={zoomRatio >= 0.99}
      >
        +
      </S.ZoomButton>
      <S.ZoomTrack
        ref={trackRef}
        role="slider"
        aria-label="지도 확대 수준 조절"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(zoomRatio * 100)}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={handleTrackPointerEnd}
        onPointerCancel={handleTrackPointerEnd}
      >
        {Array.from({ length: TRACK_DOT_COUNT }).map((_, index) => (
          <S.ZoomDot key={index} />
        ))}
        <S.ZoomThumb $topPercent={thumbTopPercent} />
      </S.ZoomTrack>
      <S.ZoomButton
        type="button"
        aria-label="지도 축소"
        onClick={() => handleStepZoom(-1)}
        disabled={zoomRatio <= 0.01}
      >
        −
      </S.ZoomButton>
    </S.ZoomControlGroup>
  );

  // 실제 TMAP 지도 모드 (초기화 중 또는 완료)
  if (sdkState !== 'fallback') {
    return (
      <S.MapFrame
        ref={frameRef}
        $height={height}
        $minHeight={minHeight}
        aria-label={`${destinationName} 실시간 TMAP 지도`}
      >
        <S.TmapContainer ref={containerRef} />

        {SHOW_RECENTER_BUTTON && sdkState === 'ready' && (originCoords || destinationCoords) && (
          <S.RecenterButton type="button" onClick={handleRecenter}>
            {arrived ? '목적지 보기' : '내 위치'}
          </S.RecenterButton>
        )}

        {sdkState === 'ready' && zoomBarElement}

        {!arrived && shelter && (
          <S.ShelterLegendBadge>
            쉼터 · {shelter.name} ({shelter.distanceMeters}m)
          </S.ShelterLegendBadge>
        )}

        <S.MapCaption>{sdkState === 'ready' ? 'TMAP' : 'TMAP 지도 불러오는 중...'}</S.MapCaption>
      </S.MapFrame>
    );
  }

  // TMAP 키 미설정 또는 오프라인 시 기존 SVG 미리보기 폴백
  const routeColor = mode === 'transit' ? '#1f5fa8' : '#222222';
  const svgScale = ratioToSvgZoom(zoomRatio);

  return (
    <S.MapFrame
      $height={height}
      $minHeight={minHeight}
      aria-label={`${destinationName} 경로 지도`}
    >
      <S.MapSvg
        viewBox="0 0 360 240"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        style={{
          transform: `scale(${svgScale})`,
          transformOrigin: 'center center',
          transition: isDragging ? 'none' : 'transform 0.12s ease',
        }}
      >
        <rect x="0" y="0" width="360" height="240" fill="#f3f4f0" />
        <rect x="16" y="16" width="84" height="58" fill="#e8eae4" rx="2" />
        <rect x="122" y="14" width="112" height="60" fill="#e5ebd9" rx="2" />
        <rect x="256" y="16" width="88" height="68" fill="#e8eae4" rx="2" />
        <rect x="16" y="96" width="90" height="70" fill="#e8eae4" rx="2" />
        <rect x="126" y="96" width="106" height="64" fill="#eceee9" rx="2" />
        <rect x="256" y="102" width="88" height="58" fill="#e5ebd9" rx="2" />
        <rect x="20" y="182" width="116" height="44" fill="#e8eae4" rx="2" />
        <rect x="158" y="180" width="184" height="46" fill="#e8eae4" rx="2" />

        <line x1="0" y1="84" x2="360" y2="84" stroke="#ffffff" strokeWidth="14" />
        <line x1="0" y1="172" x2="360" y2="172" stroke="#ffffff" strokeWidth="12" />
        <line x1="112" y1="0" x2="112" y2="240" stroke="#ffffff" strokeWidth="12" />
        <line x1="244" y1="0" x2="244" y2="240" stroke="#ffffff" strokeWidth="14" />

        <line x1="0" y1="84" x2="360" y2="84" stroke="#d9ddd3" strokeWidth="1" strokeDasharray="6 6" />
        <line x1="244" y1="0" x2="244" y2="240" stroke="#d9ddd3" strokeWidth="1" strokeDasharray="6 6" />

        {!arrived && (
          <>
            <polyline
              points="262,190 244,172 244,84 156,84 156,64"
              fill="none"
              stroke="#ffffff"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="262,190 244,172 244,84 156,84 156,64"
              fill="none"
              stroke={routeColor}
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={mode === 'transit' ? '10 6' : undefined}
            />
            <circle cx="262" cy="190" r="9" fill="rgba(34, 34, 34, 0.16)" />
            <circle cx="262" cy="190" r="5" fill="#222222" stroke="#ffffff" strokeWidth="2" />
          </>
        )}

        <circle
          cx={arrived ? '180' : '156'}
          cy={arrived ? '118' : '64'}
          r="10"
          fill="rgba(34, 34, 34, 0.16)"
        />
        <circle
          cx={arrived ? '180' : '156'}
          cy={arrived ? '118' : '64'}
          r="6"
          fill="#111111"
          stroke="#ffffff"
          strokeWidth="2"
        />

        {shelter && !arrived && (
          <rect
            x="92"
            y="148"
            width="14"
            height="14"
            fill="#4d8b31"
            stroke="#ffffff"
            strokeWidth="2"
          />
        )}
      </S.MapSvg>

      <S.PinBadge
        $top={arrived ? '39%' : '18%'}
        $left={arrived ? '50%' : '44%'}
        $tone="dark"
      >
        {arrived ? destinationName : `목적지 · ${destinationName}`}
      </S.PinBadge>

      {!arrived && busStopLabel && (
        <S.PinBadge $top="42%" $left="70%" $tone="light">
          {busStopLabel}
        </S.PinBadge>
      )}

      {!arrived && shelter && (
        <S.PinBadge $top="68%" $left="28%" $tone="shelter">
          쉼터 {shelter.distanceMeters}m
        </S.PinBadge>
      )}

      {!arrived && (
        <S.PinBadge $top="82%" $left="74%" $tone="light">
          {originLabel}
        </S.PinBadge>
      )}

      {zoomBarElement}

      <S.MapCaption>지도 미리보기 (.env에 VITE_TMAP_APP_KEY 설정 시 실지도 표시)</S.MapCaption>
    </S.MapFrame>
  );
}

export default memo(MapView);
