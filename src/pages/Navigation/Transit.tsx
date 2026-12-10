import { memo, useDeferredValue, useMemo } from 'react';
import Button from '../../components/common/Button';
import MapView from '../../components/map/MapView';
import type { Coordinates, Place } from '../../types/place';
import type { RouteLegDto, RouteStep, ShelterSpot } from '../../types/route';
import * as S from './NavigationPage.styles';

interface TransitProps {
  step: RouteStep;
  originCoords: Coordinates;
  destination: Place;
  legs?: RouteLegDto[];
  shelters?: ShelterSpot[];
  liveShelter?: ShelterSpot | null;
  onNextStep: () => void;
  onSimulateGpsLost: () => void;
}

function Transit({
  step,
  originCoords,
  destination,
  legs,
  shelters,
  liveShelter,
  onNextStep,
  onSimulateGpsLost,
}: TransitProps) {
  const buttonLabel =
    step.actionLabel ||
    (step.kind === 'boarding'
      ? '탔어요'
      : step.kind === 'riding'
        ? '내렸어요'
        : '정류장에 도착했어요');

  const deferredShelter = useDeferredValue(liveShelter ?? step.shelterNearby ?? null);
  const deferredBusStopLabel = useDeferredValue(
    step.stopName ?? (step.busNumber ? `${step.busNumber}번 정류장` : undefined),
  );
  const destinationCoords = useMemo(
    () => ({ lat: destination.lat, lng: destination.lng }),
    [destination.lat, destination.lng],
  );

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
          originCoords={originCoords}
          destinationCoords={destinationCoords}
          destinationName={destination.name}
          legs={legs}
          shelters={shelters}
          shelter={deferredShelter}
          busStopLabel={deferredBusStopLabel}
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

export default memo(Transit);
