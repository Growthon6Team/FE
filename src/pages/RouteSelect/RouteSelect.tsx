import {
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ARRIVAL_FETCH_ERROR_TEXT,
  NON_SEOUL_BUS_UNAVAILABLE_TEXT,
  collectLegRawBusNames,
  fetchBusArrivals,
  findBusArrivalMatch,
  formatIntervalText,
  isInactiveArrivalMessage,
  isNightBusOnlyNames,
  isRedArrivalMessage,
  resolveLegBoardingPoint,
  sortBusItemsByArrival,
} from '../../api/busArrivalApi';
import { fetchRoutes } from '../../api/routeApi';
import {
  SUBWAY_ARRIVAL_ERROR_TEXT,
  fetchSubwayArrivals,
  formatSubwayArrivalMessage,
  formatSubwayDirectionLabel,
  formatSubwayIntervalText,
  isSubwayRedArrivalMessage,
  resolveLegSubwayStationName,
  sortSubwayArrivals,
} from '../../api/subwayArrivalApi';
import {
  AlertCircleIcon,
  CheckMarkIcon,
  LoadingProgressBar,
  TransitModeMiniIcon,
} from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import { useNavigationStore } from '../../store/useNavigationStore';
import { useRouteStore } from '../../store/useRouteStore';
import { isApiError, isCanceledError } from '../../types/api';
import type {
  BusArrivalsResponseDto,
  RouteLegDto,
  SubwayArrivalsResponseDto,
  TransportMode,
} from '../../types/route';
import { haversineMeters } from '../../utils/location';
import {
  formatLegBadgeLabel,
  formatShortTransitName,
  resolveLegColor,
} from '../../utils/transitColors';
import { unlockTTSAudio } from '../../utils/voice';
import * as S from './RouteSelect.styles';

type RouteFetchStatus = 'loading' | 'success' | 'empty' | 'error';
type ArrivalFetchStatus = 'idle' | 'loading' | 'success' | 'error';

const MAX_WALK_DISTANCE_METERS = 10_000;
const WALK_DISTANCE_LIMIT_TITLE = '10km 이상의 거리는 제공하지 않습니다';

interface ExpandedArrivalState {
  key: string;
  status: ArrivalFetchStatus;
  data: BusArrivalsResponseDto | null;
}

interface ExpandedSubwayArrivalState {
  key: string;
  status: ArrivalFetchStatus;
  data: SubwayArrivalsResponseDto | null;
}

function withDirectionParticle(name: string): string {
  const lastChar = name.trim().charCodeAt(name.trim().length - 1);
  if (Number.isNaN(lastChar) || lastChar < 0xac00 || lastChar > 0xd7a3) {
    return `${name}으로`;
  }
  const jongseong = (lastChar - 0xac00) % 28;
  // 받침이 없거나 'ㄹ'(8) 받침이면 '로', 그 외는 '으로'
  return jongseong === 0 || jongseong === 8 ? `${name}로` : `${name}으로`;
}

