import { memo, useDeferredValue } from 'react';
import { CheckMarkIcon } from '../../components/common/BrandIcons';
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
          <S.InlineOutlineButton type="button" onClick={onChangeOrigin}>
            변경
          </S.InlineOutlineButton>
        </S.SummaryRow>
      )}

      <S.FieldBlock>
        <S.FieldLabel as="span">{isOrigin ? '출발지' : '목적지'}</S.FieldLabel>
        <S.InputRow>
          <S.StaticQueryBox>
            <S.QueryText>{query}</S.QueryText>
          </S.StaticQueryBox>
          {!isSingle && (
            <S.SideActionButton type="button" onClick={onEditQuery}>
              수정
            </S.SideActionButton>
          )}
        </S.InputRow>
      </S.FieldBlock>

      {isSingle && singlePlace ? (
        <>
          <S.PromptHeading>
            {isOrigin ? '여기서 출발할까요?' : '이 장소가 맞나요?'}
          </S.PromptHeading>

          <S.ConfirmCard>
            <S.CandidateName>{singlePlace.name}</S.CandidateName>
            <S.CandidateAddress>
              {isOrigin ? (
                singlePlace.address
              ) : (
                <>
                  {singlePlace.address} ·
                  <br />
                  입력한 이름과 주소를 확인해요
                </>
              )}
            </S.CandidateAddress>
          </S.ConfirmCard>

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
            {isOrigin ? '어느 장소에서 출발할까요?' : '어느 장소로 가시나요?'}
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
                  {selected && (
                    <S.SelectedBadge>
                      <CheckMarkIcon size={14} />
                      선택됨
                    </S.SelectedBadge>
                  )}
                  <S.CandidateName>{place.name}</S.CandidateName>
                  <S.CandidateAddress>{place.address}</S.CandidateAddress>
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
