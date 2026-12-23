import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Coordinates } from '../../types/place';
import type {
  NavigationStepKind,
  RouteLegDto,
  ShelterSpot,
  TransportMode,
} from '../../types/route';
import { getAppEnv } from '../../utils/env';
import { haversineMeters } from '../../utils/location';
import { logger } from '../../utils/logger';
import {
  buildRouteSignature,
  getIntermediateStops,
  getMetersPerPixel,
  sampleDirectionalChevrons,
  splitLegsByPosition,
} from '../../utils/routeGeometry';
import {
  DEFAULT_TRANSIT_COLOR,
  WALK_ROUTE_COLOR,
  formatShortTransitName,
  resolveLegColor,
} from '../../utils/transitColors';
import {
  TMAP_MARKER_ICONS,
  createIntermediateStopIcon,
  createSubwayChevronIcon,
  createTransitCheckpointIcon,
  waitForTmapV2,
  type TmapMapInstance,
  type TmapMarkerInstance,
  type TmapPolylineInstance,
} from '../../utils/tmap';
import * as S from './MapView.styles';

export type MapRerouteStatus = 'idle' | 'rerouting' | 'rerouted';

interface MapViewProps {
  mode?: TransportMode;
  originCoords?: Coordinates | null;
  destinationCoords?: Coordinates | null;
  destinationName?: string;
  originLabel?: string;
  legs?: RouteLegDto[];
  activeLegIndex?: number;
  activeStepKind?: NavigationStepKind;
  shelters?: ShelterSpot[];
  shelter?: ShelterSpot | null;
  busStopLabel?: string;
  arrived?: boolean;
  rerouteStatus?: MapRerouteStatus;
  height?: number;
  minHeight?: number;
}

const DEFAULT_CENTER: Coordinates = {
  lat: 37.5662952,
  lng: 126.9779451,
};

const ROUTE_COLOR_WALK = WALK_ROUTE_COLOR;
const ROUTE_COLOR_TRANSIT = DEFAULT_TRANSIT_COLOR;
const ROUTE_OUTLINE_COLOR = '#ffffff';
const ROUTE_LINE_WEIGHT = 4;
const SUBWAY_LINE_WEIGHT = 6;
const ROUTE_PASSED_WEIGHT = 4;
const ROUTE_PASSED_OPACITY = 0.16;
const SUBWAY_CHEVRON_SPACING_PX = 40;
const POLYLINE_REDRAW_MIN_MOVE_METERS = 3.5;
const OFF_ROUTE_CONNECTOR_MIN_METERS = 12;
const OFF_ROUTE_CONNECTOR_MAX_METERS = 250;

