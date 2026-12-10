import { memo, useDeferredValue, useMemo } from 'react';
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
  isFinalStep: boolean;
  onReroute: () => void;
  onAdvanceStep: () => void;
  onSimulateGpsLost: () => void;
}

function Walk({
  step,
  originCoords,
  destination,
  legs,
  shelters,
  liveShelter,
  remainingDestMeters,
  isFinalStep,
  onReroute,
  onAdvanceStep,
  onSimulateGpsLost,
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

      <S.MapSlot>
        <MapView
          mode="walk"
          originCoords={originCoords}
          destinationCoords={destinationCoords}
          destinationName={destination.name}
          legs={legs}
          shelters={shelters}
          shelter={deferredShelter}
        />
      </S.MapSlot>

      <S.InfoCard $highlight={hasShelter}>
        <S.CardLabel>{cardLabel}</S.CardLabel>
        <S.CardTitle>{cardTitle}</S.CardTitle>
        <S.CardSubText>{cardSubText}</S.CardSubText>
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

export default memo(Walk);
