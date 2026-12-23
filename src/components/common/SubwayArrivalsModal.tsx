import { useEffect, useState } from 'react';
import styled from 'styled-components';
import {
  SUBWAY_ARRIVAL_ERROR_TEXT,
  fetchSubwayArrivals,
  formatSubwayArrivalMessage,
  formatSubwayDirectionLabel,
  formatSubwayIntervalText,
  isInactiveArrivalMessage,
  isSubwayRedArrivalMessage,
  sortSubwayArrivals,
} from '../../api/subwayArrivalApi';
import { isCanceledError } from '../../types/api';
import type { SubwayArrivalsResponseDto } from '../../types/route';
import {
  DEFAULT_TRANSIT_COLOR,
  DEFAULT_TRANSIT_TEXT_COLOR,
  formatShortTransitName,
} from '../../utils/transitColors';
import { TransitModeMiniIcon } from './BrandIcons';
import Button from './Button';

export interface SubwayArrivalsInfo {
  stationName: string;
  lineName: string;
  rawLineName?: string | null;
  routeType?: string | number | null;
  color: string;
  textColor: string;
}

interface SubwayArrivalsModalProps {
  info: SubwayArrivalsInfo | null;
  onClose: () => void;
}

interface SubwayFetchResult {
  baseKey: string;
  key: string;
  status: 'success' | 'error';
  data: SubwayArrivalsResponseDto | null;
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

const ArrivalList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const ArrivalCard = styled.li`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  padding: 14px 16px;
  border: 2px solid var(--color-border-soft);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-subtle);
`;

const TopRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

const LineBadge = styled.div<{ $bg: string; $fg: string }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 13px;
  border-radius: var(--radius-md);
  background-color: ${({ $bg }) => $bg};
  color: ${({ $fg }) => $fg};
  font-size: 20px;
  font-weight: 800;
  line-height: 1.2;
`;

const IntervalText = styled.span`
  font-size: 16px;
  font-weight: 800;
  color: var(--color-text-secondary);
  white-space: nowrap;
`;

const DirectionText = styled.span`
  font-size: 15px;
  font-weight: 800;
  color: var(--color-text-brand);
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

const TagBadge = styled.span<{ $tone?: 'express' | 'last' }>`
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background-color: ${({ $tone }) => ($tone === 'last' ? '#fef2f2' : '#eff6ff')};
  border: 1px solid ${({ $tone }) => ($tone === 'last' ? '#d92d20' : '#1d4ed8')};
  color: ${({ $tone }) => ($tone === 'last' ? '#b91c1c' : '#1e40af')};
  font-size: 13px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
`;

const HintText = styled.span`
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-secondary);
  line-height: 1.35;
`;

function SubwayArrivalsModal({ info, onClose }: SubwayArrivalsModalProps) {
  const [refreshTick, setRefreshTick] = useState(0);
  const [result, setResult] = useState<SubwayFetchResult | null>(null);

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

  const baseKey = info
    ? `${info.stationName}|${info.rawLineName ?? info.lineName}|${info.routeType ?? ''}`
    : null;
  const requestKey = baseKey ? `${baseKey}|${refreshTick}` : null;

  useEffect(() => {
    if (!baseKey || !requestKey || !info) return;

    const controller = new AbortController();
    const bypassCache = refreshTick > 0;

    void fetchSubwayArrivals({
      stationName: info.stationName,
      lineName: info.rawLineName ?? info.lineName,
      routeType: info.routeType,
      signal: controller.signal,
      bypassCache,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult({ baseKey, key: requestKey, status: 'success', data });
      })
      .catch((err) => {
        if (isCanceledError(err) || controller.signal.aborted) return;
        setResult((prev) => ({
          baseKey,
          key: requestKey,
          status: 'error',
          data: prev?.baseKey === baseKey ? prev.data : null,
        }));
      });

    return () => {
      controller.abort();
    };
  }, [baseKey, info, refreshTick, requestKey]);

  if (!info) return null;

  const lineColor = info.color || DEFAULT_TRANSIT_COLOR;
  const lineTextColor = info.textColor || DEFAULT_TRANSIT_TEXT_COLOR;
  const displayLineName = formatShortTransitName(info.lineName) || info.lineName || '전철';

  const isLoading = Boolean(requestKey && result?.key !== requestKey);
  const isError = Boolean(requestKey && result?.key === requestKey && result.status === 'error');
  const loadedData = baseKey && result?.baseKey === baseKey ? result.data : null;
  const entries = sortSubwayArrivals(loadedData?.arrivals);

  return (
    <SheetBackdrop
      role="dialog"
      aria-modal="true"
      aria-labelledby="subway-arrivals-modal-title"
      onClick={onClose}
    >
      <SheetCard onClick={(event) => event.stopPropagation()}>
        <SheetHeader>
          <SheetTitleRow>
            <SheetTitle id="subway-arrivals-modal-title">전철 실시간 도착 정보</SheetTitle>
            <RefreshButton
              type="button"
              disabled={isLoading}
              onClick={() => setRefreshTick((prev) => prev + 1)}
            >
              {isLoading ? '조회 중...' : '새로고침'}
            </RefreshButton>
          </SheetTitleRow>
          <SheetSubText>{info.stationName} 역 실시간 도착 및 배차 정보예요</SheetSubText>
        </SheetHeader>

        {isError && <ErrorNotice role="status">{SUBWAY_ARRIVAL_ERROR_TEXT}</ErrorNotice>}

        <ArrivalList>
          {isLoading && !loadedData ? (
            <ArrivalCard>
              <TopRow>
                <LineBadge $bg={lineColor} $fg={lineTextColor}>
                  <TransitModeMiniIcon legType="SUBWAY" size={20} />
                  <span>{displayLineName}</span>
                </LineBadge>
              </TopRow>
              <HintText>도착 정보 확인 중...</HintText>
            </ArrivalCard>
          ) : loadedData && entries.length > 0 ? (
            entries.map((entry, idx) => {
              const title =
                formatShortTransitName(entry.lineName || info.lineName) || displayLineName;
              const intervalText = formatSubwayIntervalText(
                entry.intervalMinutes,
                entry.intervalSource,
              );
              const directionLabel = formatSubwayDirectionLabel(entry);
              const msg1 = formatSubwayArrivalMessage(entry.arrivalMsg1, entry.arrivalSec1);
              const msg2 = formatSubwayArrivalMessage(entry.arrivalMsg2, entry.arrivalSec2);
              const isFirstInactive = isInactiveArrivalMessage(msg1);
              const isSecondInactive = isInactiveArrivalMessage(msg2);
              const firstTone = isSubwayRedArrivalMessage(msg1)
                ? 'danger'
                : isFirstInactive
                  ? 'muted'
                  : 'default';
              const secondTone = isSubwayRedArrivalMessage(msg2)
                ? 'danger'
                : isSecondInactive
                  ? 'muted'
                  : 'default';

              return (
                <ArrivalCard key={`${entry.updnLine ?? idx}-${entry.direction ?? idx}`}>
                  <TopRow>
                    <LineBadge $bg={lineColor} $fg={lineTextColor}>
                      <TransitModeMiniIcon legType="SUBWAY" size={20} />
                      <span>{title}</span>
                    </LineBadge>
                    {intervalText && <IntervalText>{intervalText}</IntervalText>}
                    {directionLabel && <DirectionText>{directionLabel}</DirectionText>}
                  </TopRow>

                  {!entry.found ? (
                    <HintText>
                      {intervalText
                        ? '실시간 열차 정보 없음 (평균 배차간격 기준)'
                        : '실시간 도착 정보를 확인할 수 없어요'}
                    </HintText>
                  ) : (
                    <ArrivalLines>
                      {msg1 ? (
                        <ArrivalLine>
                          <ArrivalPrimary $tone={firstTone}>{msg1}</ArrivalPrimary>
                          {entry.trainType1 && entry.trainType1 !== '일반' && !isFirstInactive && (
                            <TagBadge $tone="express">{entry.trainType1}</TagBadge>
                          )}
                          {entry.lastTrain1 && !isFirstInactive && (
                            <TagBadge $tone="last">막차</TagBadge>
                          )}
                        </ArrivalLine>
                      ) : null}

                      {msg2 ? (
                        <ArrivalLine>
                          <ArrivalPrefix>다음 ·</ArrivalPrefix>
                          <ArrivalSecondary $tone={secondTone}>{msg2}</ArrivalSecondary>
                        </ArrivalLine>
                      ) : null}

                      {!msg1 && !msg2 && <HintText>도착 예정 정보 없음</HintText>}
                    </ArrivalLines>
                  )}
                </ArrivalCard>
              );
            })
          ) : (
            <ArrivalCard>
              <TopRow>
                <LineBadge $bg={lineColor} $fg={lineTextColor}>
                  <TransitModeMiniIcon legType="SUBWAY" size={20} />
                  <span>{displayLineName}</span>
                </LineBadge>
              </TopRow>
              {loadedData && <HintText>실시간 도착 정보를 확인할 수 없어요</HintText>}
            </ArrivalCard>
          )}
        </ArrivalList>

        <Button variant="primary" fullWidth onClick={onClose}>
          닫기
        </Button>
      </SheetCard>
    </SheetBackdrop>
  );
}

export default SubwayArrivalsModal;
