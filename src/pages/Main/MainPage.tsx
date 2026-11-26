import { useNavigate } from 'react-router-dom';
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
  const setDestination = useRouteStore((state) => state.setDestination);
  const recentPlaces = useRecentStore((state) => state.recentPlaces);
  const addRecentPlace = useRecentStore((state) => state.addRecentPlace);
  const clearRecentPlaces = useRecentStore((state) => state.clearRecentPlaces);

  const displayedOrigin = origin ?? storeOrigin.name;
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
        <S.AppTitle>쉼표길</S.AppTitle>
      </S.Header>

      <S.OriginCard aria-label="출발지 정보">
        <S.OriginInfo>
          <S.OriginLabel>출발지</S.OriginLabel>
          <S.OriginValue>{displayedOrigin}</S.OriginValue>
        </S.OriginInfo>
        <S.ChangeButton type="button" onClick={handleChangeOrigin}>
          변경
        </S.ChangeButton>
      </S.OriginCard>

      <S.Section>
        <S.SectionTitle>어디로 가실까요?</S.SectionTitle>
        <S.InputMethodGrid>
          <S.PhotoInputButton type="button" onClick={handlePhotoInput}>
            사진 입력
          </S.PhotoInputButton>
          <S.DirectInputButton type="button" onClick={handleDirectInput}>
            직접 입력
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