const SHOW_RECENTER_BUTTON = true;
const MIN_TMAP_ZOOM = 10;
const MAX_TMAP_ZOOM = 19;
const MIN_FIT_BOUNDS_ZOOM = 11;
const MAX_FIT_BOUNDS_ZOOM = 17;
const ARRIVED_DEFAULT_ZOOM = 16;
const DEGENERATE_BOUNDS_SPAN_DEG = 0.00035;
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
  activeLegIndex = 0,
  activeStepKind,
  shelters,
  shelter,
  busStopLabel,
  arrived = false,
  rerouteStatus = 'idle',
  height,
  minHeight = 360,
}: MapViewProps) {
  const { tmapAppKey } = getAppEnv();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<TmapMapInstance | null>(null);
  const staticOverlaysRef = useRef<Array<TmapMarkerInstance | TmapPolylineInstance>>([]);
  const checkpointMarkersRef = useRef<TmapMarkerInstance[]>([]);
  const routePolylinesRef = useRef<TmapPolylineInstance[]>([]);
  const chevronMarkersRef = useRef<TmapMarkerInstance[]>([]);
  const currentMarkerRef = useRef<TmapMarkerInstance | null>(null);
  const lastFittedRouteSigRef = useRef<string | null>(null);
  const lastPolylineRenderRef = useRef<{
    routeSig: string;
    activeLegIndex: number;
    lat: number | null;
    lng: number | null;
  } | null>(null);
  const lastPassedMetersRef = useRef<number | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const lastAppliedTmapZoomRef = useRef<number>(arrived ? ARRIVED_DEFAULT_ZOOM : 16);

  const routeSignature = useMemo(
    () => buildRouteSignature(legs, destinationCoords),
    [destinationCoords, legs],
  );

  const [sdkState, setSdkState] = useState<'idle' | 'ready' | 'fallback'>(() =>
    tmapAppKey ? 'idle' : 'fallback',
  );
  const [tmapZoom, setTmapZoom] = useState<number>(() => (arrived ? ARRIVED_DEFAULT_ZOOM : 16));
  const [zoomRatio, setZoomRatio] = useState<number>(() =>
    tmapAppKey ? tmapZoomToRatio(arrived ? ARRIVED_DEFAULT_ZOOM : 16) : 0.2,
  );
  const [isDragging, setIsDragging] = useState(false);

  const initialCenterRef = useRef<Coordinates>(
    arrived
      ? (destinationCoords ?? originCoords ?? DEFAULT_CENTER)
      : (originCoords ?? destinationCoords ?? DEFAULT_CENTER),
  );
  const initialHeightRef = useRef<number | undefined>(height);
  const originCoordsRef = useRef<Coordinates | null | undefined>(originCoords);

  useEffect(() => {
    originCoordsRef.current = originCoords;
  }, [originCoords]);

  // 1) TMAP Web SDK(JS V2) 초기화
  useEffect(() => {
    if (!tmapAppKey) return;

    let cancelled = false;
    let dragRedrawRafId: number | null = null;

    void waitForTmapV2(4000).then((Tmapv2) => {
      if (cancelled) return;
      if (!Tmapv2 || !containerRef.current) {
        logger.warn('TMAP Web SDK를 불러오지 못해 미리보기 지도로 전환합니다.');
        setSdkState('fallback');
        return;
      }

      try {
        const center = initialCenterRef.current;
        const initialZoom = arrived ? ARRIVED_DEFAULT_ZOOM : 16;
        const map = new Tmapv2.Map(containerRef.current, {
          center: new Tmapv2.LatLng(center.lat, center.lng),
          width: '100%',
          height: initialHeightRef.current ? `${initialHeightRef.current}px` : '100%',
          zoom: initialZoom,
          zoomControl: false,
          scrollwheel: true,
        });
        mapRef.current = map;
        lastAppliedTmapZoomRef.current = initialZoom;
        setTmapZoom(initialZoom);
        setZoomRatio(tmapZoomToRatio(initialZoom));

        // TMAP MapShapeLayer는 드래그 도중 캔버스를 이동만 하고 reDraw()를 호출하지 않아 화면 밖 선이 빈칸으로 보임.
        // 드래그·이동 프레임마다 공개 메서드 setVisible(true)로 TMAP 내부 더블버퍼 reDraw()를 호출하면
        // 폴리라인을 재생성하지 않고 전체 경로를 지도 화면 영역(overflow: hidden)에 맞춰 60fps로 매끄럽게 유지합니다.
        const scheduleShapeCanvasRedraw = () => {
          if (dragRedrawRafId !== null) return;
          dragRedrawRafId = window.requestAnimationFrame(() => {
            dragRedrawRafId = null;
            const anchorLine = routePolylinesRef.current[0];
            anchorLine?.setVisible?.(true);
          });
        };

        map.addListener?.('zoom_changed', () => {
          const currentZoom = map.getZoom?.();
          if (typeof currentZoom === 'number') {
            lastAppliedTmapZoomRef.current = currentZoom;
            setTmapZoom(currentZoom);
            if (!isDraggingRef.current) {
              setZoomRatio(tmapZoomToRatio(currentZoom));
            }
          }
          scheduleShapeCanvasRedraw();
        });

        map.addListener?.('drag', scheduleShapeCanvasRedraw);
        map.addListener?.('touchmove', scheduleShapeCanvasRedraw);
        map.addListener?.('center_changed', scheduleShapeCanvasRedraw);
        map.addListener?.('bounds_changed', scheduleShapeCanvasRedraw);
        map.addListener?.('dragend', scheduleShapeCanvasRedraw);
        map.addListener?.('touchend', scheduleShapeCanvasRedraw);

        setSdkState('ready');
      } catch (err) {
        logger.error('TMAP 지도 초기화 실패', err);
        setSdkState('fallback');
      }
    });

    return () => {
      cancelled = true;
      if (dragRedrawRafId !== null) {
        window.cancelAnimationFrame(dragRedrawRafId);
        dragRedrawRafId = null;
      }
      staticOverlaysRef.current.forEach((overlay) => overlay.setMap(null));
      staticOverlaysRef.current = [];
      checkpointMarkersRef.current.forEach((marker) => marker.setMap(null));
      checkpointMarkersRef.current = [];
      routePolylinesRef.current.forEach((line) => line.setMap(null));
      routePolylinesRef.current = [];
      chevronMarkersRef.current.forEach((marker) => marker.setMap(null));
      chevronMarkersRef.current = [];
      lastFittedRouteSigRef.current = null;
      lastPolylineRenderRef.current = null;
      lastPassedMetersRef.current = null;
      if (currentMarkerRef.current) {
        currentMarkerRef.current.setMap(null);
        currentMarkerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
    };
  }, [arrived, tmapAppKey]);

  // 마우스 휠 버튼(가운데 버튼) 클릭·우클릭 시 브라우저 오토스크롤 및 TMAP 드래그 고착 버그 방지
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const blockNonPrimaryMouseDown = (event: MouseEvent) => {
      if (event.button === 1 || event.button === 2) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
    };

    const blockMiddleAuxClick = (event: MouseEvent) => {
      if (event.button === 1) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
    };

    const handleWindowBlur = () => {
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        setIsDragging(false);
      }
    };

    frame.addEventListener('mousedown', blockNonPrimaryMouseDown, true);
    frame.addEventListener('pointerdown', blockNonPrimaryMouseDown, true);
    frame.addEventListener('auxclick', blockMiddleAuxClick, true);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      frame.removeEventListener('mousedown', blockNonPrimaryMouseDown, true);
      frame.removeEventListener('pointerdown', blockNonPrimaryMouseDown, true);
      frame.removeEventListener('auxclick', blockMiddleAuxClick, true);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [sdkState]);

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

  // 2-a) 목적지 · 쉼터 정적 마커 렌더링 (단계 전환 시 불필요한 재생성 방지)
  useEffect(() => {
    if (sdkState !== 'ready' || !mapRef.current || !window.Tmapv2) return;

    const Tmapv2 = window.Tmapv2;
    const map = mapRef.current;

    staticOverlaysRef.current.forEach((overlay) => overlay.setMap(null));
    staticOverlaysRef.current = [];

    const seenShelterIds = new Set<string>();
    if (!arrived) {
      (shelters ?? []).forEach((spot) => {
        if (seenShelterIds.has(spot.id)) return;
        seenShelterIds.add(spot.id);
        const shelterMarker = new Tmapv2.Marker({
          position: new Tmapv2.LatLng(spot.lat, spot.lng),
          map,
          icon: TMAP_MARKER_ICONS.shelter,
          iconSize: new Tmapv2.Size(24, 24),
          title: `${spot.name} (${spot.distanceMeters}m)`,
        });
        staticOverlaysRef.current.push(shelterMarker);
      });
    }

    if (destinationCoords) {
      const destMarker = new Tmapv2.Marker({
        position: new Tmapv2.LatLng(destinationCoords.lat, destinationCoords.lng),
        map,
        icon: TMAP_MARKER_ICONS.destination,
        iconSize: new Tmapv2.Size(30, 36),
        title: destinationName,
      });
      staticOverlaysRef.current.push(destMarker);
    }
  }, [arrived, destinationCoords, destinationName, sdkState, shelters]);

  // 2-b) 최초 로드, 재탐색, 또는 단계(leg) 전환 시 남은 경로가 잘 보이도록 카메라 범위(fitBounds) 조정
  useEffect(() => {
    if (sdkState !== 'ready' || !mapRef.current || !window.Tmapv2) return;

    const Tmapv2 = window.Tmapv2;
    const map = mapRef.current;
    const safeActiveLegIndex = Math.max(0, activeLegIndex);
    const fitKey = arrived ? `arrived:${routeSignature}` : `${routeSignature}::leg:${safeActiveLegIndex}`;
    if (lastFittedRouteSigRef.current === fitKey) return;
    lastFittedRouteSigRef.current = fitKey;

    let rafId: number | null = null;
    if (arrived && destinationCoords) {
      map.setCenter(new Tmapv2.LatLng(destinationCoords.lat, destinationCoords.lng));
      map.setZoom(ARRIVED_DEFAULT_ZOOM);
      lastAppliedTmapZoomRef.current = ARRIVED_DEFAULT_ZOOM;
      rafId = window.requestAnimationFrame(() => {
        setTmapZoom(ARRIVED_DEFAULT_ZOOM);
        setZoomRatio(tmapZoomToRatio(ARRIVED_DEFAULT_ZOOM));
      });
      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
      };
    }

    const bounds = new Tmapv2.LatLngBounds();
    let hasBoundsPoint = false;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    const addBound = (lat: number, lng: number) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      bounds.extend(new Tmapv2.LatLng(lat, lng));
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      hasBoundsPoint = true;
    };

    if (legs && legs.length > 0) {
      const remainingLegsForBounds = legs.slice(Math.min(safeActiveLegIndex, legs.length - 1));
      remainingLegsForBounds.forEach((leg) => {
        if (!leg.path || leg.path.length < 2) return;
        leg.path.forEach((pt) => addBound(pt.lat, pt.lng));
      });
    } else if (originCoordsRef.current && destinationCoords) {
      addBound(originCoordsRef.current.lat, originCoordsRef.current.lng);
      addBound(destinationCoords.lat, destinationCoords.lng);
    }

    if (originCoordsRef.current && safeActiveLegIndex === 0) {
      addBound(originCoordsRef.current.lat, originCoordsRef.current.lng);
    }

    if (safeActiveLegIndex === 0) {
      (shelters ?? []).forEach((spot) => addBound(spot.lat, spot.lng));
    }

    if (destinationCoords) {
      addBound(destinationCoords.lat, destinationCoords.lng);
    }

    if (hasBoundsPoint) {
      const latSpan = maxLat - minLat;
      const lngSpan = maxLng - minLng;

      // 남은 구간이 매우 짧거나 단일 좌표(도착 직전 등)이면 TMAP fitBounds가 극단적 줌인/줌아웃을 일으킬 수 있어
      // 중심점과 안정적인 고정 줌 레벨로 직접 맞춥니다.
      if (latSpan < DEGENERATE_BOUNDS_SPAN_DEG && lngSpan < DEGENERATE_BOUNDS_SPAN_DEG) {
        const centerLat = (minLat + maxLat) / 2;
        const centerLng = (minLng + maxLng) / 2;
        map.setCenter(new Tmapv2.LatLng(centerLat, centerLng));
        map.setZoom(MAX_FIT_BOUNDS_ZOOM);
        lastAppliedTmapZoomRef.current = MAX_FIT_BOUNDS_ZOOM;
        rafId = window.requestAnimationFrame(() => {
          setTmapZoom(MAX_FIT_BOUNDS_ZOOM);
          setZoomRatio(tmapZoomToRatio(MAX_FIT_BOUNDS_ZOOM));
        });
      } else {
        map.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 });
        const rawFittedZoom = map.getZoom?.();
        if (typeof rawFittedZoom === 'number' && Number.isFinite(rawFittedZoom)) {
          const clampedZoom = clamp(rawFittedZoom, MIN_FIT_BOUNDS_ZOOM, MAX_FIT_BOUNDS_ZOOM);
          if (clampedZoom !== rawFittedZoom) {
            map.setZoom(clampedZoom);
          }
          lastAppliedTmapZoomRef.current = clampedZoom;
          rafId = window.requestAnimationFrame(() => {
            setTmapZoom(clampedZoom);
            setZoomRatio(tmapZoomToRatio(clampedZoom));
          });
        }
      }
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [activeLegIndex, arrived, destinationCoords, legs, routeSignature, sdkState, shelters]);

  // 2-b) 버스 정류장 / 전철역 체크포인트 마커 렌더링 (진행 단계에 따라 통과 체크포인트 흐림 처리)
  useEffect(() => {
    if (sdkState !== 'ready' || !mapRef.current || !window.Tmapv2) return;

    const Tmapv2 = window.Tmapv2;
    const map = mapRef.current;

    checkpointMarkersRef.current.forEach((marker) => marker.setMap(null));
    checkpointMarkersRef.current = [];

    if (arrived || !legs || legs.length === 0) return;

    const safeActiveLegIndex = Math.max(0, activeLegIndex);

    legs.forEach((leg, legIndex) => {
      if (leg.legType !== 'BUS' && leg.legType !== 'SUBWAY') {
        return;
      }

      const legStops = Array.isArray(leg.stops) ? leg.stops : [];
      const hasPath = Array.isArray(leg.path) && leg.path.length > 0;
      if (legStops.length === 0 && !hasPath) {
        return;
      }

      const legStyle = resolveLegColor(leg);

      // 승차·하차 지점: 실제 stops 좌표가 있으면 우선 사용하고, 없으면 leg.path 시작/끝 좌표 사용
      const startPt = legStops[0] ?? leg.path[0];
      const endPt =
        (legStops.length >= 2 ? legStops[legStops.length - 1] : null) ??
        (hasPath ? leg.path[leg.path.length - 1] : startPt);

      const isBoardingDimmed =
        legIndex < safeActiveLegIndex ||
        (legIndex === safeActiveLegIndex && activeStepKind === 'riding');

      const boardingMarker = new Tmapv2.Marker({
        position: new Tmapv2.LatLng(startPt.lat, startPt.lng),
        map,
        icon: createTransitCheckpointIcon(
          leg.legType,
          legStyle.color,
          legStyle.textColor,
          isBoardingDimmed,
        ),
        iconSize: new Tmapv2.Size(32, 32),
        offset: Tmapv2.Point ? new Tmapv2.Point(16, 16) : undefined,
        zIndex: 8,
        title:
          legStops[0]?.name ||
          leg.startStopName ||
          formatShortTransitName(leg.routeName) ||
          (leg.legType === 'SUBWAY' ? '승차 역' : '승차 정류장'),
      });
      checkpointMarkersRef.current.push(boardingMarker);

      // 하차 지점이 다음 대중교통 승차 지점과 겹치지 않으면 하차 체크포인트도 함께 표시
      const nextLeg = legs[legIndex + 1];
      const nextTransitStart =
        nextLeg && (nextLeg.legType === 'BUS' || nextLeg.legType === 'SUBWAY')
          ? (nextLeg.stops?.[0] ?? nextLeg.path?.[0])
          : undefined;
      const overlapsNextBoarding =
        nextTransitStart ? haversineMeters(endPt, nextTransitStart) < 20 : false;

      if (haversineMeters(startPt, endPt) >= 20 && !overlapsNextBoarding) {
        const isAlightingDimmed = legIndex < safeActiveLegIndex;
        const alightingMarker = new Tmapv2.Marker({
          position: new Tmapv2.LatLng(endPt.lat, endPt.lng),
          map,
          icon: createTransitCheckpointIcon(
            leg.legType,
            legStyle.color,
            legStyle.textColor,
            isAlightingDimmed,
          ),
          iconSize: new Tmapv2.Size(28, 28),
          offset: Tmapv2.Point ? new Tmapv2.Point(14, 14) : undefined,
          zIndex: 8,
          title:
            (legStops.length >= 2 ? legStops[legStops.length - 1]?.name : '') ||
            leg.endStopName ||
            formatShortTransitName(leg.routeName) ||
            (leg.legType === 'SUBWAY' ? '하차 역' : '하차 정류장'),
        });
        checkpointMarkersRef.current.push(alightingMarker);
      }

      // 실제 leg.stops 배열 기반 경유 역·버스 정류장 표시 (기존 체크포인트 절반 크기 16x16, leg.color 일치)
      const intermediateStops = getIntermediateStops(leg, startPt, endPt);
      const isIntermediateDimmed = legIndex < safeActiveLegIndex;
      intermediateStops.forEach((stop) => {
        const intermediateMarker = new Tmapv2.Marker({
          position: new Tmapv2.LatLng(stop.lat, stop.lng),
          map,
          icon: createIntermediateStopIcon(
            legStyle.color,
            legStyle.textColor,
            isIntermediateDimmed,
          ),
          iconSize: new Tmapv2.Size(16, 16),
          offset: Tmapv2.Point ? new Tmapv2.Point(8, 8) : undefined,
          zIndex: 7,
          title: stop.name || (leg.legType === 'SUBWAY' ? '경유 역' : '경유 정류장'),
        });
        checkpointMarkersRef.current.push(intermediateMarker);
      });
    });
  }, [activeLegIndex, activeStepKind, arrived, legs, sdkState]);

  // 3) 전체 경로 폴리라인 렌더링 (클리핑 없이 전체 경로를 유지하고 TMAP 네이티브 outline/dash + 드래그 시 더블버퍼 reDraw)
  // - 지나온/완료된 구간: 불투명도 대폭 낮춤(0.16), 외곽선 없음
  // - 남은 도보 구간: 네이티브 화면 픽셀 점선(strokeStyle: 'dash') + 흰색 외곽선 (줌아웃해도 점선 간격 유지)
  // - 남은 버스 구간: 흰색 외곽선 + 서버 color 실선(4px)
  // - 남은 전철 구간: 흰색 외곽선 + 서버 color 실선(6px)
  useEffect(() => {
    if (sdkState !== 'ready' || !mapRef.current || !window.Tmapv2) return;

    const Tmapv2 = window.Tmapv2;
    const map = mapRef.current;

    if (arrived) {
      routePolylinesRef.current.forEach((line) => line.setMap(null));
      routePolylinesRef.current = [];
      lastPolylineRenderRef.current = null;
      lastPassedMetersRef.current = null;
      return;
    }

    const safeActiveLegIndex = Math.max(0, activeLegIndex);
    const prevRender = lastPolylineRenderRef.current;
    const isSameState =
      prevRender?.routeSig === routeSignature && prevRender?.activeLegIndex === safeActiveLegIndex;

    if (
      isSameState &&
      prevRender &&
      prevRender.lat !== null &&
      prevRender.lng !== null &&
      originCoords &&
      haversineMeters({ lat: prevRender.lat, lng: prevRender.lng }, originCoords) <
        POLYLINE_REDRAW_MIN_MOVE_METERS
    ) {
      return;
    }

    if (prevRender?.routeSig !== routeSignature) {
      lastPassedMetersRef.current = null;
    }

    routePolylinesRef.current.forEach((line) => line.setMap(null));
    routePolylinesRef.current = [];

    const addPolyline = (options: {
      points: Array<{ lat: number; lng: number }>;
      color: string;
      weight: number;
      opacity: number;
      style: 'solid' | 'dash' | 'dot';
      outline: boolean;
      zIndex: number;
    }) => {
      if (options.points.length < 2) return;
      const polyline = new Tmapv2.Polyline({
        path: options.points.map((pt) => new Tmapv2.LatLng(pt.lat, pt.lng)),
        strokeColor: options.color,
        strokeWeight: options.weight,
        strokeOpacity: options.opacity,
        strokeStyle: options.style,
        outline: options.outline,
        outlineColor: ROUTE_OUTLINE_COLOR,
        outlineOpacity: 0.96,
        zIndex: options.zIndex,
        map,
      });
      routePolylinesRef.current.push(polyline);
    };

    if (legs && legs.length > 0) {
      const { passedSegments, remainingSegments, projection } = splitLegsByPosition(
        legs,
        originCoords,
        lastPassedMetersRef.current,
        safeActiveLegIndex,
      );

      if (projection) {
        lastPassedMetersRef.current = projection.passedDistanceMeters;
      }

      // 1) 지나온/완료된 구간: 불투명도 0.16, 외곽선 없음
      passedSegments.forEach((segment) => {
        const legColor = resolveLegColor(segment.leg).color;
        addPolyline({
          points: segment.path,
          color: legColor,
          weight: segment.legType === 'WALK' ? 5 : ROUTE_PASSED_WEIGHT,
          opacity: ROUTE_PASSED_OPACITY,
          style: segment.legType === 'WALK' ? 'dot' : 'solid',
          outline: false,
          zIndex: 1,
        });
      });

      // 2) 현재 위치가 경로선에서 약간 떨어져 있을 때 경로 재진입 보조 점선 표시
      if (
        originCoords &&
        projection &&
        projection.legIndex >= safeActiveLegIndex &&
        projection.distanceFromRouteMeters >= OFF_ROUTE_CONNECTOR_MIN_METERS &&
        projection.distanceFromRouteMeters <= OFF_ROUTE_CONNECTOR_MAX_METERS
      ) {
        addPolyline({
          points: [originCoords, projection.projectedPoint],
          color: ROUTE_COLOR_WALK,
          weight: 3,
          opacity: 0.55,
          style: 'dot',
          outline: false,
          zIndex: 2,
        });
      }

      // 3) 남은 구간: 전체 경로를 클리핑 없이 로드하여 화면 이동 시에도 사라지지 않게 유지
      remainingSegments.forEach((segment) => {
        const legStyle = resolveLegColor(segment.leg);

        if (segment.legType === 'WALK') {
          addPolyline({
            points: segment.path,
            color: legStyle.color,
            weight: 6,
            opacity: 0.98,
            style: 'dot',
            outline: true,
            zIndex: 3,
          });
          return;
        }

        if (segment.legType === 'SUBWAY') {
          addPolyline({
            points: segment.path,
            color: legStyle.color,
            weight: SUBWAY_LINE_WEIGHT,
            opacity: 1,
            style: 'solid',
            outline: true,
            zIndex: 4,
          });
          return;
        }

        addPolyline({
          points: segment.path,
          color: legStyle.color,
          weight: ROUTE_LINE_WEIGHT,
          opacity: 0.98,
          style: 'solid',
          outline: true,
          zIndex: 4,
        });
      });
    } else if (originCoords && destinationCoords) {
      addPolyline({
        points: [originCoords, destinationCoords],
        color: mode === 'walk' ? ROUTE_COLOR_WALK : ROUTE_COLOR_TRANSIT,
        weight: mode === 'walk' ? 6 : ROUTE_LINE_WEIGHT,
        opacity: 0.98,
        style: mode === 'walk' ? 'dot' : 'solid',
        outline: true,
        zIndex: 4,
      });
    }

    lastPolylineRenderRef.current = originCoords
      ? {
          routeSig: routeSignature,
          activeLegIndex: safeActiveLegIndex,
          lat: originCoords.lat,
          lng: originCoords.lng,
        }
      : {
          routeSig: routeSignature,
          activeLegIndex: safeActiveLegIndex,
          lat: null,
          lng: null,
        };
  }, [activeLegIndex, arrived, destinationCoords, legs, mode, originCoords, routeSignature, sdkState]);

  // 3-b) 전철 진행 방향 화살표(>) 마커 렌더링 (줌 레벨에 따라 간격 자동 조정, 드래그 중에는 재생성하지 않음)
  useEffect(() => {
    if (sdkState !== 'ready' || !mapRef.current || !window.Tmapv2) return;

    const Tmapv2 = window.Tmapv2;
    const map = mapRef.current;

    chevronMarkersRef.current.forEach((marker) => marker.setMap(null));
    chevronMarkersRef.current = [];

    if (arrived || !legs || legs.length === 0) return;

    const safeActiveLegIndex = Math.max(0, activeLegIndex);
    const refLat = originCoordsRef.current?.lat ?? destinationCoords?.lat ?? DEFAULT_CENTER.lat;
    const metersPerPx = getMetersPerPixel(refLat, tmapZoom);
    const chevronSpacingMeters = Math.max(24, metersPerPx * SUBWAY_CHEVRON_SPACING_PX);

    legs.forEach((leg, legIndex) => {
      if (legIndex < safeActiveLegIndex || leg.legType !== 'SUBWAY' || leg.path.length < 2) {
        return;
      }

      const legStyle = resolveLegColor(leg);
      const chevrons = sampleDirectionalChevrons(leg.path, chevronSpacingMeters, 60);
      chevrons.forEach((ch) => {
        const chevronMarker = new Tmapv2.Marker({
          position: new Tmapv2.LatLng(ch.lat, ch.lng),
          map,
          icon: createSubwayChevronIcon(ch.angleDeg, legStyle.textColor),
          iconSize: new Tmapv2.Size(12, 12),
          offset: Tmapv2.Point ? new Tmapv2.Point(6, 6) : undefined,
          zIndex: 5,
        });
        chevronMarkersRef.current.push(chevronMarker);
      });
    });
  }, [activeLegIndex, arrived, destinationCoords, legs, sdkState, tmapZoom]);

  // 4) 현재 GPS 위치 마커 실시간 갱신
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
        offset: Tmapv2.Point ? new Tmapv2.Point(14, 14) : undefined,
        zIndex: 10,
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
    setTmapZoom(17);
    setZoomRatio(tmapZoomToRatio(17));
    routePolylinesRef.current[0]?.setVisible?.(true);
  }, [arrived, destinationCoords, originCoords]);

  const applyZoomRatio = useCallback(
    (nextRatio: number) => {
      const clamped = clamp(nextRatio, 0, 1);
      setZoomRatio(clamped);

      if (sdkState === 'ready' && mapRef.current) {
        const nextLevel = ratioToTmapZoom(clamped);
        if (nextLevel !== lastAppliedTmapZoomRef.current) {
          lastAppliedTmapZoomRef.current = nextLevel;
          setTmapZoom(nextLevel);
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
      if (event.button !== 0) return;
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
        setTmapZoom(nextLevel);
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

        {!arrived && rerouteStatus !== 'idle' && (
          <S.RerouteStatusBadge $tone={rerouteStatus} role="status" aria-live="polite">
            {rerouteStatus === 'rerouting' ? '경로를 다시 찾고 있어요...' : '새 경로로 다시 안내해요'}
          </S.RerouteStatusBadge>
        )}

        {SHOW_RECENTER_BUTTON && sdkState === 'ready' && (originCoords || destinationCoords) && (
          <S.RecenterButton
            type="button"
            aria-label={arrived ? '목적지 위치로 지도 정렬' : '현재 위치로 지도 정렬'}
            title={arrived ? '목적지 위치로 지도 정렬' : '현재 위치로 지도 정렬'}
            onClick={(event) => {
              event.stopPropagation();
              handleRecenter();
            }}
          >
            <S.RecenterIcon
              src={`${import.meta.env.BASE_URL}recenter-icon.png`}
              alt=""
              aria-hidden="true"
            />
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
  const primaryTransitLeg = legs?.find((l) => l.legType === 'BUS' || l.legType === 'SUBWAY');
  const routeColor = primaryTransitLeg
    ? resolveLegColor(primaryTransitLeg).color
    : mode === 'transit'
      ? ROUTE_COLOR_TRANSIT
      : ROUTE_COLOR_WALK;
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
              stroke={ROUTE_OUTLINE_COLOR}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={mode === 'walk' ? '9 7' : undefined}
            />
            <polyline
              points="262,190 244,172 244,84 156,84 156,64"
              fill="none"
              stroke={routeColor}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={mode === 'walk' ? '9 7' : undefined}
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

      {!arrived && rerouteStatus !== 'idle' && (
        <S.RerouteStatusBadge $tone={rerouteStatus} role="status" aria-live="polite">
          {rerouteStatus === 'rerouting' ? '경로를 다시 찾고 있어요...' : '새 경로로 다시 안내해요'}
        </S.RerouteStatusBadge>
      )}

      {zoomBarElement}

      <S.MapCaption>지도 미리보기 (.env에 VITE_TMAP_APP_KEY 설정 시 실지도 표시)</S.MapCaption>
    </S.MapFrame>
  );
}

export default memo(MapView);
