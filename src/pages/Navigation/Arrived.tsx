import { memo, useMemo } from 'react';
import Button from '../../components/common/Button';
import MapView from '../../components/map/MapView';
import type { Place } from '../../types/place';
import * as S from './NavigationPage.styles';

interface ArrivedProps {
  destination: Place;
  onFindNewRoute: () => void;
}

function Arrived({ destination, onFindNewRoute }: ArrivedProps) {
  const destinationCoords = useMemo(
    () => ({ lat: destination.lat, lng: destination.lng }),
    [destination.lat, destination.lng],
  );

  return (
    <>
      <S.ArrivedHeader>
        <S.LogoMark src={`${import.meta.env.BASE_URL}Glowthon6logo.png`} alt="" aria-hidden="true" />
        <S.BrandTitle>쉼표길</S.BrandTitle>
      </S.ArrivedHeader>

      <S.ArrivedBlock>
        <S.ArrivedTitle>목적지에 도착했어요</S.ArrivedTitle>
        <S.ArrivedPlace>{destination.name}</S.ArrivedPlace>
        <S.ArrivedAddress>{destination.address}</S.ArrivedAddress>
      </S.ArrivedBlock>

      <S.MapSlot>
        <MapView
          arrived
          destinationCoords={destinationCoords}
          destinationName={destination.name}
          minHeight={380}
        />
      </S.MapSlot>

      <S.BottomActions>
        <Button variant="primary" fullWidth onClick={onFindNewRoute}>
          새 길 찾기
        </Button>
      </S.BottomActions>
    </>
  );
}

export default memo(Arrived);
