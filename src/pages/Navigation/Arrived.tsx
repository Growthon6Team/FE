import Button from '../../components/common/Button';
import MapView from '../../components/map/MapView';
import type { Place } from '../../types/place';
import * as S from './NavigationPage.styles';

interface ArrivedProps {
  destination: Place;
  onFindNewRoute: () => void;
}

function Arrived({ destination, onFindNewRoute }: ArrivedProps) {
  return (
    <>
      <S.ArrivedHeader>
        <S.BrandTitle>쉼표길</S.BrandTitle>
      </S.ArrivedHeader>

      <S.ArrivedBlock>
        <S.ArrivedTitle>목적지에 도착했어요</S.ArrivedTitle>
        <S.ArrivedPlace>{destination.name}</S.ArrivedPlace>
        <S.ArrivedAddress>{destination.address}</S.ArrivedAddress>
      </S.ArrivedBlock>

      <S.MapSlot>
        <MapView arrived destinationName={destination.name} height={280} />
      </S.MapSlot>

      <S.BottomActions>
        <Button variant="primary" fullWidth onClick={onFindNewRoute}>
          새 길 찾기
        </Button>
      </S.BottomActions>
    </>
  );
}

export default Arrived;
