import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  enrichSyntheticWalkLegs,
  fetchRoutes,
  fillMissingWalkLegPaths,
} from '../../api/routeApi';
import { AlertCircleIcon } from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import MapView, { type MapRerouteStatus } from '../../components/map/MapView';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useSound } from '../../hooks/useSound';
import { useTTS } from '../../hooks/useTTS';
import { useNavigationStore } from '../../store/useNavigationStore';
import { useRouteStore } from '../../store/useRouteStore';
import { isCanceledError } from '../../types/api';
import type { Coordinates, Place } from '../../types/place';
import type { RouteLegDto, ShelterSpot } from '../../types/route';
import { haversineMeters, type GeoPosition } from '../../utils/location';
import { logger } from '../../utils/logger';
import { projectOntoRoute, resolveStepLegIndex } from '../../utils/routeGeometry';
import { formatShortTransitName } from '../../utils/transitColors';
import Arrived from './Arrived';
import * as S from './NavigationPage.styles';
import StopGuide from './StopGuide';
import { TransitFooter, TransitHeader } from './Transit';
import { WalkFooter, WalkHeader } from './Walk';

const SHELTER_ALERT_RADIUS_METERS = 50;
const ARRIVAL_RADIUS_METERS = 25;
const WAYPOINT_ADVANCE_RADIUS_METERS = 25;
const OFF_ROUTE_THRESHOLD_METERS = 40;
const IMMEDIATE_REROUTE_THRESHOLD_METERS = 80;
const IMMEDIATE_REROUTE_MAX_ACCURACY_METERS = 60;
const OFF_ROUTE_CONFIRM_SAMPLES = 2;
const REROUTE_COOLDOWN_MS = 15000;
const REROUTE_SUCCESS_BADGE_MS = 3500;

