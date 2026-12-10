import { memo, useDeferredValue } from 'react';
import Button from '../../components/common/Button';
import type { Place, SearchTargetType } from '../../types/place';
import * as S from './SearchPage.styles';

interface ResultProps {
  targetType: SearchTargetType;
  originName: string;
  query: string;
  results: Place[];
  selectedPlaceId: string | null;
  onChangeOrigin: () => void;
  onSelectPlace: (placeId: string) => void;
  onEditQuery: () => void;
  onConfirm: () => void;
}

function Result({
  targetType,
  originName,
  query,
  results,
  selectedPlaceId,
  onChangeOrigin,
  onSelectPlace,
  onEditQuery,
  onConfirm,
}: ResultProps) {
  const deferredResults = useDeferredValue(results);
  const isSingle = deferredResults.length === 1;
  const isOrigin = targetType === 'origin';
  const singlePlace = isSingle ? deferredResults[0] : null;

  return (
    <>
      {!isOrigin && (
        <S.SummaryRow aria-label="출발지 정보">
          <S.SummaryInfo>
            <S.SmallLabel>출발지</S.SmallLabel>
            <S.SummaryValue>{originName}</S.SummaryValue>
          </S.SummaryInfo>
          <Button variant="secondary" size="sm" onClick={onChangeOrigin}>
            변경
          </Button>
        </S.SummaryRow>
      )}

      <S.FieldBlock>
        <S.SmallLabel>{isOrigin ? '출발지' : '목적지'}</S.SmallLabel>
        <S.StaticQueryBox>
          <S.QueryText>{query}</S.QueryText>
          {!isSingle && (
            <Button variant="secondary" size="sm" onClick={onEditQuery}>
              수정
            </Button>
          )}
        </S.StaticQueryBox>
      </S.FieldBlock>

      {isSingle && singlePlace ? (
        <>
          <S.PromptHeading>
            {isOrigin ? '여기서 출발할까요?' : '이 장소가 맞나요?'}
          </S.PromptHeading>

          <S.CandidateCard as="div" $selected>
            <S.CandidateName>{singlePlace.name}</S.CandidateName>
            <S.CandidateAddress>{singlePlace.address}</S.CandidateAddress>
            <S.CandidateBadge $selected>
              {isOrigin ? '선택한 출발지를 확인해 주세요' : '입력한 이름과 주소를 확인해요'}
            </S.CandidateBadge>
          </S.CandidateCard>

          <S.BottomActions>
            <Button variant="secondary" fullWidth onClick={onEditQuery}>
              {isOrigin ? '출발지 수정' : '목적지 수정'}
            </Button>
            <Button variant="primary" fullWidth onClick={onConfirm}>
              {isOrigin ? '이 출발지 사용' : '여기로 가기'}
            </Button>
          </S.BottomActions>
        </>
      ) : (
        <>
          <S.PromptHeading>
            {isOrigin ? '어느 장소에서 출발할까요?' : '어느 장소로 가실까요?'}
          </S.PromptHeading>

          <S.CandidateList>
            {deferredResults.map((place) => {
              const selected = place.id === selectedPlaceId;
              return (
                <S.CandidateCard
                  key={place.id}
                  type="button"
                  $selected={selected}
                  onClick={() => onSelectPlace(place.id)}
                  aria-pressed={selected}
                >
                  <S.CandidateName>{place.name}</S.CandidateName>
                  <S.CandidateAddress>{place.address}</S.CandidateAddress>
                  <S.CandidateBadge $selected={selected}>
                    {selected ? '선택됨' : '이 장소 선택'}
                  </S.CandidateBadge>
                </S.CandidateCard>
              );
            })}
          </S.CandidateList>

          <S.BottomActions>
            <Button
              variant="primary"
              fullWidth
              disabled={!selectedPlaceId}
              onClick={onConfirm}
            >
              {isOrigin ? '이 출발지 사용' : '여기로 가기'}
            </Button>
          </S.BottomActions>
        </>
      )}
    </>
  );
}

export default memo(Result);
