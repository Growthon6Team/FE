import { memo, useMemo } from 'react';
import { isNightBusOnlyNames, resolveLegBoardingPoint } from '../../api/busArrivalApi';
import { resolveLegSubwayStationName } from '../../api/subwayArrivalApi';
import { ShelterCommaIcon, TransitModeMiniIcon } from '../../components/common/BrandIcons';
import OtherBusesModal from '../../components/common/OtherBusesModal';
import SubwayArrivalsModal from '../../components/common/SubwayArrivalsModal';
import type { RouteLegDto, RouteStep, ShelterSpot } from '../../types/route';
import {
  DEFAULT_TRANSIT_COLOR,
  DEFAULT_TRANSIT_TEXT_COLOR,
  formatShortTransitName,
} from '../../utils/transitColors';
import * as S from './NavigationPage.styles';

interface TransitHeaderProps {
  step: RouteStep;
  legs?: RouteLegDto[];
  liveRemainingStops?: number | null;
  onOpenArrivalModal: () => void;
}

interface TransitFooterProps {
  step: RouteStep;
  legs?: RouteLegDto[];
  liveShelter?: ShelterSpot | null;
  canGoPrevStep: boolean;
  arrivalModalOpen: boolean;
  onCloseArrivalModal: () => void;
  onNextStep: () => void;
  onPrevStep: () => void;
}

function resolveTransitArrivalTargets(step: RouteStep, legs?: RouteLegDto[]) {
  const targetBusLeg = (() => {
    if (!legs || step.legType !== 'BUS' || typeof step.legIndex !== 'number') return null;
    if (step.kind === 'to-stop' || step.kind === 'transfer') {
      const next = legs[step.legIndex + 1];
      return next?.legType === 'BUS' ? next : null;
    }
    const curr = legs[step.legIndex];
    return curr?.legType === 'BUS' ? curr : null;
  })();

  const targetSubwayLeg = (() => {
    if (!legs || step.legType !== 'SUBWAY' || typeof step.legIndex !== 'number') return null;
    if (step.kind === 'to-stop' || step.kind === 'transfer') {
      const next = legs[step.legIndex + 1];
      return next?.legType === 'SUBWAY' ? next : null;
    }
    const curr = legs[step.legIndex];
    return curr?.legType === 'SUBWAY' ? curr : null;
  })();

  const boardingPoint = resolveLegBoardingPoint(targetBusLeg);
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

  const arrivalButtonLabel = hasOtherBuses
    ? `다른 버스 ${otherBusNames.length}개 더 보기`
    : canShowSingleBusArrival || canShowSubwayArrival
      ? '실시간 도착 정보 보기'
      : null;

  return {
    targetBusLeg,
    targetSubwayLeg,
    boardingPoint,
    boardingStopName,
    subwayStationName,
    otherBusNames,
    hasOtherBuses,
    canShowSingleBusArrival,
    canShowSubwayArrival,
    arrivalButtonLabel,
  };
}

function formatCleanSubText(
  step: RouteStep,
  liveRemainingStops?: number | null,
): string {
  if (step.kind === 'riding' && typeof liveRemainingStops === 'number') {
    if (liveRemainingStops <= 0) {
      return step.legType === 'SUBWAY' ? '이번 역에서 내리세요' : '이번 정거장에서 내리세요';
    }
    return `${liveRemainingStops}정거장 남았어요`;
  }

  if (step.kind === 'to-stop' || step.kind === 'transfer') {
    const shortLine = formatShortTransitName(step.busNumber);
    if (shortLine) {
      const displayLine =
        step.legType === 'BUS' && /^\d+[A-Za-z-]*$/.test(shortLine) ? `${shortLine}번` : shortLine;
      return `다음 · ${displayLine} 탑승`;
    }
  }

  return step.subText;
}