function NavigationPage() {
  const navigate = useNavigate();
  const [, startTransition] = useTransition();

  const origin = useRouteStore((state) => state.origin);
  const destination = useRouteStore((state) => state.destination);
  const routes = useRouteStore((state) => state.routes);
  const selectedRouteId = useRouteStore((state) => state.selectedRouteId);
  const replaceRoutes = useRouteStore((state) => state.replaceRoutes);
  const resetOriginToCurrent = useRouteStore((state) => state.resetOriginToCurrent);
  const resetRouteSession = useRouteStore((state) => state.resetRouteSession);

  const selectedRoute = useMemo(
    () => routes.find((route) => route.id === selectedRouteId) ?? routes[0] ?? null,
    [routes, selectedRouteId],
  );

  const status = useNavigationStore((state) => state.status);
  const currentStepIndex = useNavigationStore((state) => state.currentStepIndex);
  const notifiedShelterIds = useNavigationStore((state) => state.notifiedShelterIds);
  const showStopModal = useNavigationStore((state) => state.showStopModal);
  const nextStep = useNavigationStore((state) => state.nextStep);
  const prevStep = useNavigationStore((state) => state.prevStep);
  const setStepIndex = useNavigationStore((state) => state.setStepIndex);
  const setStatus = useNavigationStore((state) => state.setStatus);
  const markShelterNotified = useNavigationStore((state) => state.markShelterNotified);
  const setShowStopModal = useNavigationStore((state) => state.setShowStopModal);
  const resetNavigation = useNavigationStore((state) => state.resetNavigation);

  const [rerouteStatus, setRerouteStatus] = useState<MapRerouteStatus>('idle');
  const [arrivalModalStepId, setArrivalModalStepId] = useState<string | null>(null);
  const [enrichedLegsState, setEnrichedLegsState] = useState<{
    routeId: string;
    legs: RouteLegDto[];
  } | null>(null);

  const baseLegs = useMemo(() => {
    if (!selectedRoute?.legs) return undefined;
    if (!destination) return selectedRoute.legs;
    return fillMissingWalkLegPaths(selectedRoute.legs, origin, destination);
  }, [destination, origin, selectedRoute]);

  useEffect(() => {
    if (!selectedRoute?.id || !baseLegs || baseLegs.length === 0) return;

    const controller = new AbortController();
    void enrichSyntheticWalkLegs(baseLegs, controller.signal).then((upgraded) => {
      if (controller.signal.aborted || !upgraded) return;
      setEnrichedLegsState({ routeId: selectedRoute.id, legs: upgraded });
    });

    return () => {
      controller.abort();
    };
  }, [baseLegs, selectedRoute?.id]);

  const activeLegs = useMemo(
    () =>
      selectedRoute && enrichedLegsState?.routeId === selectedRoute.id
        ? enrichedLegsState.legs
        : baseLegs,
    [baseLegs, enrichedLegsState, selectedRoute],
  );

  const lastSpokenKeyRef = useRef<string | null>(null);
  const hasLiveGpsRef = useRef(false);
  const routeGenerationRef = useRef(0);
  const offRouteCountRef = useRef(0);
  const lastEvaluatedGpsTsRef = useRef<number | null>(null);
  const isReroutingRef = useRef(false);
  const lastRerouteAttemptAtRef = useRef(0);
  const rerouteAbortRef = useRef<AbortController | null>(null);
  const rerouteBadgeTimerRef = useRef<number | null>(null);

  const { voiceEnabled, speak, stop: stopTTS, toggleVoice } = useTTS();
  const { notifyAlert } = useSound();

  const steps = useMemo(() => selectedRoute?.steps ?? [], [selectedRoute]);
  const safeStepIndex = steps.length > 0 ? Math.min(currentStepIndex, steps.length - 1) : 0;
  const currentStep = steps[safeStepIndex] ?? null;

  const shouldWatchGps = Boolean(
    destination &&
      selectedRoute &&
      currentStep &&
      status !== 'arrived' &&
      status !== 'idle',
  );

  const {
    position: geoPosition,
    status: geoStatus,
    error: geoError,
    requestCurrentPosition,
    startTracking,
  } = useGeolocation({ watch: shouldWatchGps });

  const activePosition = useMemo<Coordinates>(
    () =>
      geoPosition
        ? { lat: geoPosition.lat, lng: geoPosition.lng }
        : { lat: origin.lat, lng: origin.lng },
    [geoPosition, origin.lat, origin.lng],
  );

  const routeProjection = useMemo(
    () => (geoPosition ? projectOntoRoute(activeLegs, geoPosition) : null),
    [activeLegs, geoPosition],
  );

  const remainingDestMeters = useMemo<number | null>(() => {
    if (!geoPosition || !destination) return null;
    if (routeProjection && routeProjection.distanceFromRouteMeters <= 80) {
      return Math.round(routeProjection.remainingDistanceMeters);
    }
    return Math.round(haversineMeters(geoPosition, destination));
  }, [destination, geoPosition, routeProjection]);

  const cancelPendingReroute = useCallback(() => {
    rerouteAbortRef.current?.abort();
    rerouteAbortRef.current = null;
    isReroutingRef.current = false;
    if (rerouteBadgeTimerRef.current !== null) {
      window.clearTimeout(rerouteBadgeTimerRef.current);
      rerouteBadgeTimerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPendingReroute, [cancelPendingReroute]);

  const triggerAutoReroute = useCallback(
    async (gpsPos: GeoPosition) => {
      if (!destination || !selectedRoute || isReroutingRef.current) return;

      rerouteAbortRef.current?.abort();
      const controller = new AbortController();
      rerouteAbortRef.current = controller;
      isReroutingRef.current = true;
      lastRerouteAttemptAtRef.current = Date.now();
      setRerouteStatus('rerouting');

      if (rerouteBadgeTimerRef.current !== null) {
        window.clearTimeout(rerouteBadgeTimerRef.current);
        rerouteBadgeTimerRef.current = null;
      }

      const currentGpsOrigin: Place = {
        id: 'current-location',
        name: '현재 위치',
        address: origin.isCurrentLocation ? origin.address : '현재 내 위치 기준',
        lat: gpsPos.lat,
        lng: gpsPos.lng,
        isCurrentLocation: true,
      };

      logger.info('경로 이탈 감지: 현재 위치 기준으로 경로를 자동 재탐색합니다.', {
        lat: gpsPos.lat,
        lng: gpsPos.lng,
        mode: selectedRoute.mode,
      });

      try {
        const newRoutes = await fetchRoutes({
          origin: currentGpsOrigin,
          destination,
          mode: selectedRoute.mode,
          signal: controller.signal,
          bypassCache: true,
        });
        if (controller.signal.aborted) return;

        if (newRoutes.length === 0) {
          setRerouteStatus('idle');
          return;
        }

        const matchedRoute =
          newRoutes.find((item) => item.tag === selectedRoute.tag) ?? newRoutes[0];

        routeGenerationRef.current += 1;
        offRouteCountRef.current = 0;

        resetOriginToCurrent({
          lat: gpsPos.lat,
          lng: gpsPos.lng,
          address: currentGpsOrigin.address,
        });
        replaceRoutes(newRoutes, matchedRoute.id);
        setStepIndex(0);

        const firstStep = matchedRoute.steps[0];
        if (firstStep) {
          lastSpokenKeyRef.current = `step:${routeGenerationRef.current}:${matchedRoute.id}:${firstStep.id}`;
          speak(`경로를 벗어나 새로운 길로 다시 안내할게요. ${firstStep.instruction}`);
        } else {
          speak('경로를 벗어나 새로운 길로 다시 안내할게요.');
        }

        setRerouteStatus('rerouted');
        rerouteBadgeTimerRef.current = window.setTimeout(() => {
          setRerouteStatus('idle');
          rerouteBadgeTimerRef.current = null;
        }, REROUTE_SUCCESS_BADGE_MS);
        logger.ok('자동 경로 재탐색 완료', { routeId: matchedRoute.id, title: matchedRoute.title });
      } catch (err) {
        if (!isCanceledError(err)) {
          logger.warn('자동 경로 재탐색 실패 (기존 경로 유지)', err);
          setRerouteStatus('idle');
        }
      } finally {
        if (rerouteAbortRef.current === controller) {
          isReroutingRef.current = false;
          rerouteAbortRef.current = null;
        }
      }
    },
    [
      destination,
      origin.address,
      origin.isCurrentLocation,
      replaceRoutes,
      resetOriginToCurrent,
      selectedRoute,
      setStepIndex,
      speak,
    ],
  );

  const liveRemainingStops = useMemo<number | null>(() => {
    if (!geoPosition || !currentStep || currentStep.kind !== 'riding') return null;

    const legIdx = resolveStepLegIndex(currentStep);
    const ridingLeg = activeLegs?.[legIdx];
    if (!ridingLeg) return null;

    const stops = Array.isArray(ridingLeg.stops) ? ridingLeg.stops : [];
    if (stops.length >= 2) {
      let nearestIdx = 0;
      let nearestDist = Infinity;
      for (let i = 0; i < stops.length; i += 1) {
        const dist = haversineMeters(geoPosition, stops[i]);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = i;
        }
      }
      // GPS가 해당 대중교통 노선 근처(2.5km 이내)일 때만 실시간 정거장 수 반영
      if (nearestDist <= 2500) {
        const lastIdx = stops.length - 1;
        const remaining = Math.max(0, lastIdx - nearestIdx);
        return remaining;
      }
    }

    // 경유 정류장 좌표 배열이 없는 경우, 구간 경로 진행률 기반으로 남은 정거장 수 추정
    const totalStops = currentStep.remainingStops ?? ridingLeg.stationCount;
    if (
      typeof totalStops === 'number' &&
      totalStops > 0 &&
      Array.isArray(ridingLeg.path) &&
      ridingLeg.path.length >= 2
    ) {
      const legProj = projectOntoRoute([ridingLeg], geoPosition);
      if (legProj && legProj.totalDistanceMeters > 0 && legProj.distanceFromRouteMeters <= 1500) {
        const ratio = Math.min(1, Math.max(0, legProj.remainingDistanceMeters / legProj.totalDistanceMeters));
        return Math.max(0, Math.round(totalStops * ratio));
      }
    }

    return null;
  }, [activeLegs, currentStep, geoPosition]);

  const liveNearbyShelter = useMemo<ShelterSpot | null>(() => {
    if (!geoPosition || !selectedRoute?.shelters.length) return null;
    let closest: ShelterSpot | null = null;
    let minDistance = Infinity;

    for (const shelter of selectedRoute.shelters) {
      const dist = haversineMeters(geoPosition, shelter);
      if (dist <= SHELTER_ALERT_RADIUS_METERS && dist < minDistance) {
        minDistance = dist;
        closest = {
          ...shelter,
          distanceMeters: Math.max(1, Math.round(dist)),
        };
      }
    }
    return closest;
  }, [geoPosition, selectedRoute]);

  // 실시간 GPS 수신 상태 → 도착 감지, 도보 구간 자동 진행, 쉼터 50m 접근 알림
  useEffect(() => {
    if (!shouldWatchGps) return;

    if (geoStatus === 'lost' || geoStatus === 'error') {
      if (status === 'guiding') {
        setStatus('gps-lost');
      }
      return;
    }

    if (geoStatus === 'active' && geoPosition) {
      hasLiveGpsRef.current = true;

      if (status === 'gps-lost') {
        setStatus('guiding');
      }

      // 목적지 25m 이내 도착 자동 판정
      if (
        status === 'guiding' &&
        destination &&
        haversineMeters(geoPosition, destination) <= ARRIVAL_RADIUS_METERS
      ) {
        cancelPendingReroute();
        setStatus('arrived');
        return;
      }

      // 도보 구간 경로 이탈 감지 -> 자동 재탐색 (대중교통 탑승 중에는 오탐 방지를 위해 제외)
      const isWalkingGuidance =
        currentStep &&
        (currentStep.kind === 'walk' ||
          currentStep.kind === 'final-walk' ||
          currentStep.kind === 'to-stop' ||
          currentStep.kind === 'transfer');

      if (
        status === 'guiding' &&
        isWalkingGuidance &&
        routeProjection &&
        geoPosition.timestamp !== lastEvaluatedGpsTsRef.current
      ) {
        lastEvaluatedGpsTsRef.current = geoPosition.timestamp;
        const accuracy = Number.isFinite(geoPosition.accuracy) ? geoPosition.accuracy : 0;
        const offRouteThreshold = Math.max(OFF_ROUTE_THRESHOLD_METERS, accuracy * 0.85);
        const distFromRoute = routeProjection.distanceFromRouteMeters;

        if (distFromRoute > offRouteThreshold) {
          offRouteCountRef.current += 1;
          const isFarOffRoute =
            distFromRoute >= IMMEDIATE_REROUTE_THRESHOLD_METERS &&
            accuracy <= IMMEDIATE_REROUTE_MAX_ACCURACY_METERS;
          const cooldownPassed =
            Date.now() - lastRerouteAttemptAtRef.current >= REROUTE_COOLDOWN_MS;

          if (
            !isReroutingRef.current &&
            cooldownPassed &&
            (isFarOffRoute || offRouteCountRef.current >= OFF_ROUTE_CONFIRM_SAMPLES)
          ) {
            void triggerAutoReroute(geoPosition);
            return;
          }
        } else {
          offRouteCountRef.current = 0;
        }
      }

      // 도보 구간에서 다음 경유지 25m 이내 접근 시 다음 단계로 자동 전환
      if (
        status === 'guiding' &&
        currentStep &&
        (currentStep.kind === 'walk' || currentStep.kind === 'to-stop' || currentStep.kind === 'transfer') &&
        currentStep.targetCoords &&
        currentStepIndex < steps.length - 1 &&
        haversineMeters(geoPosition, currentStep.targetCoords) <= WAYPOINT_ADVANCE_RADIUS_METERS
      ) {
        nextStep(steps.length);
      }

      // 쉼터 50m 이내 1회 알림
      if (liveNearbyShelter && !notifiedShelterIds.includes(liveNearbyShelter.id)) {
        markShelterNotified(liveNearbyShelter.id);
        notifyAlert();
        speak(
          `${liveNearbyShelter.distanceMeters}미터 근처에 ${liveNearbyShelter.name}가 있어요. 잠시 쉬어가셔도 괜찮아요.`,
        );
      }
    }
  }, [
    cancelPendingReroute,
    currentStep,
    currentStepIndex,
    destination,
    geoPosition,
    geoStatus,
    liveNearbyShelter,
    markShelterNotified,
    nextStep,
    notifiedShelterIds,
    notifyAlert,
    routeProjection,
    setStatus,
    shouldWatchGps,
    speak,
    status,
    steps.length,
    triggerAutoReroute,
  ]);

  // 단계·상태가 실제로 바뀔 때만 1회 음성 안내 (GPS 주기적 갱신으로 반복 발화되지 않도록 분리)
  useEffect(() => {
    let speakKey: string | null = null;
    let message: string | null = null;

    if (status === 'arrived' && destination) {
      speakKey = `arrived:${destination.id}`;
      message = `목적지 ${destination.name}에 도착했어요.`;
    } else if (status === 'gps-lost') {
      speakKey = 'gps-lost';
      message = '위치 확인이 어려워요. 위치 설정을 확인해 주세요.';
    } else if (status === 'guiding' && selectedRoute && currentStep) {
      speakKey = `step:${routeGenerationRef.current}:${selectedRoute.id}:${currentStep.id}`;
      const hasDistanceInInstruction = /\d+\s*(m|km|미터|킬로)/i.test(currentStep.instruction);
      message =
        currentStep.kind === 'walk' && hasDistanceInInstruction
          ? currentStep.instruction
          : [currentStep.headline, currentStep.instruction].filter(Boolean).join('. ');
    }

    if (!speakKey || !message || lastSpokenKeyRef.current === speakKey) {
      return;
    }

    lastSpokenKeyRef.current = speakKey;
    speak(message);
  }, [currentStep, destination, selectedRoute, speak, status]);

  // GPS 미수신(데스크톱/시뮬레이션) 환경에서만 단계 기본 쉼터 1회 효과음 알림
  useEffect(() => {
    if (status !== 'guiding' || !currentStep || hasLiveGpsRef.current) return;
    const shelter = currentStep.shelterNearby;
    if (shelter && !notifiedShelterIds.includes(shelter.id)) {
      markShelterNotified(shelter.id);
      notifyAlert();
    }
  }, [currentStep, markShelterNotified, notifiedShelterIds, notifyAlert, status]);

  const handleConfirmStop = useCallback(() => {
    cancelPendingReroute();
    stopTTS();
    resetNavigation();
    resetRouteSession();
    startTransition(() => {
      navigate('/main', { replace: true });
    });
  }, [cancelPendingReroute, navigate, resetNavigation, resetRouteSession, startTransition, stopTTS]);

  const handleFindNewRoute = useCallback(() => {
    cancelPendingReroute();
    stopTTS();
    resetNavigation();
    resetRouteSession();
    startTransition(() => {
      navigate('/main', { replace: true });
    });
  }, [cancelPendingReroute, navigate, resetNavigation, resetRouteSession, startTransition, stopTTS]);

  const handleReroute = useCallback(() => {
    cancelPendingReroute();
    stopTTS();
    if (geoPosition) {
      resetOriginToCurrent({
        lat: geoPosition.lat,
        lng: geoPosition.lng,
        address: origin.isCurrentLocation ? origin.address : '현재 내 위치 기준',
      });
    }
    startTransition(() => {
      navigate('/route-select', { replace: true });
    });
  }, [
    cancelPendingReroute,
    geoPosition,
    navigate,
    origin.address,
    origin.isCurrentLocation,
    resetOriginToCurrent,
    startTransition,
    stopTTS,
  ]);

  const handleAdvanceStep = useCallback(() => {
    setArrivalModalStepId(null);
    nextStep(steps.length);
  }, [nextStep, steps.length]);

  const handlePrevStep = useCallback(() => {
    setArrivalModalStepId(null);
    prevStep();
  }, [prevStep]);

  const handleOpenArrivalModal = useCallback(() => {
    if (currentStep) {
      setArrivalModalStepId(currentStep.id);
    }
  }, [currentStep]);

  const handleCloseArrivalModal = useCallback(() => {
    setArrivalModalStepId(null);
  }, []);

  const handleContinueStopModal = useCallback(() => {
    setShowStopModal(false);
  }, [setShowStopModal]);

  const handleRecoverGps = async () => {
    const pos = await requestCurrentPosition();
    if (!pos) return;

    startTracking();
    setStatus('guiding');
  };

  const destinationCoords = useMemo<Coordinates | null>(
    () => (destination ? { lat: destination.lat, lng: destination.lng } : null),
    [destination],
  );
  const activeShelter = liveNearbyShelter ?? currentStep?.shelterNearby ?? null;
  const deferredShelter = useDeferredValue(activeShelter);
  const shortCurrentBus = formatShortTransitName(currentStep?.busNumber);
  const deferredBusStopLabel = useDeferredValue(
    currentStep?.stopName ?? (shortCurrentBus ? `${shortCurrentBus}번 정류장` : undefined),
  );

  if (!destination || !selectedRoute || !currentStep) {
    return (
      <S.Container>
        <S.ArrivedBlock>
          <S.ArrivedTitle>진행 중인 길 안내가 없어요</S.ArrivedTitle>
          <S.ArrivedAddress>홈 화면에서 목적지를 먼저 선택해 주세요.</S.ArrivedAddress>
        </S.ArrivedBlock>
        <S.BottomActions>
          <Button variant="primary" fullWidth onClick={() => navigate('/main')}>
            홈으로 가기
          </Button>
        </S.BottomActions>
      </S.Container>
    );
  }

  if (status === 'arrived') {
    return (
      <S.Container>
        <Arrived destination={destination} onFindNewRoute={handleFindNewRoute} />
      </S.Container>
    );
  }

  const isWalkStep = currentStep.kind === 'walk' || currentStep.kind === 'final-walk';
  const hasActiveShelter = Boolean(activeShelter);
  const activeLegIndex = resolveStepLegIndex(currentStep);
  const visibleRerouteStatus: MapRerouteStatus = status === 'guiding' ? rerouteStatus : 'idle';

  return (
    <S.Container>
      <S.TopBar>
        <S.TopButton type="button" onClick={handleReroute}>
          이전
        </S.TopButton>
        <S.TopButton type="button" onClick={() => setShowStopModal(true)}>
          안내 종료
        </S.TopButton>
        <S.TopButton
          type="button"
          $active={voiceEnabled}
          aria-pressed={voiceEnabled}
          onClick={toggleVoice}
        >
          {voiceEnabled ? '음성 켜짐' : '음성 꺼짐'}
        </S.TopButton>
      </S.TopBar>

      {status === 'gps-lost' ? (
        <>
          <S.WarningBanner role="alert">
            <AlertCircleIcon size={58} />
            <S.WarningTextGroup>
              <S.WarningHeadline>위치 확인이 어려워요</S.WarningHeadline>
              <S.WarningSubText>위치 설정을 확인해 주세요</S.WarningSubText>
            </S.WarningTextGroup>
          </S.WarningBanner>

          <S.GpsLostPlaceholder>
            {geoStatus === 'locating'
              ? '현재 위치를 다시 확인하고 있어요'
              : (geoError?.message ?? '위치 권한과 GPS 상태를 확인해 주세요')}
          </S.GpsLostPlaceholder>

          <S.GpsPausedText>다음 길 안내를 잠시 멈췄어요</S.GpsPausedText>

          <S.BottomActions>
            <Button
              variant="primary"
              fullWidth
              disabled={geoStatus === 'locating'}
              onClick={() => void handleRecoverGps()}
            >
              {geoStatus === 'locating' ? '위치 확인 중...' : '위치 다시 확인'}
            </Button>
          </S.BottomActions>
        </>
      ) : (
        <>
          {isWalkStep ? (
            <WalkHeader step={currentStep} remainingDestMeters={remainingDestMeters} />
          ) : (
            <TransitHeader
              step={currentStep}
              legs={activeLegs}
              liveRemainingStops={liveRemainingStops}
              onOpenArrivalModal={handleOpenArrivalModal}
            />
          )}

          <S.MapSlot $compact={hasActiveShelter}>
            <MapView
              mode={isWalkStep ? 'walk' : 'transit'}
              originCoords={activePosition}
              destinationCoords={destinationCoords}
              destinationName={destination.name}
              legs={activeLegs}
              activeLegIndex={activeLegIndex}
              activeStepKind={currentStep.kind}
              shelters={selectedRoute.shelters}
              shelter={deferredShelter}
              busStopLabel={isWalkStep ? undefined : deferredBusStopLabel}
              rerouteStatus={visibleRerouteStatus}
              minHeight={hasActiveShelter ? 290 : isWalkStep ? 400 : 420}
            />
          </S.MapSlot>

          {isWalkStep ? (
            <WalkFooter
              step={currentStep}
              liveShelter={liveNearbyShelter}
              remainingDestMeters={remainingDestMeters}
              onReroute={handleReroute}
            />
          ) : (
            <TransitFooter
              step={currentStep}
              legs={activeLegs}
              liveShelter={liveNearbyShelter}
              canGoPrevStep={safeStepIndex > 0}
              arrivalModalOpen={arrivalModalStepId === currentStep.id}
              onCloseArrivalModal={handleCloseArrivalModal}
              onNextStep={handleAdvanceStep}
              onPrevStep={handlePrevStep}
            />
          )}
        </>
      )}

      {showStopModal && (
        <StopGuide onContinue={handleContinueStopModal} onConfirmStop={handleConfirmStop} />
      )}
    </S.Container>
  );
}

export default NavigationPage;
