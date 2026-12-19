import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckMarkIcon } from '../../components/common/BrandIcons';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useRecentStore } from '../../store/useRecentStore';
import { useRouteStore } from '../../store/useRouteStore';
import type { Place } from '../../types/place';
import * as S from './MainPage.styles';

export interface DestinationItem {
  id: string;
  name: string;
  address: string;
  lat?: number;
  lng?: number;
}

interface MainPageProps {
  origin?: string;
  recentDestinations?: DestinationItem[];
  onChangeOrigin?: () => void;
  onSelectPhotoInput?: () => void;
  onSelectDirectInput?: () => void;
  onClearRecent?: () => void;
  onSelectDestination?: (destination: DestinationItem) => void;
}

function MainPage({
  origin,
  recentDestinations,
  onChangeOrigin,
  onSelectPhotoInput,
  onSelectDirectInput,
  onClearRecent,
  onSelectDestination,
}: MainPageProps) {
  const navigate = useNavigate();
  const storeOrigin = useRouteStore((state) => state.origin);
  const locationStatus = useRouteStore((state) => state.locationStatus);
  const locationError = useRouteStore((state) => state.locationError);
  const resetOriginToCurrent = useRouteStore((state) => state.resetOriginToCurrent);
  const setLocationStatus = useRouteStore((state) => state.setLocationStatus);
  const setDestination = useRouteStore((state) => state.setDestination);
  const recentPlaces = useRecentStore((state) => state.recentPlaces);
  const addRecentPlace = useRecentStore((state) => state.addRecentPlace);
  const clearRecentPlaces = useRecentStore((state) => state.clearRecentPlaces);

  const { status: geoStatus, error: geoError, requestCurrentPosition } = useGeolocation();

  const resolveCurrentOrigin = useCallback(async () => {
    setLocationStatus('locating');
    const pos = await requestCurrentPosition();
    if (!pos) {
      setLocationStatus('unavailable');
      return;
    }

    resetOriginToCurrent({
      lat: pos.lat,
      lng: pos.lng,
    });
  }, [requestCurrentPosition, resetOriginToCurrent, setLocationStatus]);

  useEffect(() => {
    if (origin !== undefined) return;
    if (!storeOrigin.isCurrentLocation || locationStatus !== 'idle') return;

    const id = window.setTimeout(() => {
      void resolveCurrentOrigin();
    }, 0);
    return () => window.clearTimeout(id);
  }, [locationStatus, origin, resolveCurrentOrigin, storeOrigin.isCurrentLocation]);

  useEffect(() => {
    if (geoStatus === 'error' && geoError) {
      setLocationStatus('unavailable', geoError.message);
    }
  }, [geoError, geoStatus, setLocationStatus]);

  const isLocating =
    origin === undefined &&
    storeOrigin.isCurrentLocation &&
    (locationStatus === 'locating' || geoStatus === 'locating');

  const isLocationUnavailable =
    origin === undefined && storeOrigin.isCurrentLocation && locationStatus === 'unavailable';

  const displayedOrigin =
    origin ??
    (isLocating
      ? '현재 위치 확인 중...'
      : isLocationUnavailable
        ? '현재 위치 확인 불가'
        : storeOrigin.name);

  const originSubText =
    origin !== undefined
      ? undefined
      : isLocationUnavailable
        ? (geoError?.message ??
          locationError ??
          '위치 권한을 허용하거나 출발지를 직접 입력해 주세요.')
        : storeOrigin.isCurrentLocation && locationStatus === 'resolved'
          ? storeOrigin.address
          : undefined;

  const displayedRecents = recentDestinations ?? recentPlaces;

  const handleChangeOrigin = () => {
    if (onChangeOrigin) {
      onChangeOrigin();
      return;
    }
    navigate('/search/origin');
  };

  const handlePhotoInput = () => {
    if (onSelectPhotoInput) {
      onSelectPhotoInput();
      return;
    }
    navigate('/camera');
  };

  const handleDirectInput = () => {
    if (onSelectDirectInput) {
      onSelectDirectInput();
      return;
    }
    navigate('/search/destination');
  };

  const handleClearRecent = () => {
    if (onClearRecent) {
      onClearRecent();
      return;
    }
    clearRecentPlaces();
  };

  const handleSelectDestination = (item: DestinationItem) => {
    if (onSelectDestination) {
      onSelectDestination(item);
      return;
    }
    const place: Place = {
      id: item.id,
      name: item.name,
      address: item.address,
      lat: item.lat ?? 37.566535,
      lng: item.lng ?? 126.977969,
    };
    setDestination(place);
    addRecentPlace(place);
    navigate('/route-select');
  };

  return (
    <S.Container>
      <S.Header>
        <S.LogoMark src={`${import.meta.env.BASE_URL}Glowthon6logo.png`} alt="" aria-hidden="true" />
        <S.AppTitle>쉼표길</S.AppTitle>
      </S.Header>

      <S.OriginCard aria-label="출발지 정보">
        <S.OriginInfo>
          <S.OriginLabel>출발지</S.OriginLabel>
          <S.OriginValue>{displayedOrigin}</S.OriginValue>
          {originSubText && <S.OriginSubText>{originSubText}</S.OriginSubText>}
        </S.OriginInfo>
        <S.OriginActions>
          {isLocationUnavailable && (
            <S.ChangeButton type="button" onClick={() => void resolveCurrentOrigin()}>
              재확인
            </S.ChangeButton>
          )}
          <S.ChangeButton type="button" onClick={handleChangeOrigin}>
            변경
          </S.ChangeButton>
        </S.OriginActions>
      </S.OriginCard>

      <S.Section>
        <S.SectionTitle>어디로 가시나요?</S.SectionTitle>
        <S.InputMethodGrid>
          <S.PhotoInputButton type="button" onClick={handlePhotoInput}>
            <S.MethodTitle>사진 입력</S.MethodTitle>
            <S.SelectedPill>
              <CheckMarkIcon size={14} />
              선택됨
            </S.SelectedPill>
          </S.PhotoInputButton>
          <S.DirectInputButton type="button" onClick={handleDirectInput}>
            <S.MethodTitle>직접 입력</S.MethodTitle>
          </S.DirectInputButton>
        </S.InputMethodGrid>
      </S.Section>

      <S.Section>
        <S.RecentHeader>
          <S.SectionTitle>최근 목적지</S.SectionTitle>
          {displayedRecents.length > 0 && (
            <S.ClearAllButton type="button" onClick={handleClearRecent}>
              전체 삭제
            </S.ClearAllButton>
          )}
        </S.RecentHeader>

        {displayedRecents.length > 0 ? (
          <S.RecentList>
            {displayedRecents.map((item) => (
              <S.RecentCard
                key={item.id}
                type="button"
                onClick={() => handleSelectDestination(item)}
              >
                <S.RecentName>{item.name}</S.RecentName>
                <S.RecentAddress>{item.address}</S.RecentAddress>
              </S.RecentCard>
            ))}
          </S.RecentList>
        ) : (
          <S.EmptyText>최근 목적지가 없습니다.</S.EmptyText>
        )}
      </S.Section>
    </S.Container>
  );
}

export default MainPage;
