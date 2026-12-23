import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { searchPlaces } from '../../api/placeApi';
import { LoadingProgressBar } from '../../components/common/BrandIcons';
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

type SearchStage = 'input' | 'result' | 'location-error' | 'empty-error' | 'request-error';

interface SearchLocationState {
  initialQuery?: string;
  initialResults?: Place[];
  autoSearch?: boolean;
}

interface SearchContentProps {
  targetType: SearchTargetType;
  navState: SearchLocationState | null;
}

const LIVE_SEARCH_DEBOUNCE_MS = 220;

function resolveInitialStage(navState: SearchLocationState | null): SearchStage {
  if (!navState || !Array.isArray(navState.initialResults)) {
    return 'input';
  }
  return navState.initialResults.length > 0 ? 'result' : 'empty-error';
}

function SearchContent({ targetType, navState }: SearchContentProps) {
  const navigate = useNavigate();
  const [, startTransition] = useTransition();
  const isOrigin = targetType === 'origin';

  const origin = useRouteStore((state) => state.origin);
  const setOrigin = useRouteStore((state) => state.setOrigin);
  const resetOriginToCurrent = useRouteStore((state) => state.resetOriginToCurrent);
  const setDestination = useRouteStore((state) => state.setDestination);
  const addRecentPlace = useRecentStore((state) => state.addRecentPlace);

  const { status: geoStatus, error: geoError, requestCurrentPosition } = useGeolocation();

  const initialResults = navState?.initialResults ?? [];
  const initialQuery = navState?.initialQuery ?? '';
  const hasInitialResults = Array.isArray(navState?.initialResults);

  const [query, setQuery] = useState(initialQuery);
  const [stage, setStage] = useState<SearchStage>(() => resolveInitialStage(navState));
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<Place[]>(initialResults);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(
    initialResults[0]?.id ?? null,
  );
  const [searchErrorMessage, setSearchErrorMessage] = useState<string | undefined>(undefined);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastCompletedQueryRef = useRef<string>(hasInitialResults ? initialQuery.trim() : '');
  const inFlightQueryRef = useRef<string>('');

  const runSearch = useCallback(
    async (searchText: string) => {
      const trimmed = searchText.trim();
      if (!trimmed) {
        abortRef.current?.abort();
        lastCompletedQueryRef.current = '';
        inFlightQueryRef.current = '';
        setIsSearching(false);
        setResults([]);
        setSelectedPlaceId(null);
        setSearchErrorMessage(undefined);
        setStage('input');
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      inFlightQueryRef.current = trimmed;

      setIsSearching(true);
      setSearchErrorMessage(undefined);

      try {
        const found = await searchPlaces(trimmed, {
          lat: origin.lat,
          lng: origin.lng,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        lastCompletedQueryRef.current = trimmed;
        inFlightQueryRef.current = '';
        setIsSearching(false);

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

        inFlightQueryRef.current = '';
        setIsSearching(false);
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

  // 입력값 변경 시 실시간 디바운스 자동 검색
  useEffect(() => {
    const trimmed = query.trim();

    if (!trimmed) {
      abortRef.current?.abort();
      lastCompletedQueryRef.current = '';
      inFlightQueryRef.current = '';
      const id = window.setTimeout(() => {
        setIsSearching(false);
        setResults([]);
        setSelectedPlaceId(null);
        setSearchErrorMessage(undefined);
        setStage((prev) => (prev === 'location-error' ? prev : 'input'));
      }, 0);
      return () => window.clearTimeout(id);
    }

    if (trimmed === lastCompletedQueryRef.current || trimmed === inFlightQueryRef.current) {
      return;
    }

    const delayMs = navState?.autoSearch && trimmed === initialQuery.trim() ? 0 : LIVE_SEARCH_DEBOUNCE_MS;
    const timer = window.setTimeout(() => {
      void runSearch(trimmed);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [initialQuery, navState?.autoSearch, query, runSearch]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    lastCompletedQueryRef.current = '';
    void runSearch(trimmed);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    lastCompletedQueryRef.current = '';
    inFlightQueryRef.current = '';
    setQuery('');
    setIsSearching(false);
    setResults([]);
    setSelectedPlaceId(null);
    setSearchErrorMessage(undefined);
    setStage('input');
    inputRef.current?.focus();
  };

  const handleSelectSuggestion = useCallback(
    (keyword: string) => {
      lastCompletedQueryRef.current = '';
      setQuery(keyword);
      void runSearch(keyword);
    },
    [runSearch],
  );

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

  const handleFocusInput = useCallback(() => {
    setStage('input');
    inputRef.current?.focus();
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
    lastCompletedQueryRef.current = '';
    void runSearch(query);
  }, [query, runSearch]);

  const handleBack = () => {
    abortRef.current?.abort();
    if (stage === 'location-error') {
      setStage('input');
      return;
    }
    navigate(-1);
  };

  const pageTitle = isOrigin ? '출발지 입력' : '목적지 입력';
  const hasQuery = query.trim().length > 0;

  return (
    <S.Container>
      <S.TopBar>
        <S.BackButton type="button" onClick={handleBack}>
          이전
        </S.BackButton>
        <S.PageTitle>{pageTitle}</S.PageTitle>
      </S.TopBar>

      {isOrigin ? (
        stage === 'location-error' ? (
          <S.SummaryRow aria-label="현재 위치 상태">
            <S.SummaryInfo>
              <S.SmallLabel>현재 위치</S.SmallLabel>
              <S.SummaryValue>확인 불가</S.SummaryValue>
            </S.SummaryInfo>
          </S.SummaryRow>
        ) : (
          <S.SummaryRow aria-label="출발 방법">
            <S.SummaryInfo>
              <S.SmallLabel>출발 방법</S.SmallLabel>
              <S.SummaryValue>직접 입력</S.SummaryValue>
            </S.SummaryInfo>
            <S.InlineOutlineButton
              type="button"
              onClick={handleRetryLocation}
              disabled={geoStatus === 'locating'}
            >
              {geoStatus === 'locating' ? '확인 중...' : '현위치'}
            </S.InlineOutlineButton>
          </S.SummaryRow>
        )
      ) : (
        <S.SummaryRow aria-label="출발지 정보">
          <S.SummaryInfo>
            <S.SmallLabel>출발지</S.SmallLabel>
            <S.SummaryValue>{origin.name}</S.SummaryValue>
          </S.SummaryInfo>
          <S.InlineOutlineButton type="button" onClick={handleChangeOrigin}>
            변경
          </S.InlineOutlineButton>
        </S.SummaryRow>
      )}

      <form onSubmit={handleSubmit}>
        <S.FieldBlock>
          <S.FieldLabel htmlFor="place-search-input">
            {isOrigin ? '출발지' : '목적지'}
          </S.FieldLabel>
          <S.InputRow>
            <S.InputBox onClick={() => inputRef.current?.focus()}>
              <S.TextInput
                ref={inputRef}
                id="place-search-input"
                type="text"
                enterKeyHint="search"
                value={query}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  if (stage === 'location-error') {
                    setStage('input');
                  }
                  setQuery(nextValue);
                }}
                placeholder={isOrigin ? '예: 시청역' : '예: 서울시청'}
                autoFocus={!hasInitialResults}
              />
              {!isOrigin && (
                <S.InlineCameraButton
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleGoToCamera();
                  }}
                >
                  사진으로 입력
                </S.InlineCameraButton>
              )}
            </S.InputBox>
            <S.SideActionButton type="button" onClick={handleClear} disabled={!query}>
              지우기
            </S.SideActionButton>
          </S.InputRow>
        </S.FieldBlock>
      </form>

      {stage === 'location-error' ? (
        <ErrorView
          kind="location"
          targetType="origin"
          errorMessage={geoError?.message}
          onRetryLocation={handleRetryLocation}
          onFocusInput={handleFocusInput}
        />
      ) : !hasQuery ? (
        isOrigin ? (
          <Origin onSelectSuggestion={handleSelectSuggestion} />
        ) : (
          <Destination onSelectSuggestion={handleSelectSuggestion} />
        )
      ) : results.length > 0 ? (
        <Result
          targetType={targetType}
          results={results}
          selectedPlaceId={selectedPlaceId}
          isSearching={isSearching}
          onSelectPlace={setSelectedPlaceId}
          onConfirm={handleConfirmPlace}
        />
      ) : isSearching ? (
        <S.InlineLoadingBox role="status" aria-live="polite">
          <LoadingProgressBar />
          <S.LoadingHint>입력한 장소를 찾고 있어요...</S.LoadingHint>
        </S.InlineLoadingBox>
      ) : stage === 'empty-error' ? (
        <ErrorView kind="empty" targetType={targetType} errorMessage={searchErrorMessage} />
      ) : stage === 'request-error' ? (
        <ErrorView
          kind="request"
          targetType={targetType}
          errorMessage={searchErrorMessage}
          onRetrySearch={handleRetrySearch}
        />
      ) : null}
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
