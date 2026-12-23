import { useEffect, useMemo, useState } from 'react';
import styled from 'styled-components';
import {
  ARRIVAL_FETCH_ERROR_TEXT,
  NON_SEOUL_BUS_UNAVAILABLE_TEXT,
  fetchBusArrivals,
  findBusArrivalMatch,
  formatIntervalText,
  isInactiveArrivalMessage,
  isNightBusOnlyNames,
  isRedArrivalMessage,
  sortBusItemsByArrival,
} from '../../api/busArrivalApi';
import { isCanceledError } from '../../types/api';
import type { BusArrivalItemDto, BusArrivalsResponseDto } from '../../types/route';
import {
  DEFAULT_TRANSIT_COLOR,
  DEFAULT_TRANSIT_TEXT_COLOR,
  formatShortTransitName,
} from '../../utils/transitColors';
import { TransitModeMiniIcon } from './BrandIcons';
import Button from './Button';

export interface OtherBusesInfo {
  representativeName: string;
  rawRepresentativeName?: string;
  routeTypeLabel?: string;
  color: string;
  textColor: string;
  otherBusNames: string[];
  stopName?: string | null;
  boardingLat?: number;
  boardingLng?: number;
}

interface OtherBusesModalProps {
  info: OtherBusesInfo | null;
  onClose: () => void;
}

interface ArrivalFetchResult {
  baseKey: string;
  key: string;
  status: 'success' | 'error';
  data: BusArrivalsResponseDto | null;
}

const SheetBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background-color: rgba(13, 42, 82, 0.56);
`;

const SheetCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: var(--app-max-width);
  max-height: 82dvh;
  padding: 24px 20px 26px;
  border-radius: 20px 20px 0 0;
  background-color: var(--color-bg-surface);
  box-shadow: 0 -8px 28px rgba(13, 42, 82, 0.25);
  overflow-y: auto;
`;

const SheetHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const SheetTitleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
`;

const SheetTitle = styled.h2`
  font-size: 24px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
  letter-spacing: -0.02em;
`;

const RefreshButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  border: 1.5px solid var(--color-border-soft);
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-subtle);
  color: var(--color-text-brand);
  font-size: 14px;
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
  flex-shrink: 0;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  &:active:not(:disabled) {
    background-color: var(--color-bg-muted);
  }
`;

const SheetSubText = styled.p`
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-secondary);
  line-height: 1.4;
`;

const ErrorNotice = styled.p`
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background-color: rgba(185, 28, 28, 0.08);
  color: #b91c1c;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
`;

const SectionBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const SectionLabel = styled.span`
  font-size: 17px;
  font-weight: 800;
  color: var(--color-text-secondary);
`;

const RepresentativeCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 2px solid var(--color-border-soft);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-subtle);
`;

const RepresentativeTopRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

const RepresentativeBadge = styled.div<{ $bg: string; $fg: string }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: var(--radius-md);
  background-color: ${({ $bg }) => $bg};
  color: ${({ $fg }) => $fg};
  font-size: 22px;
  font-weight: 800;
  line-height: 1.2;
`;

const IntervalText = styled.span`
  font-size: 16px;
  font-weight: 800;
  color: var(--color-text-secondary);
  white-space: nowrap;
`;

const OtherBusList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const OtherBusItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 12px 16px;
  border: 2px solid var(--color-border-soft);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-subtle);
`;

const BusNumberRow = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px;
`;

const BusNumberText = styled.span`
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.25;
`;

const ArrivalLines = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const ArrivalLine = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.35;
`;

const ArrivalPrimary = styled.span<{ $tone?: 'danger' | 'muted' | 'default' }>`
  color: ${({ $tone }) =>
    $tone === 'danger'
      ? '#d92d20'
      : $tone === 'muted'
        ? 'var(--color-text-muted)'
        : 'var(--color-text-brand)'};
  font-weight: 800;
`;

const ArrivalSecondary = styled.span<{ $tone?: 'danger' | 'muted' | 'default' }>`
  color: ${({ $tone }) =>
    $tone === 'danger'
      ? '#d92d20'
      : $tone === 'muted'
        ? 'var(--color-text-muted)'
        : 'var(--color-text-secondary)'};
  font-weight: ${({ $tone }) => ($tone === 'danger' ? 800 : 700)};
`;

const ArrivalPrefix = styled.span`
  color: var(--color-text-secondary);
  font-weight: 700;
`;

const LowFloorBadge = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background-color: #e6f4ea;
  border: 1px solid #1b7a3e;
  color: #145a2d;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
`;

