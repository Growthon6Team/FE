import { memo, useDeferredValue, useMemo } from 'react';
import { ShelterCommaIcon } from '../../components/common/BrandIcons';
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
}

function Transit({
  step,
  originCoords,
  destination,
  legs,
  shelters,
  liveShelter,
  onNextStep,
}: TransitProps) {
  const buttonLabel =
    step.actionLabel ||
    (step.kind === 'boarding'
      ? '탔어요'
      : step.kind === 'riding'
        ? '내렸어요'
        : '정류장에 도착했어요');

  const activeShelter = liveShelter ?? step.shelterNearby ?? null;
  const hasShelter = Boolean(activeShelter);
  const deferredShelter = useDeferredValue(activeShelter);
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

      <S.MapSlot $compact={hasShelter}>
        <MapView
          mode="transit"
          originCoords={originCoords}
          destinationCoords={destinationCoords}
          destinationName={destination.name}
          legs={legs}
          shelters={shelters}
          shelter={deferredShelter}
          busStopLabel={deferredBusStopLabel}
          minHeight={hasShelter ? 290 : 420}
        />
      </S.MapSlot>

      {hasShelter && (
        <S.InfoCard $highlight>
          <ShelterCommaIcon size={50} withBorder />
          <S.InfoCardBody>
            <S.CardLabel>쉼터 50m 이내 접근 알림</S.CardLabel>
            <S.CardTitle>
              {activeShelter?.name} · {activeShelter?.distanceMeters}m
            </S.CardTitle>
            <S.CardSubText>{step.cardSubText}</S.CardSubText>
          </S.InfoCardBody>
        </S.InfoCard>
      )}

      <S.BottomActions>
        <Button variant="primary" fullWidth onClick={onNextStep}>
          {buttonLabel}
        </Button>
      </S.BottomActions>
    </>
  );
}

export default memo(Transit);
