import { memo, useDeferredValue, useMemo } from 'react';
import { ShelterCommaIcon } from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import MapView from '../../components/map/MapView';
import type { Coordinates, Place } from '../../types/place';
import type { RouteLegDto, RouteStep, ShelterSpot } from '../../types/route';
import * as S from './NavigationPage.styles';

interface WalkProps {
  step: RouteStep;
  originCoords: Coordinates;
  destination: Place;
  legs?: RouteLegDto[];
  shelters?: ShelterSpot[];
  liveShelter?: ShelterSpot | null;
  remainingDestMeters?: number | null;
  onReroute: () => void;
}

function Walk({
  step,
  originCoords,
  destination,
  legs,
  shelters,
  liveShelter,
  remainingDestMeters,
  onReroute,
}: WalkProps) {
  const activeShelter = liveShelter ?? step.shelterNearby ?? null;
  const hasShelter = Boolean(activeShelter);
  const deferredShelter = useDeferredValue(activeShelter);
  const destinationCoords = useMemo(
    () => ({ lat: destination.lat, lng: destination.lng }),
    [destination.lat, destination.lng],
  );

  const cardLabel = liveShelter ? '쉼터 50m 이내 접근 알림' : step.cardLabel;
  const cardTitle = liveShelter
    ? `${liveShelter.name} · ${liveShelter.distanceMeters}m`
    : step.cardTitle;
  const cardSubText =
    liveShelter && typeof remainingDestMeters === 'number'
      ? `목적지까지 약 ${Math.max(1, Math.round(remainingDestMeters / 65))}분 남았어요`
      : step.cardSubText;

  return (
    <>
      <S.InstructionBanner aria-live="polite">
        <S.Headline>{step.headline}</S.Headline>
        <S.InstructionText>{step.instruction}</S.InstructionText>
        <S.SubText>{step.subText}</S.SubText>
      </S.InstructionBanner>

      <S.MapSlot $compact={hasShelter}>
        <MapView
          mode="walk"
          originCoords={originCoords}
          destinationCoords={destinationCoords}
          destinationName={destination.name}
          legs={legs}
          shelters={shelters}
          shelter={deferredShelter}
          minHeight={hasShelter ? 290 : 400}
        />
      </S.MapSlot>

      {hasShelter && (
        <S.InfoCard $highlight>
          <ShelterCommaIcon size={52} withBorder />
          <S.InfoCardBody>
            <S.CardLabel>{cardLabel}</S.CardLabel>
            <S.CardTitle>{cardTitle}</S.CardTitle>
            <S.CardSubText>{cardSubText}</S.CardSubText>
          </S.InfoCardBody>
        </S.InfoCard>
      )}

      <S.BottomActions>
        <Button
          variant={step.kind === 'final-walk' ? 'primary' : 'secondary'}
          fullWidth
          onClick={onReroute}
        >
          길 다시 찾기
        </Button>
      </S.BottomActions>
    </>
  );
}

export default memo(Walk);
