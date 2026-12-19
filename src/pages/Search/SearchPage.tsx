import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { searchPlaces } from '../../api/placeApi';
import { LoadingProgressBar } from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useRecentStore } from '../../store/useRecentStore';
import { useRouteStore } from '../../store/useRouteStore';
import { isApiError, isCanceledError } from '../../types/api';
import type { Place, SearchTargetType } from '../../types/place';
import Destination from './Destination';
import ErrorView from './ErrorView';
import Origin from './Origin';
import Result from './Result';
import * as S from './SearchPage.styles';

type SearchStage =
  | 'input'
  | 'loading'
  | 'result'
  | 'location-error'
  | 'empty-error'
  | 'request-error';

interface SearchLocationState {
  initialQuery?: string;
  initialResults?: Place[];
  autoSearch?: boolean;
}

interface SearchContentProps {
  targetType: SearchTargetType;
  navState: SearchLocationState | null;
}

function resolveInitialStage(navState: SearchLocationState | null): SearchStage {
  if (!navState || !Array.isArray(navState.initialResults)) {
    return 'input';
  }
  return navState.initialResults.length > 0 ? 'result' : 'empty-error';
}

function SearchContent({ targetType, navState }: SearchContentProps) {
  const navigate = useNavigate();
  const [, startTransition] = useTransition();

  const origin = useRouteStore((state) => state.origin);
  const setOrigin = useRouteStore((state) => state.setOrigin);
  const resetOriginToCurrent = useRouteStore((state) => state.resetOriginToCurrent);
  const setDestination = useRouteStore((state) => state.setDestination);
  const addRecentPlace = useRecentStore((state) => state.addRecentPlace);

  const { status: geoStatus, error: geoError, requestCurrentPosition } = useGeolocation();

  const initialResults = navState?.initialResults ?? [];
  const [query, setQuery] = useState(navState?.initialQuery ?? '');
  const [stage, setStage] = useState<SearchStage>(() => resolveInitialStage(navState));
  const [results, setResults] = useState<Place[]>(initialResults);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(
    initialResults[0]?.id ?? null,
  );
  const [searchErrorMessage, setSearchErrorMessage] = useState<string | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);

  const runSearch = useCallback(
    async (searchText: string) => {
      const trimmed = searchText.trim();
      if (!trimmed) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setStage('loading');
      setSearchErrorMessage(undefined);

      try {
        const found = await searchPlaces(trimmed, {
          lat: origin.lat,
          lng: origin.lng,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (found.length === 0) {
          setResults([]);
          setSelectedPlaceId(null);
          setStage('empty-error');
          return;
        }

        startTransition(() => {
          setResults(found);
          setSelectedPlaceId(found[0].id);
          setStage('result');
        });
      } catch (err) {
        if (isCanceledError(err)) return;

        setResults([]);
        setSelectedPlaceId(null);

        if (isApiError(err)) {
          if (err.code === 'INVALID_REQUEST' || err.code === 'BAD_REQUEST') {
            setSearchErrorMessage(err.message);
            setStage('empty-error');
            return;
          }
          setSearchErrorMessage(err.message);
          setStage('request-error');
          return;
        }

        setSearchErrorMessage('인터넷 연결을 확인해 주세요.');
        setStage('request-error');
      }
    },
    [origin.lat, origin.lng, startTransition],
  );

  useEffect(() => {
    if (!navState?.autoSearch || !navState.initialQuery || navState.initialResults) return;
    const id = window.setTimeout(() => {
      void runSearch(navState.initialQuery!);
    }, 0);
    return () => window.clearTimeout(id);
  }, [navState?.autoSearch, navState?.initialQuery, navState?.initialResults, runSearch]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSearch(query);
  };

  const handleCancelSearch = () => {
    abortRef.current?.abort();
    setStage('input');
  };

  const handleUseCurrentLocation = useCallback(async () => {
    const pos = await requestCurrentPosition();
    if (!pos) {
      setStage('location-error');
      return;
    }

    resetOriginToCurrent({ lat: pos.lat, lng: pos.lng });
    navigate(-1);
  }, [navigate, requestCurrentPosition, resetOriginToCurrent]);

  const handleConfirmPlace = useCallback(() => {
    const chosen = results.find((item) => item.id === selectedPlaceId) ?? results[0];
    if (!chosen) return;

    if (targetType === 'origin') {
      setOrigin(chosen);
      navigate(-1);
      return;
    }

    setDestination(chosen);
    addRecentPlace(chosen);
    startTransition(() => {
      navigate('/route-select');
    });
  }, [
    addRecentPlace,
    navigate,
    results,
    selectedPlaceId,
    setDestination,
    setOrigin,
    startTransition,
    targetType,
  ]);

  const handleChangeOrigin = useCallback(() => {
    navigate('/search/origin');
  }, [navigate]);

  const handleEditInput = useCallback(() => {
    setStage('input');
  }, []);

  const handleGoToCamera = useCallback(() => {
    startTransition(() => {
      navigate('/camera');
    });
  }, [navigate, startTransition]);

  const handleRetryLocation = useCallback(() => {
    void handleUseCurrentLocation();
  }, [handleUseCurrentLocation]);

  const handleRetrySearch = useCallback(() => {
    void runSearch(query);
  }, [query, runSearch]);

  const handleBack = () => {
    if (stage === 'loading') {
      handleCancelSearch();
      return;
    }
    if (
      stage === 'result' ||
      stage === 'empty-error' ||
      stage === 'request-error' ||
      stage === 'location-error'
    ) {
      setStage('input');
      return;
    }
    navigate(-1);
  };

  const getPageTitle = (): string => {
    if (stage === 'loading') return '장소 검색';
    if (stage === 'location-error') return '출발지 입력';
    if (stage === 'empty-error') return targetType === 'origin' ? '출발지 확인' : '목적지 확인';
    if (stage === 'result') {
      if (results.length === 1) {
        return targetType === 'origin' ? '출발지 확인' : '목적지 확인';
      }
      return targetType === 'origin' ? '출발지 입력' : '목적지 입력';
    }
    return targetType === 'origin' ? '출발지 입력' : '목적지 입력';
  };

  return (
    <S.Container>
      <S.TopBar>
        {stage !== 'loading' && (
          <S.BackButton type="button" onClick={handleBack}>
            이전
          </S.BackButton>
        )}
        <S.PageTitle>{getPageTitle()}</S.PageTitle>
      </S.TopBar>

      {stage === 'input' &&
        (targetType === 'origin' ? (
          <Origin
            query={query}
            locating={geoStatus === 'locating'}
            onQueryChange={setQuery}
            onClear={() => setQuery('')}
            onUseCurrentLocation={handleRetryLocation}
            onSubmit={handleSubmit}
          />
        ) : (
          <Destination
            originName={origin.name}
            query={query}
            onChangeOrigin={handleChangeOrigin}
            onQueryChange={setQuery}
            onClear={() => setQuery('')}
            onSubmit={handleSubmit}
          />
        ))}

      {stage === 'loading' && (
        <>
          <S.LoadingBox role="status" aria-live="polite">
            <LoadingProgressBar />
            <S.LoadingTitle>잠시만 기다려 주세요</S.LoadingTitle>
            <S.LoadingSubtitle>입력한 이름과 주소를 확인해요</S.LoadingSubtitle>
            <S.LoadingHint>검색이 끝나면 장소를 보여드려요</S.LoadingHint>
          </S.LoadingBox>
          <S.BottomActions>
            <Button variant="secondary" fullWidth onClick={handleCancelSearch}>
              검색 취소
            </Button>
          </S.BottomActions>
        </>
      )}

      {stage === 'result' && (
        <Result
          targetType={targetType}
          originName={origin.name}
          query={query}
          results={results}
          selectedPlaceId={selectedPlaceId}
          onChangeOrigin={handleChangeOrigin}
          onSelectPlace={setSelectedPlaceId}
          onEditQuery={handleEditInput}
          onConfirm={handleConfirmPlace}
        />
      )}

      {stage === 'location-error' && (
        <ErrorView
          kind="location"
          targetType="origin"
          originName={origin.name}
          query={query}
          errorMessage={geoError?.message}
          onRetryLocation={handleRetryLocation}
          onEditInput={handleEditInput}
        />
      )}

      {stage === 'empty-error' && (
        <ErrorView
          kind="empty"
          targetType={targetType}
          originName={origin.name}
          query={query}
          errorMessage={searchErrorMessage}
          onChangeOrigin={handleChangeOrigin}
          onGoToCamera={handleGoToCamera}
          onEditInput={handleEditInput}
        />
      )}

      {stage === 'request-error' && (
        <ErrorView
          kind="request"
          targetType={targetType}
          originName={origin.name}
          query={query}
          errorMessage={searchErrorMessage}
          onChangeOrigin={handleChangeOrigin}
          onRetrySearch={handleRetrySearch}
          onEditInput={handleEditInput}
        />
      )}
    </S.Container>
  );
}

function SearchPage() {
  const location = useLocation();
  const { type } = useParams<{ type?: string }>();
  const targetType: SearchTargetType = type === 'origin' ? 'origin' : 'destination';
  const navState = (location.state as SearchLocationState | null) ?? null;

  return <SearchContent key={targetType} targetType={targetType} navState={navState} />;
}

export default SearchPage;