const ArrivalHintText = styled.span<{ $tone?: 'warning' | 'muted' }>`
  font-size: 15px;
  font-weight: 700;
  color: ${({ $tone }) => ($tone === 'warning' ? '#ea580c' : 'var(--color-text-secondary)')};
  line-height: 1.35;
`;

function renderArrivalDetails(
  arrival: BusArrivalItemDto | null,
  isLoading: boolean,
  hasLoadedData: boolean,
) {
  if (isLoading && !hasLoadedData) {
    return <ArrivalHintText>도착 정보 확인 중...</ArrivalHintText>;
  }
  if (!hasLoadedData) {
    return null;
  }
  if (!arrival || !arrival.found) {
    return <ArrivalHintText $tone="warning">{NON_SEOUL_BUS_UNAVAILABLE_TEXT}</ArrivalHintText>;
  }

  const isFirstInactive = isInactiveArrivalMessage(arrival.arrivalMsg1);
  const isSecondInactive = isInactiveArrivalMessage(arrival.arrivalMsg2);
  const firstTone = isRedArrivalMessage(arrival.arrivalMsg1)
    ? 'danger'
    : isFirstInactive
      ? 'muted'
      : 'default';
  const secondTone = isRedArrivalMessage(arrival.arrivalMsg2)
    ? 'danger'
    : isSecondInactive
      ? 'muted'
      : 'default';

  if (!arrival.arrivalMsg1 && !arrival.arrivalMsg2) {
    return <ArrivalHintText>도착 예정 정보 없음</ArrivalHintText>;
  }

  return (
    <ArrivalLines>
      {arrival.arrivalMsg1 ? (
        <ArrivalLine>
          <ArrivalPrimary $tone={firstTone}>{arrival.arrivalMsg1}</ArrivalPrimary>
          {arrival.lowFloor1 && !isFirstInactive && <LowFloorBadge>저상버스</LowFloorBadge>}
        </ArrivalLine>
      ) : null}
      {arrival.arrivalMsg2 ? (
        <ArrivalLine>
          <ArrivalPrefix>다음 ·</ArrivalPrefix>
          <ArrivalSecondary $tone={secondTone}>{arrival.arrivalMsg2}</ArrivalSecondary>
          {arrival.lowFloor2 && !isSecondInactive && <LowFloorBadge>저상버스</LowFloorBadge>}
        </ArrivalLine>
      ) : null}
    </ArrivalLines>
  );
}