export const TransitHeader = memo(function TransitHeader({
  step,
  legs,
  liveRemainingStops,
  onOpenArrivalModal,
}: TransitHeaderProps) {
  const badgeColor = step.lineColor || DEFAULT_TRANSIT_COLOR;
  const badgeTextColor = step.lineTextColor || DEFAULT_TRANSIT_TEXT_COLOR;

  const shortBusNumber = formatShortTransitName(step.busNumber);
  const modeLabel = step.legType === 'SUBWAY' ? '전철' : '버스';
  const lineBadgeLabel = step.lineColor
    ? shortBusNumber
      ? `${modeLabel} : ${shortBusNumber}`
      : modeLabel
    : null;

  const isNightBusOnly =
    step.legType === 'BUS' &&
    isNightBusOnlyNames(
      [step.busNumber, ...(step.otherBusNames ?? [])],
      step.lineTextColor,
    );

  const { arrivalButtonLabel } = useMemo(
    () => resolveTransitArrivalTargets(step, legs),
    [legs, step],
  );

  const showInstruction = step.kind !== 'to-stop' && Boolean(step.instruction?.trim());
  const displaySubText = formatCleanSubText(step, liveRemainingStops);
  const displayHeadline =
    step.kind === 'boarding' || step.kind === 'riding'
      ? shortBusNumber
        ? step.legType === 'BUS' && !shortBusNumber.includes('버스')
          ? /^\d+[A-Za-z-]*$/.test(shortBusNumber)
            ? `${shortBusNumber}번 버스`
            : `${shortBusNumber} 버스`
          : shortBusNumber
        : step.headline
      : step.headline;

  return (
    <S.InstructionBanner aria-live="polite">
      {((step.lineColor && lineBadgeLabel) || arrivalButtonLabel) && (
        <S.BannerBadgeRow>
          {step.lineColor && lineBadgeLabel ? (
            <S.TransitLineBadge $bg={badgeColor} $fg={badgeTextColor}>
              {step.legType === 'BUS' && isNightBusOnly ? (
                <span aria-hidden="true" style={{ fontSize: 19, lineHeight: 1 }}>
                  🌙
                </span>
              ) : (
                (step.legType === 'BUS' || step.legType === 'SUBWAY') && (
                  <TransitModeMiniIcon legType={step.legType} size={20} />
                )
              )}
              <span>{lineBadgeLabel}</span>
            </S.TransitLineBadge>
          ) : (
            <span />
          )}

          {arrivalButtonLabel && (
            <S.BannerArrivalButton type="button" onClick={onOpenArrivalModal}>
              <span>{arrivalButtonLabel}</span>
              <S.BannerArrivalChevron aria-hidden="true">▾</S.BannerArrivalChevron>
            </S.BannerArrivalButton>
          )}
        </S.BannerBadgeRow>
      )}
      <S.Headline>{displayHeadline}</S.Headline>
      {showInstruction && <S.InstructionText>{step.instruction}</S.InstructionText>}
      {displaySubText && <S.SubText>{displaySubText}</S.SubText>}
    </S.InstructionBanner>
  );
});

export const TransitFooter = memo(function TransitFooter({
  step,
  legs,
  liveShelter,
  canGoPrevStep,
  arrivalModalOpen,
  onCloseArrivalModal,
  onNextStep,
  onPrevStep,
}: TransitFooterProps) {
  const buttonLabel =
    step.actionLabel ||
    (step.kind === 'boarding'
      ? '탔어요'
      : step.kind === 'riding'
        ? '내렸어요'
        : '정류장에 도착했어요');

  const activeShelter = liveShelter ?? step.shelterNearby ?? null;
  const hasShelter = Boolean(activeShelter);

  const {
    targetBusLeg,
    targetSubwayLeg,
    boardingPoint,
    boardingStopName,
    subwayStationName,
    otherBusNames,
    hasOtherBuses,
    canShowSingleBusArrival,
    canShowSubwayArrival,
  } = useMemo(() => resolveTransitArrivalTargets(step, legs), [legs, step]);

  const showBusModal = arrivalModalOpen && (hasOtherBuses || canShowSingleBusArrival);
  const showSubwayModal = arrivalModalOpen && canShowSubwayArrival;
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
        <S.TransitActionRow>
          <S.TransitPrevStepButton
            type="button"
            disabled={!canGoPrevStep}
            onClick={onPrevStep}
          >
            이전 단계로
          </S.TransitPrevStepButton>
          <S.TransitPrimaryAction type="button" onClick={onNextStep}>
            {buttonLabel}
          </S.TransitPrimaryAction>
        </S.TransitActionRow>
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
        onClose={onCloseArrivalModal}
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
        onClose={onCloseArrivalModal}
      />
    </>
  );
});
