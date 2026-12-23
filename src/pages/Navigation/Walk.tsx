import { memo } from 'react';
import { ShelterCommaIcon } from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import type { RouteStep, ShelterSpot } from '../../types/route';
import * as S from './NavigationPage.styles';

interface WalkHeaderProps {
  step: RouteStep;
  remainingDestMeters?: number | null;
}

interface WalkFooterProps {
  step: RouteStep;
  liveShelter?: ShelterSpot | null;
  remainingDestMeters?: number | null;
  onReroute: () => void;
}

function formatRemainingDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)}km`;
  }
  return `${Math.max(1, Math.round(meters))}m`;
}

export const WalkHeader = memo(function WalkHeader({
  step,
  remainingDestMeters,
}: WalkHeaderProps) {
  const displayHeadline =
    step.kind === 'final-walk' && typeof remainingDestMeters === 'number'
      ? `목적지까지 ${formatRemainingDistance(remainingDestMeters)}`
      : step.headline;

  return (
    <S.InstructionBanner aria-live="polite">
      <S.Headline>{displayHeadline}</S.Headline>
      <S.InstructionText>{step.instruction}</S.InstructionText>
      <S.SubText>{step.subText}</S.SubText>
    </S.InstructionBanner>
  );
});

export const WalkFooter = memo(function WalkFooter({
  step,
  liveShelter,
  remainingDestMeters,
  onReroute,
}: WalkFooterProps) {
  const activeShelter = liveShelter ?? step.shelterNearby ?? null;
  const hasShelter = Boolean(activeShelter);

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
});