function RouteSelect() {
  const navigate = useNavigate();
  const [isTransitionPending, startTransition] = useTransition();

  const origin = useRouteStore((state) => state.origin);
  const destination = useRouteStore((state) => state.destination);
  const transportMode = useRouteStore((state) => state.transportMode);
  const routes = useRouteStore((state) => state.routes);
  const selectedRouteId = useRouteStore((state) => state.selectedRouteId);
  const setTransportMode = useRouteStore((state) => state.setTransportMode);
  const setRoutes = useRouteStore((state) => state.setRoutes);
  const selectRoute = useRouteStore((state) => state.selectRoute);

  const startGuidance = useNavigationStore((state) => state.startGuidance);

  const [fetchStatus, setFetchStatus] = useState<RouteFetchStatus>('loading');
  const [emptyTitle, setEmptyTitle] = useState<string>('경로를 찾지 못했어요');
  const [emptyMessage, setEmptyMessage] = useState<string>('목적지를 바꿔서 다시 검색해 주세요');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [expandedLegKey, setExpandedLegKey] = useState<string | null>(null);
  const [arrivalState, setArrivalState] = useState<ExpandedArrivalState | null>(null);
  const [subwayArrivalState, setSubwayArrivalState] = useState<ExpandedSubwayArrivalState | null>(
    null,
  );
  const [arrivalsByKey, setArrivalsByKey] = useState<Record<string, BusArrivalsResponseDto>>({});
  const abortRef = useRef<AbortController | null>(null);
  const arrivalAbortRef = useRef<AbortController | null>(null);

  const deferredRoutes = useDeferredValue(routes);

  const loadBusArrivalsForLeg = useCallback(
    async (chipKey: string, leg: RouteLegDto, bypassCache = false) => {
      arrivalAbortRef.current?.abort();
      const boardingPoint = resolveLegBoardingPoint(leg);
      if (!boardingPoint) {
        setArrivalState({ key: chipKey, status: 'error', data: null });
        return;
      }

      const controller = new AbortController();
      arrivalAbortRef.current = controller;
      setArrivalState((prev) => ({
        key: chipKey,
        status: 'loading',
        data: prev?.key === chipKey ? prev.data : null,
      }));

      try {
        const data = await fetchBusArrivals({
          stopName: leg.startStopName,
          lat: boardingPoint.lat,
          lng: boardingPoint.lng,
          busNames: collectLegRawBusNames(leg),
          signal: controller.signal,
          bypassCache,
        });
        if (controller.signal.aborted) return;
        setArrivalState({ key: chipKey, status: 'success', data });
        setArrivalsByKey((prev) => ({ ...prev, [chipKey]: data }));
      } catch (err) {
        if (isCanceledError(err)) return;
        setArrivalState((prev) => ({
          key: chipKey,
          status: 'error',
          data: prev?.key === chipKey ? prev.data : null,
        }));
      }
    },
    [],
  );

  const loadSubwayArrivalsForLeg = useCallback(
    async (chipKey: string, leg: RouteLegDto, bypassCache = false) => {
      arrivalAbortRef.current?.abort();
      const stationName = resolveLegSubwayStationName(leg);
      if (!stationName) {
        setSubwayArrivalState({ key: chipKey, status: 'error', data: null });
        return;
      }

      const controller = new AbortController();
      arrivalAbortRef.current = controller;
      setSubwayArrivalState((prev) => ({
        key: chipKey,
        status: 'loading',
        data: prev?.key === chipKey ? prev.data : null,
      }));

      try {
        const data = await fetchSubwayArrivals({
          stationName,
          lineName: leg.routeName,
          routeType: leg.routeType,
          signal: controller.signal,
          bypassCache,
        });
        if (controller.signal.aborted) return;
        setSubwayArrivalState({ key: chipKey, status: 'success', data });
      } catch (err) {
        if (isCanceledError(err)) return;
        setSubwayArrivalState((prev) => ({
          key: chipKey,
          status: 'error',
          data: prev?.key === chipKey ? prev.data : null,
        }));
      }
    },
    [],
  );

  useEffect(() => {
    return () => {
      arrivalAbortRef.current?.abort();
    };
  }, []);

  const loadRoutes = useCallback(
    async (mode: TransportMode, bypassCache = false) => {
      if (!destination) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setFetchStatus('loading');
      setEmptyTitle('경로를 찾지 못했어요');
      setEmptyMessage('목적지를 바꿔서 다시 검색해 주세요');
      setErrorMessage('');

      if (mode === 'walk' && haversineMeters(origin, destination) > MAX_WALK_DISTANCE_METERS) {
        setRoutes([]);
        setEmptyTitle(WALK_DISTANCE_LIMIT_TITLE);
        setEmptyMessage('대중교통 탭을 이용해 보세요');
        setFetchStatus('empty');
        return;
      }

      try {
        const list = await fetchRoutes({
          origin,
          destination,
          mode,
          signal: controller.signal,
          bypassCache,
        });
        if (controller.signal.aborted) return;

        if (list.length === 0) {
          setRoutes([]);
          setFetchStatus('empty');
          return;
        }

        const filteredList =
          mode === 'walk'
            ? list.filter(
                (route) =>
                  typeof route.distanceMeters !== 'number' ||
                  route.distanceMeters <= MAX_WALK_DISTANCE_METERS,
              )
            : list;

        if (mode === 'walk' && filteredList.length === 0) {
          setRoutes([]);
          setEmptyTitle(WALK_DISTANCE_LIMIT_TITLE);
          setEmptyMessage('대중교통 탭을 이용해 보세요');
          setFetchStatus('empty');
          return;
        }

        startTransition(() => {
          setRoutes(filteredList);
          setFetchStatus('success');
        });
      } catch (err) {
        if (isCanceledError(err)) return;

        if (isApiError(err)) {
          if (err.code === 'ROUTE_NOT_FOUND' || err.code === 'INVALID_REQUEST') {
            setRoutes([]);
            setEmptyMessage(err.message);
            setFetchStatus('empty');
            return;
          }

          setErrorMessage(err.message);
          setFetchStatus('error');
          return;
        }

        setErrorMessage('인터넷 연결을 확인해 주세요');
        setFetchStatus('error');
      }
    },
    [destination, origin, setRoutes, startTransition],
  );

  useEffect(() => {
    if (!destination) return;
    const id = window.setTimeout(() => {
      void loadRoutes(transportMode);
    }, 0);

    return () => {
      window.clearTimeout(id);
      abortRef.current?.abort();
    };
  }, [destination, loadRoutes, transportMode]);

  const handleModeChange = (mode: TransportMode) => {
    if (mode === transportMode) return;
    arrivalAbortRef.current?.abort();
    setExpandedLegKey(null);
    setArrivalState(null);
    setSubwayArrivalState(null);
    setArrivalsByKey({});
    startTransition(() => {
      setTransportMode(mode);
    });
  };

  const handleGoBack = () => {
    abortRef.current?.abort();
    if (fetchStatus === 'error' && transportMode === 'transit') {
      setTransportMode('walk');
    }
    navigate('/search/destination', { replace: true });
  };

  const handleGoHome = () => {
    abortRef.current?.abort();
    if (fetchStatus === 'error' && transportMode === 'transit') {
      setTransportMode('walk');
    }
    navigate('/main', { replace: true });
  };

  const handleCancelLoading = () => {
    handleGoBack();
  };

  const handleStartNavigation = () => {
    if (!selectedRouteId && routes.length === 0) return;
    unlockTTSAudio();
    startGuidance();
    startTransition(() => {
      navigate('/navigation');
    });
  };

  if (!destination) {
    return (
      <S.Container>
        <S.TopBar>
          <S.BackButton type="button" onClick={() => navigate('/main')}>
            이전
          </S.BackButton>
          <S.PageTitle>길찾기</S.PageTitle>
        </S.TopBar>

        <S.CenterErrorPanel>
          <AlertCircleIcon size={80} />
          <S.StatusTitle>선택된 목적지가 없어요</S.StatusTitle>
          <S.StatusDesc>먼저 목적지를 입력해 주세요</S.StatusDesc>
        </S.CenterErrorPanel>

        <S.BottomActions>
          <Button variant="secondary" fullWidth onClick={handleGoHome}>
            홈으로 가기
          </Button>
          <Button variant="primary" fullWidth onClick={() => navigate('/search/destination')}>
            목적지 입력하기
          </Button>
        </S.BottomActions>
      </S.Container>
    );
  }

  const isSingleRoute = deferredRoutes.length === 1;
  const modeTabGrid = (
    <S.TabGrid role="tablist" aria-label="이동 수단 선택">
      <S.TabButton
        type="button"
        role="tab"
        aria-selected={transportMode === 'transit'}
        $active={transportMode === 'transit'}
        onClick={() => handleModeChange('transit')}
      >
        대중교통
      </S.TabButton>
      <S.TabButton
        type="button"
        role="tab"
        aria-selected={transportMode === 'walk'}
        $active={transportMode === 'walk'}
        onClick={() => handleModeChange('walk')}
      >
        걸어서
      </S.TabButton>
    </S.TabGrid>
  );

  return (
    <S.Container aria-busy={isTransitionPending}>
      <S.TopBar>
        {fetchStatus !== 'loading' && (
          <S.BackButton type="button" onClick={handleGoBack}>
            이전
          </S.BackButton>
        )}
        <S.PageTitle>길찾기</S.PageTitle>
      </S.TopBar>

      {fetchStatus === 'loading' && (
        <>
          <S.StatusPanel role="status" aria-live="polite">
            <LoadingProgressBar />
            <S.StatusTitle>길을 찾고 있어요</S.StatusTitle>
            <S.StatusDesc>추천 기준에 맞춰 찾아요</S.StatusDesc>
          </S.StatusPanel>
          <S.BottomActions>
            <Button variant="secondary" fullWidth onClick={handleCancelLoading}>
              검색 취소
            </Button>
          </S.BottomActions>
        </>
      )}

      {fetchStatus === 'empty' && (
        <>
          {modeTabGrid}
          <S.CenterErrorPanel role="alert">
            <AlertCircleIcon size={80} />
            <S.StatusTitle>{emptyTitle}</S.StatusTitle>
            <S.StatusDesc>{emptyMessage}</S.StatusDesc>
          </S.CenterErrorPanel>
          <S.BottomActions>
            <Button variant="secondary" fullWidth onClick={handleGoHome}>
              홈으로 가기
            </Button>
            <Button variant="primary" fullWidth onClick={() => navigate('/search/destination')}>
              목적지 바꾸기
            </Button>
          </S.BottomActions>
        </>
      )}

      {fetchStatus === 'error' && (
        <>
          {modeTabGrid}
          <S.CenterErrorPanel role="alert">
            <AlertCircleIcon size={80} />
            <S.StatusTitle>경로를 찾지 못했어요</S.StatusTitle>
            <S.StatusDesc>{errorMessage || '인터넷 연결을 확인해 주세요'}</S.StatusDesc>
          </S.CenterErrorPanel>
          <S.BottomActions>
            <Button variant="secondary" fullWidth onClick={handleGoHome}>
              홈으로 가기
            </Button>
            <Button variant="primary" fullWidth onClick={() => void loadRoutes(transportMode, true)}>
              다시 시도
            </Button>
          </S.BottomActions>
        </>
      )}

      {fetchStatus === 'success' && (
        <>
          <S.HeaderBlock>
            <S.RouteHeading>{withDirectionParticle(destination.name)} 가는 길</S.RouteHeading>
            {transportMode === 'walk' && (
              <S.RouteSubHeading>걷기 편한 길을 골라요</S.RouteSubHeading>
            )}
          </S.HeaderBlock>

          {modeTabGrid}

          <S.RouteList>
            {deferredRoutes.map((route) => {
              const selected = route.id === selectedRouteId;
              const titleText = isSingleRoute ? `추천 ${route.title}` : route.title;
              const handleCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  selectRoute(route.id);
                }
              };

              const expandedLegIndex = (route.legs ?? []).findIndex(
                (leg, legIndex) =>
                  `${route.id}:${legIndex}` === expandedLegKey &&
                  ((leg.legType === 'BUS' && collectLegRawBusNames(leg).length > 0) ||
                    (leg.legType === 'SUBWAY' && Boolean(resolveLegSubwayStationName(leg)))),
              );
              const expandedLeg =
                expandedLegIndex >= 0 && route.legs ? route.legs[expandedLegIndex] : null;
              const expandedBusLeg = expandedLeg?.legType === 'BUS' ? expandedLeg : null;
              const expandedSubwayLeg = expandedLeg?.legType === 'SUBWAY' ? expandedLeg : null;
              const expandedHasOtherBuses = Boolean(
                expandedBusLeg &&
                  Array.isArray(expandedBusLeg.otherBusNames) &&
                  expandedBusLeg.otherBusNames.length > 0,
              );
              const expandedCandidateItems = expandedBusLeg
                ? (() => {
                    const seenDisplay = new Set<string>();
                    const items: Array<{ rawName: string; displayName: string }> = [];
                    for (const rawName of collectLegRawBusNames(expandedBusLeg)) {
                      const displayName = formatShortTransitName(rawName) || rawName;
                      if (!displayName || seenDisplay.has(displayName)) continue;
                      seenDisplay.add(displayName);
                      items.push({ rawName, displayName });
                    }
                    return items;
                  })()
                : [];
              const activeArrivalState =
                expandedLegKey && arrivalState?.key === expandedLegKey ? arrivalState : null;
              const activeSubwayArrivalState =
                expandedLegKey && subwayArrivalState?.key === expandedLegKey
                  ? subwayArrivalState
                  : null;
              const sortedCandidateItems = sortBusItemsByArrival(
                expandedCandidateItems,
                activeArrivalState?.data?.buses,
              );
              const sortedSubwayEntries = sortSubwayArrivals(
                activeSubwayArrivalState?.data?.arrivals,
              );
              const expandedSubwayStation = resolveLegSubwayStationName(expandedSubwayLeg);
              const expandedSubwayLineDisplay =
                formatShortTransitName(expandedSubwayLeg?.routeName) || '전철';

              return (
                <S.RouteCard
                  key={route.id}
                  role="button"
                  tabIndex={0}
                  $selected={selected}
                  aria-pressed={selected}
                  onClick={() => selectRoute(route.id)}
                  onKeyDown={handleCardKeyDown}
                >
                  {selected && (
                    <S.SelectedBadge>
                      <CheckMarkIcon size={14} />
                      선택됨
                    </S.SelectedBadge>
                  )}
                  <S.RouteTag>{titleText}</S.RouteTag>
                  <S.RouteMetric>{route.summary}</S.RouteMetric>
                  <S.RouteDescription>{route.description}</S.RouteDescription>
                  {route.legs &&
                    route.legs.length > 0 &&
                    (route.mode === 'transit' || route.legs.length > 1) && (
                      <S.LegSummaryBox aria-label="구간별 이동 수단 타임라인">
                        <S.LegColorBar aria-hidden="true">
                          {route.legs.map((leg, legIndex) => {
                            const style = resolveLegColor(leg);
                            return (
                              <S.LegBarSegment
                                key={`${route.id}-bar-${legIndex}`}
                                $color={style.color}
                                $flex={Math.max(1, Math.round((leg.time || 60) / 60))}
                                $dashed={leg.legType === 'WALK'}
                              />
                            );
                          })}
                        </S.LegColorBar>
                        <S.LegChipList>
                          {route.legs.map((leg, legIndex) => {
                            const style = resolveLegColor(leg);
                            const chipKey = `${route.id}:${legIndex}`;
                            const isExpandableBus =
                              leg.legType === 'BUS' && collectLegRawBusNames(leg).length > 0;
                            const isExpandableSubway =
                              leg.legType === 'SUBWAY' && Boolean(resolveLegSubwayStationName(leg));
                            const isExpandable = isExpandableBus || isExpandableSubway;
                            const isExpanded = expandedLegKey === chipKey;
                            const legArrivals = arrivalsByKey[chipKey]?.buses;
                            const isNightBusOnly =
                              leg.legType === 'BUS' &&
                              isNightBusOnlyNames(
                                collectLegRawBusNames(leg),
                                leg.textColor,
                                legArrivals,
                              );

                            const hasNextLeg = legIndex < (route.legs?.length ?? 0) - 1;

                            return (
                              <S.LegChipItem key={`${route.id}-chip-${legIndex}`}>
                                {isExpandable ? (
                                  <S.LegChipButton
                                    type="button"
                                    $bg={style.color}
                                    $fg={style.textColor}
                                    $expanded={isExpanded}
                                    aria-expanded={isExpanded}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      if (isExpanded) {
                                        arrivalAbortRef.current?.abort();
                                        setExpandedLegKey(null);
                                      } else {
                                        setExpandedLegKey(chipKey);
                                        if (isExpandableBus) {
                                          void loadBusArrivalsForLeg(chipKey, leg, false);
                                        } else {
                                          void loadSubwayArrivalsForLeg(chipKey, leg, false);
                                        }
                                      }
                                    }}
                                  >
                                    {leg.legType === 'BUS' && isNightBusOnly ? (
                                      <span
                                        aria-hidden="true"
                                        style={{ fontSize: 15, lineHeight: 1 }}
                                      >
                                        🌙
                                      </span>
                                    ) : (
                                      <TransitModeMiniIcon
                                        legType={leg.legType === 'SUBWAY' ? 'SUBWAY' : 'BUS'}
                                        size={15}
                                      />
                                    )}
                                    <span>{formatLegBadgeLabel(leg)}</span>
                                    <S.LegChipChevron aria-hidden="true">
                                      {isExpanded ? '▴' : '▾'}
                                    </S.LegChipChevron>
                                  </S.LegChipButton>
                                ) : (
                                  <S.LegChip $bg={style.color} $fg={style.textColor}>
                                    {leg.legType === 'BUS' && isNightBusOnly ? (
                                      <span
                                        aria-hidden="true"
                                        style={{ fontSize: 15, lineHeight: 1 }}
                                      >
                                        🌙
                                      </span>
                                    ) : (
                                      (leg.legType === 'BUS' || leg.legType === 'SUBWAY') && (
                                        <TransitModeMiniIcon legType={leg.legType} size={15} />
                                      )
                                    )}
                                    {formatLegBadgeLabel(leg)}
                                  </S.LegChip>
                                )}
                                <S.LegArrow aria-hidden="true" $hidden={!hasNextLeg}>
                                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                                    <path
                                      d="M3 10H16M16 10L11 5M16 10L11 15"
                                      stroke="currentColor"
                                      strokeWidth="2.8"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                </S.LegArrow>
                              </S.LegChipItem>
                            );
                          })}
                        </S.LegChipList>

                        {expandedBusLeg && expandedCandidateItems.length > 0 && (
                          <S.BusCandidatesBox
                            onClick={(event) => event.stopPropagation()}
                            aria-label="버스 실시간 도착 및 후보 목록"
                          >
                            <S.BusCandidatesHeaderRow>
                              <S.BusCandidatesHeader>
                                {expandedHasOtherBuses
                                  ? '이 버스도 탈 수 있어요!'
                                  : '버스 도착 정보'}
                              </S.BusCandidatesHeader>
                              <S.ArrivalRefreshButton
                                type="button"
                                disabled={activeArrivalState?.status === 'loading'}
                                onClick={() => {
                                  if (expandedLegKey) {
                                    void loadBusArrivalsForLeg(expandedLegKey, expandedBusLeg, true);
                                  }
                                }}
                              >
                                {activeArrivalState?.status === 'loading' ? '조회 중...' : '새로고침'}
                              </S.ArrivalRefreshButton>
                            </S.BusCandidatesHeaderRow>

                            {activeArrivalState?.status === 'error' && (
                              <S.ArrivalStatusNotice $tone="error" role="status">
                                {ARRIVAL_FETCH_ERROR_TEXT}
                              </S.ArrivalStatusNotice>
                            )}

                            <S.BusCandidateList>
                              {sortedCandidateItems.map(({ rawName, displayName }) => {
                                const arrival = findBusArrivalMatch(
                                  activeArrivalState?.data?.buses,
                                  rawName,
                                );
                                const intervalText = arrival?.found
                                  ? formatIntervalText(arrival.intervalMinutes)
                                  : null;
                                const isFirstInactive = isInactiveArrivalMessage(
                                  arrival?.arrivalMsg1,
                                );
                                const isSecondInactive = isInactiveArrivalMessage(
                                  arrival?.arrivalMsg2,
                                );
                                const firstTone = isRedArrivalMessage(arrival?.arrivalMsg1)
                                  ? 'danger'
                                  : isFirstInactive
                                    ? 'muted'
                                    : 'default';
                                const secondTone = isRedArrivalMessage(arrival?.arrivalMsg2)
                                  ? 'danger'
                                  : isSecondInactive
                                    ? 'muted'
                                    : 'default';

                                return (
                                  <S.BusCandidateRow key={`${expandedLegKey}-${displayName}`}>
                                    <S.BusCandidateTopLine>
                                      <S.BusNameGroup>
                                        <span>{displayName}</span>
                                        {intervalText && (
                                          <S.BusIntervalText>{intervalText}</S.BusIntervalText>
                                        )}
                                      </S.BusNameGroup>
                                    </S.BusCandidateTopLine>

                                    {activeArrivalState?.status === 'loading' &&
                                      !activeArrivalState.data && (
                                        <S.BusArrivalUnavailable>
                                          도착 정보 확인 중...
                                        </S.BusArrivalUnavailable>
                                      )}

                                    {activeArrivalState?.data &&
                                      (!arrival || !arrival.found ? (
                                        <S.BusArrivalUnavailable $tone="warning">
                                          {NON_SEOUL_BUS_UNAVAILABLE_TEXT}
                                        </S.BusArrivalUnavailable>
                                      ) : (
                                        <S.BusArrivalLines>
                                          {arrival.arrivalMsg1 ? (
                                            <S.BusArrivalLine>
                                              <S.BusArrivalPrimary $tone={firstTone}>
                                                {arrival.arrivalMsg1}
                                              </S.BusArrivalPrimary>
                                              {arrival.lowFloor1 && !isFirstInactive && (
                                                <S.LowFloorBadge>저상버스</S.LowFloorBadge>
                                              )}
                                            </S.BusArrivalLine>
                                          ) : null}

                                          {arrival.arrivalMsg2 ? (
                                            <S.BusArrivalLine>
                                              <S.BusArrivalPrefix>다음 ·</S.BusArrivalPrefix>
                                              <S.BusArrivalSecondary $tone={secondTone}>
                                                {arrival.arrivalMsg2}
                                              </S.BusArrivalSecondary>
                                              {arrival.lowFloor2 && !isSecondInactive && (
                                                <S.LowFloorBadge>저상버스</S.LowFloorBadge>
                                              )}
                                            </S.BusArrivalLine>
                                          ) : null}

                                          {!arrival.arrivalMsg1 && !arrival.arrivalMsg2 && (
                                            <S.BusArrivalUnavailable>
                                              도착 예정 정보 없음
                                            </S.BusArrivalUnavailable>
                                          )}
                                        </S.BusArrivalLines>
                                      ))}
                                  </S.BusCandidateRow>
                                );
                              })}
                            </S.BusCandidateList>
                          </S.BusCandidatesBox>
                        )}

                        {expandedSubwayLeg && expandedSubwayStation && (
                          <S.BusCandidatesBox
                            onClick={(event) => event.stopPropagation()}
                            aria-label="지하철 실시간 도착 및 배차 정보"
                          >
                            <S.BusCandidatesHeaderRow>
                              <S.BusCandidatesHeader>
                                {expandedSubwayStation} 전철 도착 정보
                              </S.BusCandidatesHeader>
                              <S.ArrivalRefreshButton
                                type="button"
                                disabled={activeSubwayArrivalState?.status === 'loading'}
                                onClick={() => {
                                  if (expandedLegKey) {
                                    void loadSubwayArrivalsForLeg(
                                      expandedLegKey,
                                      expandedSubwayLeg,
                                      true,
                                    );
                                  }
                                }}
                              >
                                {activeSubwayArrivalState?.status === 'loading'
                                  ? '조회 중...'
                                  : '새로고침'}
                              </S.ArrivalRefreshButton>
                            </S.BusCandidatesHeaderRow>

                            {activeSubwayArrivalState?.status === 'error' && (
                              <S.ArrivalStatusNotice $tone="error" role="status">
                                {SUBWAY_ARRIVAL_ERROR_TEXT}
                              </S.ArrivalStatusNotice>
                            )}

                            <S.BusCandidateList>
                              {activeSubwayArrivalState?.status === 'loading' &&
                              !activeSubwayArrivalState.data ? (
                                <S.BusCandidateRow>
                                  <S.BusCandidateTopLine>
                                    <S.BusNameGroup>
                                      <span>{expandedSubwayLineDisplay}</span>
                                    </S.BusNameGroup>
                                  </S.BusCandidateTopLine>
                                  <S.BusArrivalUnavailable>
                                    도착 정보 확인 중...
                                  </S.BusArrivalUnavailable>
                                </S.BusCandidateRow>
                              ) : activeSubwayArrivalState?.data && sortedSubwayEntries.length > 0 ? (
                                sortedSubwayEntries.map((entry, idx) => {
                                  const lineTitle =
                                    formatShortTransitName(
                                      entry.lineName || expandedSubwayLeg.routeName,
                                    ) || expandedSubwayLineDisplay;
                                  const intervalText = formatSubwayIntervalText(
                                    entry.intervalMinutes,
                                    entry.intervalSource,
                                  );
                                  const directionLabel = formatSubwayDirectionLabel(entry);
                                  const msg1 = formatSubwayArrivalMessage(
                                    entry.arrivalMsg1,
                                    entry.arrivalSec1,
                                  );
                                  const msg2 = formatSubwayArrivalMessage(
                                    entry.arrivalMsg2,
                                    entry.arrivalSec2,
                                  );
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
                                    <S.BusCandidateRow
                                      key={`${expandedLegKey}-sub-${entry.updnLine ?? idx}-${entry.direction ?? idx}`}
                                    >
                                      <S.BusCandidateTopLine>
                                        <S.BusNameGroup>
                                          <span>{lineTitle}</span>
                                          {intervalText && (
                                            <S.BusIntervalText>{intervalText}</S.BusIntervalText>
                                          )}
                                          {directionLabel && (
                                            <S.SubwayDirectionText>
                                              {directionLabel}
                                            </S.SubwayDirectionText>
                                          )}
                                        </S.BusNameGroup>
                                      </S.BusCandidateTopLine>

                                      {!entry.found ? (
                                        <S.BusArrivalUnavailable>
                                          {intervalText
                                            ? '실시간 열차 정보 없음 (평균 배차간격 기준)'
                                            : '실시간 도착 정보를 확인할 수 없어요'}
                                        </S.BusArrivalUnavailable>
                                      ) : (
                                        <S.BusArrivalLines>
                                          {msg1 ? (
                                            <S.BusArrivalLine>
                                              <S.BusArrivalPrimary $tone={firstTone}>
                                                {msg1}
                                              </S.BusArrivalPrimary>
                                              {entry.trainType1 &&
                                                entry.trainType1 !== '일반' &&
                                                !isFirstInactive && (
                                                  <S.SubwayTagBadge $tone="express">
                                                    {entry.trainType1}
                                                  </S.SubwayTagBadge>
                                                )}
                                              {entry.lastTrain1 && !isFirstInactive && (
                                                <S.SubwayTagBadge $tone="last">
                                                  막차
                                                </S.SubwayTagBadge>
                                              )}
                                            </S.BusArrivalLine>
                                          ) : null}

                                          {msg2 ? (
                                            <S.BusArrivalLine>
                                              <S.BusArrivalPrefix>다음 ·</S.BusArrivalPrefix>
                                              <S.BusArrivalSecondary $tone={secondTone}>
                                                {msg2}
                                              </S.BusArrivalSecondary>
                                            </S.BusArrivalLine>
                                          ) : null}

                                          {!msg1 && !msg2 && (
                                            <S.BusArrivalUnavailable>
                                              도착 예정 정보 없음
                                            </S.BusArrivalUnavailable>
                                          )}
                                        </S.BusArrivalLines>
                                      )}
                                    </S.BusCandidateRow>
                                  );
                                })
                              ) : (
                                <S.BusCandidateRow>
                                  <S.BusCandidateTopLine>
                                    <S.BusNameGroup>
                                      <span>{expandedSubwayLineDisplay}</span>
                                    </S.BusNameGroup>
                                  </S.BusCandidateTopLine>
                                  {activeSubwayArrivalState?.data && (
                                    <S.BusArrivalUnavailable>
                                      실시간 도착 정보를 확인할 수 없어요
                                    </S.BusArrivalUnavailable>
                                  )}
                                </S.BusCandidateRow>
                              )}
                            </S.BusCandidateList>
                          </S.BusCandidatesBox>
                        )}
                      </S.LegSummaryBox>
                    )}
                </S.RouteCard>
              );
            })}
          </S.RouteList>

          <S.BottomActions>
            <Button
              variant="primary"
              fullWidth
              disabled={!selectedRouteId && deferredRoutes.length === 0}
              onClick={handleStartNavigation}
            >
              이 길로 안내 시작
            </Button>
          </S.BottomActions>
        </>
      )}
    </S.Container>
  );
}

export default RouteSelect;