function OtherBusesModal({ info, onClose }: OtherBusesModalProps) {
  const [refreshTick, setRefreshTick] = useState(0);
  const [arrivalResult, setArrivalResult] = useState<ArrivalFetchResult | null>(null);

  useEffect(() => {
    if (!info) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [info, onClose]);

  const rawRepName = info ? (info.rawRepresentativeName || info.representativeName).trim() : '';
  const rawQueryBusNames = useMemo(() => {
    if (!info) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of [rawRepName, ...info.otherBusNames]) {
      const trimmed = raw.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        list.push(trimmed);
      }
    }
    return list;
  }, [info, rawRepName]);

  const canFetchArrivals = Boolean(
    info &&
      typeof info.boardingLat === 'number' &&
      Number.isFinite(info.boardingLat) &&
      typeof info.boardingLng === 'number' &&
      Number.isFinite(info.boardingLng),
  );

  const baseKey =
    canFetchArrivals && info
      ? `${info.stopName ?? ''}|${info.boardingLat}|${info.boardingLng}|${rawQueryBusNames.join(',')}`
      : null;

  const requestKey = baseKey ? `${baseKey}|${refreshTick}` : null;

  useEffect(() => {
    if (
      !baseKey ||
      !requestKey ||
      !info ||
      typeof info.boardingLat !== 'number' ||
      typeof info.boardingLng !== 'number'
    ) {
      return;
    }

    const controller = new AbortController();
    const bypassCache = refreshTick > 0;

    void fetchBusArrivals({
      stopName: info.stopName,
      lat: info.boardingLat,
      lng: info.boardingLng,
      busNames: rawQueryBusNames,
      signal: controller.signal,
      bypassCache,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setArrivalResult({ baseKey, key: requestKey, status: 'success', data });
      })
      .catch((err) => {
        if (isCanceledError(err) || controller.signal.aborted) return;
        setArrivalResult((prev) => ({
          baseKey,
          key: requestKey,
          status: 'error',
          data: prev?.baseKey === baseKey ? prev.data : null,
        }));
      });

    return () => {
      controller.abort();
    };
  }, [baseKey, info, rawQueryBusNames, refreshTick, requestKey]);

  if (!info) return null;

  const repColor = info.color || DEFAULT_TRANSIT_COLOR;
  const repTextColor = info.textColor || DEFAULT_TRANSIT_TEXT_COLOR;
  const formattedRepresentativeName =
    formatShortTransitName(info.representativeName) || info.representativeName;

  const otherBusItems = (() => {
    const seen = new Set<string>();
    const items: Array<{ rawName: string; displayName: string }> = [];
    for (const rawName of info.otherBusNames) {
      const displayName = formatShortTransitName(rawName) || rawName;
      if (!displayName || seen.has(displayName)) continue;
      seen.add(displayName);
      items.push({ rawName, displayName });
    }
    return items;
  })();

  const hasOtherBuses = otherBusItems.length > 0;
  const isLoading = Boolean(requestKey && arrivalResult?.key !== requestKey);
  const isError = Boolean(
    requestKey && arrivalResult?.key === requestKey && arrivalResult.status === 'error',
  );
  const loadedData =
    baseKey && arrivalResult?.baseKey === baseKey ? arrivalResult.data : null;
  const hasLoadedData = Boolean(loadedData && !isError);
  const sortedOtherBusItems = sortBusItemsByArrival(
    otherBusItems,
    hasLoadedData ? loadedData?.buses : null,
  );
  const isNightBusOnly = isNightBusOnlyNames(
    rawQueryBusNames,
    info.textColor,
    hasLoadedData ? loadedData?.buses : null,
  );

  const repArrival = findBusArrivalMatch(loadedData?.buses, rawRepName);
  const repIntervalText = repArrival?.found ? formatIntervalText(repArrival.intervalMinutes) : null;

  return (
    <SheetBackdrop
      role="dialog"
      aria-modal="true"
      aria-labelledby="other-buses-modal-title"
      onClick={onClose}
    >
      <SheetCard onClick={(event) => event.stopPropagation()}>
        <SheetHeader>
          <SheetTitleRow>
            <SheetTitle id="other-buses-modal-title">
              {hasOtherBuses ? '이 버스도 탈 수 있어요!' : '버스 실시간 도착 정보'}
            </SheetTitle>
            {canFetchArrivals && (
              <RefreshButton
                type="button"
                disabled={isLoading}
                onClick={() => setRefreshTick((prev) => prev + 1)}
              >
                {isLoading ? '조회 중...' : '새로고침'}
              </RefreshButton>
            )}
          </SheetTitleRow>
          <SheetSubText>
            {info.stopName
              ? hasOtherBuses
                ? `${info.stopName}에서 같은 구간으로 이동하는 버스예요`
                : `${info.stopName} 정류장 실시간 도착 정보예요`
              : '같은 구간으로 이동할 수 있는 버스 목록이에요'}
          </SheetSubText>
        </SheetHeader>

        {isError && <ErrorNotice role="status">{ARRIVAL_FETCH_ERROR_TEXT}</ErrorNotice>}

        <SectionBlock>
          <SectionLabel>안내 버스</SectionLabel>
          <RepresentativeCard>
            <RepresentativeTopRow>
              <RepresentativeBadge $bg={repColor} $fg={repTextColor}>
                {isNightBusOnly ? (
                  <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1 }}>
                    🌙
                  </span>
                ) : (
                  <TransitModeMiniIcon legType="BUS" size={22} />
                )}
                <span>{formattedRepresentativeName}</span>
              </RepresentativeBadge>
              {repIntervalText && <IntervalText>{repIntervalText}</IntervalText>}
            </RepresentativeTopRow>
            {renderArrivalDetails(repArrival, isLoading, hasLoadedData)}
          </RepresentativeCard>
        </SectionBlock>

        {hasOtherBuses && (
          <SectionBlock>
            <SectionLabel>대체 버스 ({sortedOtherBusItems.length}개)</SectionLabel>
            <OtherBusList>
              {sortedOtherBusItems.map(({ rawName, displayName }) => {
                const arrival = findBusArrivalMatch(loadedData?.buses, rawName);
                const intervalText = arrival?.found
                  ? formatIntervalText(arrival.intervalMinutes)
                  : null;

                return (
                  <OtherBusItem key={displayName}>
                    <BusNumberRow>
                      <BusNumberText>{displayName}</BusNumberText>
                      {intervalText && <IntervalText>{intervalText}</IntervalText>}
                    </BusNumberRow>
                    {renderArrivalDetails(arrival, isLoading, hasLoadedData)}
                  </OtherBusItem>
                );
              })}
            </OtherBusList>
          </SectionBlock>
        )}

        <Button variant="primary" fullWidth onClick={onClose}>
          닫기
        </Button>
      </SheetCard>
    </SheetBackdrop>
  );
}

export default OtherBusesModal;
