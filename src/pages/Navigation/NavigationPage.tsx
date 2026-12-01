import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useSound } from '../../hooks/useSound';
import { useTTS } from '../../hooks/useTTS';
import { useNavigationStore } from '../../store/useNavigationStore';
import { useRouteStore } from '../../store/useRouteStore';
import { haversineMeters } from '../../utils/location';
import Arrived from './Arrived';
import * as S from './NavigationPage.styles';
import StopGuide from './StopGuide';
import Transit from './Transit';
import Walk from './Walk';

const SHELTER_ALERT_RADIUS_METERS = 50;

function NavigationPage() {
  const navigate = useNavigate();

  const origin = useRouteStore((state) => state.origin);
  const destination = useRouteStore((state) => state.destination);
  const selectedRoute = useRouteStore((state) => state.getSelectedRoute());
  const resetOriginToCurrent = useRouteStore((state) => state.resetOriginToCurrent);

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

  const { voiceEnabled, speak, stop: stopTTS, toggleVoice } = useTTS();
  const { notifyAlert } = useSound();

  const steps = selectedRoute?.steps ?? [];
  const currentStep = steps[currentStepIndex] ?? null;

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

  // 실시간 GPS 수신 상태를 이동 안내 상태 및 쉼터 50m 알림에 반영
  useEffect(() => {
    if (!shouldWatchGps) return;

    if (geoStatus === 'lost' || geoStatus === 'error') {
      if (status === 'guiding') {
        setStatus('gps-lost');
      }
      return;
    }

    if (geoStatus === 'active' && geoPosition) {
      if (origin.isCurrentLocation) {
        resetOriginToCurrent({
          lat: geoPosition.lat,
          lng: geoPosition.lng,
          address: origin.address,
        });
      }

      if (status === 'gps-lost' && !simulatedGpsLost) {
        setStatus('guiding');
      }

      const nearbyShelter = selectedRoute?.shelters.find(
        (shelter) =>
          !notifiedShelterIds.includes(shelter.id) &&
          haversineMeters(geoPosition, shelter) <= SHELTER_ALERT_RADIUS_METERS,
      );
      if (nearbyShelter) {
        markShelterNotified(nearbyShelter.id);
        notifyAlert();
      }
    }
  }, [
    geoPosition,
    geoStatus,
    markShelterNotified,
    notifiedShelterIds,
    notifyAlert,
    origin.address,
    origin.isCurrentLocation,
    resetOriginToCurrent,
    selectedRoute?.shelters,
    setStatus,
    shouldWatchGps,
    simulatedGpsLost,
    status,
  ]);

  useEffect(() => {
    if (status === 'arrived' && destination) {
      speak(`목적지 ${destination.name}에 도착했어요.`);
      return;
    }
    if (status === 'gps-lost') {
      speak('위치 확인이 어려워요. 위치 설정을 확인해 주세요.');
      return;
    }
    if (status === 'guiding' && currentStep) {
      speak(`${currentStep.headline}. ${currentStep.instruction}`);
      const shelter = currentStep.shelterNearby;
      if (shelter && !notifiedShelterIds.includes(shelter.id)) {
        markShelterNotified(shelter.id);
        notifyAlert();
      }
    }
  }, [currentStep, destination, markShelterNotified, notifiedShelterIds, notifyAlert, speak, status]);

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

  const handleConfirmStop = () => {
    stopTTS();
    resetNavigation();
    navigate('/main', { replace: true });
  };

  const handleFindNewRoute = () => {
    stopTTS();
    resetNavigation();
    navigate('/main', { replace: true });
  };

  const handleReroute = () => {
    stopTTS();
    navigate('/route-select');
  };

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

  const handleSimulateGpsLost = () => {
    setSimulatedGpsLost(true);
    setStatus('gps-lost');
  };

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
          destination={destination}
          isFinalStep={isFinalStep}
          onReroute={handleReroute}
          onAdvanceStep={() => nextStep(steps.length)}
          onSimulateGpsLost={handleSimulateGpsLost}
        />
      ) : (
        <Transit
          step={currentStep}
          destination={destination}
          onNextStep={() => nextStep(steps.length)}
          onSimulateGpsLost={handleSimulateGpsLost}
        />
      )}

      {showStopModal && (
        <StopGuide
          onContinue={() => setShowStopModal(false)}
          onConfirmStop={handleConfirmStop}
        />
      )}
    </S.Container>
  );
}

export default NavigationPage;
