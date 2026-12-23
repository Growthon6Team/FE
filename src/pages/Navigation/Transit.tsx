import { memo, useMemo, useState } from 'react';
import { isNightBusOnlyNames, resolveLegBoardingPoint } from '../../api/busArrivalApi';
import { resolveLegSubwayStationName } from '../../api/subwayArrivalApi';
import { ShelterCommaIcon, TransitModeMiniIcon } from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import OtherBusesModal from '../../components/common/OtherBusesModal';
import SubwayArrivalsModal from '../../components/common/SubwayArrivalsModal';
import type { RouteLegDto, RouteStep, ShelterSpot } from '../../types/route';
import { DEFAULT_TRANSIT_COLOR, DEFAULT_TRANSIT_TEXT_COLOR } from '../../utils/transitColors';
import * as S from './NavigationPage.styles';

interface TransitHeaderProps {
  step: RouteStep;
}

interface TransitFooterProps {
  step: RouteStep;
  legs?: RouteLegDto[];
  liveShelter?: ShelterSpot | null;
  onNextStep: () => void;
}

export const TransitHeader = memo(function TransitHeader({ step }: TransitHeaderProps) {
  const badgeColor = step.lineColor || DEFAULT_TRANSIT_COLOR;
  const badgeTextColor = step.lineTextColor || DEFAULT_TRANSIT_TEXT_COLOR;

  const lineBadgeLabel =
    step.lineColor && (step.lineTypeLabel || step.busNumber)
      ? [
          step.lineTypeLabel,
          step.busNumber && step.busNumber !== step.lineTypeLabel ? step.busNumber : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : null;

  const isNightBusOnly =
    step.legType === 'BUS' &&
    isNightBusOnlyNames(
      [step.busNumber, ...(step.otherBusNames ?? [])],
      step.lineTextColor,
    );

  return (
    <S.InstructionBanner aria-live="polite">
      {step.lineColor && lineBadgeLabel && (
        <S.TransitLineBadge $bg={badgeColor} $fg={badgeTextColor}>
          {step.legType === 'BUS' && isNightBusOnly ? (
            <span aria-hidden="true" style={{ fontSize: 15, lineHeight: 1 }}>
              🌙
            </span>
          ) : (
            (step.legType === 'BUS' || step.legType === 'SUBWAY') && (
              <TransitModeMiniIcon legType={step.legType} size={16} />
            )
          )}
          <span>{lineBadgeLabel}</span>
        </S.TransitLineBadge>
      )}
      <S.Headline>{step.headline}</S.Headline>
      <S.InstructionText>{step.instruction}</S.InstructionText>
      <S.SubText>{step.subText}</S.SubText>
    </S.InstructionBanner>
  );
});

export const TransitFooter = memo(function TransitFooter({
  step,
  legs,
  liveShelter,
  onNextStep,
}: TransitFooterProps) {
  const [busModalStepId, setBusModalStepId] = useState<string | null>(null);
  const [subwayModalStepId, setSubwayModalStepId] = useState<string | null>(null);

  const buttonLabel =
    step.actionLabel ||
    (step.kind === 'boarding'
      ? '탔어요'
      : step.kind === 'riding'
        ? '내렸어요'
        : '정류장에 도착했어요');

  const activeShelter = liveShelter ?? step.shelterNearby ?? null;
  const hasShelter = Boolean(activeShelter);

  const targetBusLeg = useMemo(() => {
    if (!legs || step.legType !== 'BUS' || typeof step.legIndex !== 'number') return null;
    if (step.kind === 'to-stop' || step.kind === 'transfer') {
      const next = legs[step.legIndex + 1];
      return next?.legType === 'BUS' ? next : null;
    }
    const curr = legs[step.legIndex];
    return curr?.legType === 'BUS' ? curr : null;
  }, [legs, step.kind, step.legIndex, step.legType]);

  const targetSubwayLeg = useMemo(() => {
    if (!legs || step.legType !== 'SUBWAY' || typeof step.legIndex !== 'number') return null;
    if (step.kind === 'to-stop' || step.kind === 'transfer') {
      const next = legs[step.legIndex + 1];
      return next?.legType === 'SUBWAY' ? next : null;
    }
    const curr = legs[step.legIndex];
    return curr?.legType === 'SUBWAY' ? curr : null;
  }, [legs, step.kind, step.legIndex, step.legType]);

  const boardingPoint = useMemo(() => resolveLegBoardingPoint(targetBusLeg), [targetBusLeg]);
  const boardingStopName = targetBusLeg?.startStopName ?? step.stopName;
  const subwayStationName =
    resolveLegSubwayStationName(targetSubwayLeg) ??
    (step.legType === 'SUBWAY' ? step.stopName ?? null : null);

  const otherBusNames =
    step.legType === 'BUS' && Array.isArray(step.otherBusNames) ? step.otherBusNames : [];
  const hasOtherBuses = otherBusNames.length > 0;
  const canShowSingleBusArrival =
    !hasOtherBuses && step.legType === 'BUS' && step.kind !== 'riding' && Boolean(boardingPoint);
  const canShowSubwayArrival =
    step.legType === 'SUBWAY' && step.kind !== 'riding' && Boolean(subwayStationName);
  const showBusModal = busModalStepId === step.id && (hasOtherBuses || canShowSingleBusArrival);
  const showSubwayModal = subwayModalStepId === step.id && canShowSubwayArrival;
  const badgeColor = step.lineColor || DEFAULT_TRANSIT_COLOR;
  const badgeTextColor = step.lineTextColor || DEFAULT_TRANSIT_TEXT_COLOR;

  return (
    <>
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
        {hasOtherBuses && (
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => setBusModalStepId(step.id)}
          >
            다른 버스 {otherBusNames.length}개 더 보기
          </Button>
        )}
        {canShowSingleBusArrival && (
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => setBusModalStepId(step.id)}
          >
            실시간 도착 정보 보기
          </Button>
        )}
        {canShowSubwayArrival && (
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => setSubwayModalStepId(step.id)}
          >
            실시간 도착 정보 보기
          </Button>
        )}
        <Button variant="primary" fullWidth onClick={onNextStep}>
          {buttonLabel}
        </Button>
      </S.BottomActions>

      <OtherBusesModal
        info={
          showBusModal
            ? {
                representativeName: step.busNumber || targetBusLeg?.routeName || '버스',
                rawRepresentativeName: targetBusLeg?.routeName || step.busNumber || '버스',
                routeTypeLabel: step.lineTypeLabel,
                color: badgeColor,
                textColor: badgeTextColor,
                otherBusNames,
                stopName: boardingStopName,
                boardingLat: boardingPoint?.lat,
                boardingLng: boardingPoint?.lng,
              }
            : null
        }
        onClose={() => setBusModalStepId(null)}
      />

      <SubwayArrivalsModal
        info={
          showSubwayModal && subwayStationName
            ? {
                stationName: subwayStationName,
                lineName: step.busNumber || targetSubwayLeg?.routeName || '전철',
                rawLineName: targetSubwayLeg?.routeName || step.busNumber || null,
                routeType: targetSubwayLeg?.routeType,
                color: badgeColor,
                textColor: badgeTextColor,
              }
            : null
        }
        onClose={() => setSubwayModalStepId(null)}
      />
    </>
  );
});
