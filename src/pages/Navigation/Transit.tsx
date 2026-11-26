import Button from '../../components/common/Button';
import MapView from '../../components/map/MapView';
import type { Place } from '../../types/place';
import type { RouteStep } from '../../types/route';
import * as S from './NavigationPage.styles';

interface TransitProps {
  step: RouteStep;
  destination: Place;
  onNextStep: () => void;
  onSimulateGpsLost: () => void;
}

function Transit({ step, destination, onNextStep, onSimulateGpsLost }: TransitProps) {
  const buttonLabel =
    step.actionLabel ||
    (step.kind === 'boarding'
      ? '탔어요'
      : step.kind === 'riding'
        ? '내렸어요'
        : '정류장에 도착했어요');

  return (
    <>
      <S.InstructionBanner aria-live="polite">
        <S.Headline>{step.headline}</S.Headline>
        <S.InstructionText>{step.instruction}</S.InstructionText>
        <S.SubText>{step.subText}</S.SubText>
      </S.InstructionBanner>

      <S.MapSlot>
        <MapView
          mode="transit"
          destinationName={destination.name}
          shelter={step.shelterNearby ?? null}
          busStopLabel={step.stopName ?? (step.busNumber ? `${step.busNumber}번 정류장` : undefined)}
        />
      </S.MapSlot>

      <S.InfoCard>
        <S.CardLabel>{step.cardLabel}</S.CardLabel>
        <S.CardTitle>{step.cardTitle}</S.CardTitle>
        <S.CardSubText>{step.cardSubText}</S.CardSubText>
      </S.InfoCard>

      <S.BottomActions>
        <Button variant="primary" fullWidth onClick={onNextStep}>
          {buttonLabel}
        </Button>

        <S.SimulationBar aria-label="안내 상태 테스트">
          <S.SimButton type="button" onClick={onSimulateGpsLost}>
            위치 끊김 테스트
          </S.SimButton>
        </S.SimulationBar>
      </S.BottomActions>
    </>
  );
}

export default Transit;
