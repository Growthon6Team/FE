import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useSound } from '../../hooks/useSound';
import { useTTS } from '../../hooks/useTTS';
import { useNavigationStore } from '../../store/useNavigationStore';
import { useRouteStore } from '../../store/useRouteStore';
import type { Coordinates } from '../../types/place';
import type { ShelterSpot } from '../../types/route';
import { haversineMeters } from '../../utils/location';
import Arrived from './Arrived';
import * as S from './NavigationPage.styles';
import StopGuide from './StopGuide';
import Transit from './Transit';
import Walk from './Walk';

const SHELTER_ALERT_RADIUS_METERS = 50;
const ARRIVAL_RADIUS_METERS = 25;
const WAYPOINT_ADVANCE_RADIUS_METERS = 25;

function NavigationPage() {
  const navigate = useNavigate();
  const [, startTransition] = useTransition();

  const origin = useRouteStore((state) => state.origin);
  const destination = useRouteStore((state) => state.destination);
  const routes = useRouteStore((state) => state.routes);
  const selectedRouteId = useRouteStore((state) => state.selectedRouteId);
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
  const setStatus = useNavigationStore((state) => state.setStatus);
  const markShelterNotified = useNavigationStore((state) => state.markShelterNotified);
  const setShowStopModal = useNavigationStore((state) => state.setShowStopModal);
  const resetNavigation = useNavigationStore((state) => state.resetNavigation);

  const [ignoreGpsLoss, setIgnoreGpsLoss] = useState(false);
  const [simulatedGpsLost, setSimulatedGpsLost] = useState(false);
  const lastSpokenKeyRef = useRef<string | null>(null);
  const hasLiveGpsRef = useRef(false);

  const { voiceEnabled, speak, stop: stopTTS, toggleVoice } = useTTS();
  const { notifyAlert } = useSound();

  const steps = useMemo(() => selectedRoute?.steps ?? [], [selectedRoute]);
  const safeStepIndex = steps.length > 0 ? Math.min(currentStepIndex, steps.length - 1) : 0;
  const currentStep = steps[safeStepIndex] ?? null;

  const shouldWatchGps = Boolean(
    destination &&
      selectedRoute &&
      currentStep &&
      !ignoreGpsLoss &&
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

  const remainingDestMeters = useMemo<number | null>(() => {
    if (!geoPosition || !destination) return null;
    return Math.round(haversineMeters(geoPosition, destination));
  }, [destination, geoPosition]);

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
      if (
        origin.isCurrentLocation &&
        haversineMeters({ lat: origin.lat, lng: origin.lng }, geoPosition) >= 5
      ) {
        resetOriginToCurrent({
          lat: geoPosition.lat,
          lng: geoPosition.lng,
          address: origin.address,
        });
      }

      if (status === 'gps-lost' && !simulatedGpsLost) {
        setStatus('guiding');
      }

      // 목적지 25m 이내 도착 자동 판정
      if (
        status === 'guiding' &&
        destination &&
        haversineMeters(geoPosition, destination) <= ARRIVAL_RADIUS_METERS
      ) {
        setStatus('arrived');
        return;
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
    origin.address,
    origin.isCurrentLocation,
    origin.lat,
    origin.lng,
    resetOriginToCurrent,
    setStatus,
    shouldWatchGps,
    simulatedGpsLost,
    speak,
    status,
    steps.length,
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
      speakKey = `step:${selectedRoute.id}:${currentStep.id}`;
      const hasDistanceInInstruction = /\d+\s*(m|km|미터|킬로)/i.test(currentStep.instruction);
      message =
        currentStep.kind === 'walk' && hasDistanceInInstruction
          ? currentStep.instruction
          : `${currentStep.headline}. ${currentStep.instruction}`;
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
    stopTTS();
    resetNavigation();
    resetRouteSession();
    startTransition(() => {
      navigate('/main', { replace: true });
    });
  }, [navigate, resetNavigation, resetRouteSession, startTransition, stopTTS]);

  const handleFindNewRoute = useCallback(() => {
    stopTTS();
    resetNavigation();
    resetRouteSession();
    startTransition(() => {
      navigate('/main', { replace: true });
    });
  }, [navigate, resetNavigation, resetRouteSession, startTransition, stopTTS]);

  const handleReroute = useCallback(() => {
    stopTTS();
    startTransition(() => {
      navigate('/route-select');
    });
  }, [navigate, startTransition, stopTTS]);

  const handleAdvanceStep = useCallback(() => {
    nextStep(steps.length);
  }, [nextStep, steps.length]);

  const handleSimulateGpsLost = useCallback(() => {
    setSimulatedGpsLost(true);
    setStatus('gps-lost');
  }, [setStatus]);

  const handleContinueStopModal = useCallback(() => {
    setShowStopModal(false);
  }, [setShowStopModal]);

  const handleRecoverGps = async () => {
    setIgnoreGpsLoss(false);
    const pos = await requestCurrentPosition();
    if (!pos) return;

    setSimulatedGpsLost(false);
    startTracking();
    setStatus('guiding');
  };

  const handleContinueWithoutGps = () => {
    setSimulatedGpsLost(false);
    setIgnoreGpsLoss(true);
    setStatus('guiding');
  };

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
  const isFinalStep = currentStepIndex >= steps.length - 1;

  return (
    <S.Container>
      <S.TopBar>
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
          <S.InstructionBanner role="alert">
            <S.Headline>위치 확인이 어려워요</S.Headline>
            <S.InstructionText>위치 설정을 확인해 주세요</S.InstructionText>
            <S.SubText>다음 길 안내를 잠시 멈췄어요</S.SubText>
          </S.InstructionBanner>

          <S.GpsLostPlaceholder>
            {geoStatus === 'locating'
              ? '현재 위치를 다시 확인하고 있어요'
              : '위치 권한과 GPS 상태를 확인해 주세요'}
          </S.GpsLostPlaceholder>

          <S.InfoCard>
            <S.CardLabel>위치 확인 필요</S.CardLabel>
            <S.CardTitle>위치 확인 후 다시 안내해요</S.CardTitle>
            <S.CardSubText>{geoError?.message || '선택한 경로는 유지해요'}</S.CardSubText>
          </S.InfoCard>

          <S.BottomActions>
            <Button
              variant="primary"
              fullWidth
              disabled={geoStatus === 'locating'}
              onClick={() => void handleRecoverGps()}
            >
              {geoStatus === 'locating' ? '위치 확인 중...' : '위치 다시 확인'}
            </Button>
            <Button variant="secondary" fullWidth onClick={handleContinueWithoutGps}>
              위치 없이 계속 안내
            </Button>
          </S.BottomActions>
        </>
      ) : isWalkStep ? (
        <Walk
          step={currentStep}
          originCoords={activePosition}
          destination={destination}
          legs={selectedRoute.legs}
          shelters={selectedRoute.shelters}
          liveShelter={liveNearbyShelter}
          remainingDestMeters={remainingDestMeters}
          isFinalStep={isFinalStep}
          onReroute={handleReroute}
          onAdvanceStep={handleAdvanceStep}
          onSimulateGpsLost={handleSimulateGpsLost}
        />
      ) : (
        <Transit
          step={currentStep}
          originCoords={activePosition}
          destination={destination}
          legs={selectedRoute.legs}
          shelters={selectedRoute.shelters}
          liveShelter={liveNearbyShelter}
          onNextStep={handleAdvanceStep}
          onSimulateGpsLost={handleSimulateGpsLost}
        />
      )}

      {showStopModal && (
        <StopGuide onContinue={handleContinueStopModal} onConfirmStop={handleConfirmStop} />
      )}
    </S.Container>
  );
}

export default NavigationPage;
