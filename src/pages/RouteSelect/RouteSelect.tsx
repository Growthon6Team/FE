import { useCallback, useDeferredValue, useEffect, useRef, useState, useTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchRoutes } from '../../api/routeApi';
import {
  AlertCircleIcon,
  CheckMarkIcon,
  LoadingProgressBar,
} from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import { useNavigationStore } from '../../store/useNavigationStore';
import { useRouteStore } from '../../store/useRouteStore';
import { isApiError, isCanceledError } from '../../types/api';
import type { TransportMode } from '../../types/route';
import * as S from './RouteSelect.styles';

type RouteFetchStatus = 'loading' | 'success' | 'empty' | 'error';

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
  const [emptyMessage, setEmptyMessage] = useState<string>('목적지를 바꿔서 다시 검색해 주세요');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);

  const deferredRoutes = useDeferredValue(routes);

  const loadRoutes = useCallback(
    async (mode: TransportMode) => {
      if (!destination) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setFetchStatus('loading');
      setEmptyMessage('목적지를 바꿔서 다시 검색해 주세요');
      setErrorMessage('');

      try {
        const list = await fetchRoutes({
          origin,
          destination,
          mode,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (list.length === 0) {
          setRoutes([]);
          setFetchStatus('empty');
          return;
        }

        startTransition(() => {
          setRoutes(list);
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
    startTransition(() => {
      setTransportMode(mode);
    });
  };

  const handleGoBack = () => {
    abortRef.current?.abort();
    if (fetchStatus === 'error' && transportMode === 'transit') {
      setTransportMode('walk');
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate('/main', { replace: true });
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
            <S.StatusTitle>경로를 찾지 못했어요</S.StatusTitle>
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
            <Button variant="primary" fullWidth onClick={() => void loadRoutes(transportMode)}>
              다시 시도
            </Button>
          </S.BottomActions>
        </>
      )}

      {fetchStatus === 'success' && (
        <>
          <S.HeaderBlock>
            <S.RouteHeading>{withDirectionParticle(destination.name)} 가는 길</S.RouteHeading>
            <S.RouteSubHeading>
              {transportMode === 'transit'
                ? '버스·지하철 + 걷기 편한 길'
                : '걷기 편한 길을 골라요'}
            </S.RouteSubHeading>
          </S.HeaderBlock>

          {modeTabGrid}

          <S.RouteList>
            {deferredRoutes.map((route) => {
              const selected = route.id === selectedRouteId;
              const titleText = isSingleRoute ? `추천 ${route.title}` : route.title;
              return (
                <S.RouteCard
                  key={route.id}
                  type="button"
                  $selected={selected}
                  aria-pressed={selected}
                  onClick={() => selectRoute(route.id)}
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
                </S.RouteCard>
              );
            })}
          </S.RouteList>

          <S.BottomActions>
            <Button variant="primary" fullWidth onClick={handleStartNavigation}>
              이 길로 안내 시작
            </Button>
          </S.BottomActions>
        </>
      )}
    </S.Container>
  );
}

export default RouteSelect;
