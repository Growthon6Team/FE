import Button from '../../components/common/Button';
import MapView from '../../components/map/MapView';
import type { Place } from '../../types/place';
import type { RouteStep } from '../../types/route';
import * as S from './NavigationPage.styles';

interface WalkProps {
  step: RouteStep;
  destination: Place;
  isFinalStep: boolean;
  onReroute: () => void;
  onAdvanceStep: () => void;
  onSimulateGpsLost: () => void;
}

function Walk({
  step,
  destination,
  isFinalStep,
  onReroute,
  onAdvanceStep,
  onSimulateGpsLost,
}: WalkProps) {
  const hasShelter = Boolean(step.shelterNearby);

  return (
    <>
      <S.InstructionBanner aria-live="polite">
        <S.Headline>{step.headline}</S.Headline>
        <S.InstructionText>{step.instruction}</S.InstructionText>
        <S.SubText>{step.subText}</S.SubText>
      </S.InstructionBanner>

      <S.MapSlot>
        <MapView
          mode="walk"
          destinationName={destination.name}
          shelter={step.shelterNearby ?? null}
        />
      </S.MapSlot>

      <S.InfoCard $highlight={hasShelter}>
        <S.CardLabel>{step.cardLabel}</S.CardLabel>
        <S.CardTitle>{step.cardTitle}</S.CardTitle>
        <S.CardSubText>{step.cardSubText}</S.CardSubText>
      </S.InfoCard>

      <S.BottomActions>
        <Button variant="primary" fullWidth onClick={onReroute}>
          길 다시 찾기
        </Button>

        <S.SimulationBar aria-label="안내 단계 테스트">
          <S.SimButton type="button" onClick={onAdvanceStep}>
            {isFinalStep ? '도착 화면 보기' : '다음 도보 구간'}
          </S.SimButton>
          <S.SimButton type="button" onClick={onSimulateGpsLost}>
            위치 끊김 테스트
          </S.SimButton>
        </S.SimulationBar>
      </S.BottomActions>
    </>
  );
}

export default Walk;
