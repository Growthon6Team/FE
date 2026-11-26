import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { searchPlaces } from '../../api/placeApi';
import Button from '../../components/common/Button';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useRecentStore } from '../../store/useRecentStore';
import { useRouteStore } from '../../store/useRouteStore';
import type { Place, SearchTargetType } from '../../types/place';
import Destination from './Destination';
import ErrorView from './ErrorView';
import Origin from './Origin';
import Result from './Result';
import * as S from './SearchPage.styles';

type SearchStage = 'input' | 'loading' | 'result' | 'location-error' | 'empty-error';

interface SearchLocationState {
  initialQuery?: string;
  autoSearch?: boolean;
}

interface SearchContentProps {
  targetType: SearchTargetType;
  navState: SearchLocationState | null;
}

function SearchContent({ targetType, navState }: SearchContentProps) {
  const navigate = useNavigate();

  const origin = useRouteStore((state) => state.origin);
  const setOrigin = useRouteStore((state) => state.setOrigin);
  const resetOriginToCurrent = useRouteStore((state) => state.resetOriginToCurrent);
  const setDestination = useRouteStore((state) => state.setDestination);
  const addRecentPlace = useRecentStore((state) => state.addRecentPlace);

  const { status: geoStatus, error: geoError, requestCurrentPosition } = useGeolocation();

  const [query, setQuery] = useState(navState?.initialQuery ?? '');
  const [stage, setStage] = useState<SearchStage>('input');
  const [results, setResults] = useState<Place[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const runSearch = useCallback(async (searchText: string) => {
    const trimmed = searchText.trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStage('loading');
    try {
      const found = await searchPlaces(trimmed, controller.signal);
      if (controller.signal.aborted) return;

      if (found.length === 0) {
        setResults([]);
        setSelectedPlaceId(null);
        setStage('empty-error');
        return;
      }

      setResults(found);
      setSelectedPlaceId(found[0].id);
      setStage('result');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setResults([]);
      setSelectedPlaceId(null);
      setStage('empty-error');
    }
  }, []);

  useEffect(() => {
    if (!navState?.autoSearch || !navState.initialQuery) return;
    const id = window.setTimeout(() => {
      void runSearch(navState.initialQuery!);
    }, 0);
    return () => window.clearTimeout(id);
  }, [navState?.autoSearch, navState?.initialQuery, runSearch]);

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

  const handleUseCurrentLocation = async () => {
    const pos = await requestCurrentPosition();
    if (!pos) {
      setStage('location-error');
      return;
    }
    resetOriginToCurrent({ lat: pos.lat, lng: pos.lng });
    navigate(-1);
  };

  const handleConfirmPlace = () => {
    const chosen = results.find((item) => item.id === selectedPlaceId) ?? results[0];
    if (!chosen) return;

    if (targetType === 'origin') {
      setOrigin(chosen);
      navigate(-1);
      return;
    }

    setDestination(chosen);
    addRecentPlace(chosen);
    navigate('/route-select');
  };

  const handleBack = () => {
    if (stage === 'loading') {
      handleCancelSearch();
      return;
    }
    if (stage === 'result' || stage === 'empty-error' || stage === 'location-error') {
      setStage('input');
      return;
    }
    navigate(-1);
  };

  const getPageTitle = (): string => {
    if (stage === 'loading') return '장소 검색';
    if (stage === 'location-error') return '출발지 설정';
    if (stage === 'result') {
      if (results.length === 1) {
        return targetType === 'origin' ? '출발지 확인' : '목적지 확인';
      }
      return '장소 선택';
    }
    return targetType === 'origin' ? '출발지 입력' : '목적지 입력';
  };

  return (
    <S.Container>
      <S.TopBar>
        <S.BackButton type="button" onClick={handleBack}>
          이전
        </S.BackButton>
        <S.PageTitle>{getPageTitle()}</S.PageTitle>
      </S.TopBar>

      {stage === 'input' &&
        (targetType === 'origin' ? (
          <Origin
            query={query}
            locating={geoStatus === 'locating'}
            onQueryChange={setQuery}
            onClear={() => setQuery('')}
            onUseCurrentLocation={() => void handleUseCurrentLocation()}
            onSubmit={handleSubmit}
          />
        ) : (
          <Destination
            originName={origin.name}
            query={query}
            onChangeOrigin={() => navigate('/search/origin')}
            onQueryChange={setQuery}
            onClear={() => setQuery('')}
            onSubmit={handleSubmit}
          />
        ))}

      {stage === 'loading' && (
        <>
          <S.LoadingBox role="status" aria-live="polite">
            <S.InfoTitle>잠시만 기다려 주세요</S.InfoTitle>
            <S.InfoDesc>
              입력한 이름과 주소를 확인해요.
              <br />
              검색이 끝나면 장소를 보여드려요.
            </S.InfoDesc>
          </S.LoadingBox>
          <S.BottomActions>
            <Button variant="primary" fullWidth onClick={handleCancelSearch}>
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
          onChangeOrigin={() => navigate('/search/origin')}
          onSelectPlace={setSelectedPlaceId}
          onEditQuery={() => setStage('input')}
          onConfirm={handleConfirmPlace}
        />
      )}

      {stage === 'location-error' && (
        <ErrorView
          targetType="origin"
          originName={origin.name}
          query={query}
          errorMessage={geoError?.message}
          onRetryLocation={() => void handleUseCurrentLocation()}
          onEditInput={() => setStage('input')}
        />
      )}

      {stage === 'empty-error' && (
        <ErrorView
          targetType="destination"
          originName={origin.name}
          query={query}
          onChangeOrigin={() => navigate('/search/origin')}
          onGoToCamera={() => navigate('/camera')}
          onEditInput={() => setStage('input')}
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
