import { memo, useDeferredValue, type KeyboardEvent } from 'react';
import { CheckMarkIcon } from '../../components/common/BrandIcons';
import type { Place, SearchTargetType } from '../../types/place';
import * as S from './SearchPage.styles';

interface ResultProps {
  targetType: SearchTargetType;
  results: Place[];
  selectedPlaceId: string | null;
  isSearching?: boolean;
  onSelectPlace: (placeId: string) => void;
  onConfirm: () => void;
}

function Result({
  targetType,
  results,
  selectedPlaceId,
  isSearching = false,
  onSelectPlace,
  onConfirm,
}: ResultProps) {
  const deferredResults = useDeferredValue(results);
  const isSingle = deferredResults.length === 1;
  const isOrigin = targetType === 'origin';
  const singlePlace = isSingle ? deferredResults[0] : null;
  const confirmLabel = isOrigin ? '이 출발지 사용' : '여기로 가기';

  const handleCardKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    selected: boolean,
    placeId: string,
  ) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (selected) {
        onConfirm();
      } else {
        onSelectPlace(placeId);
      }
    }
  };

  return (
    <>
      {isSearching && (
        <S.InlineSearchStatus role="status" aria-live="polite">
          장소를 다시 찾고 있어요...
        </S.InlineSearchStatus>
      )}

      {isSingle && singlePlace ? (
        <>
          <S.PromptHeading>
            {isOrigin ? '여기서 출발할까요?' : '이 장소가 맞나요?'}
          </S.PromptHeading>

          <S.CandidateCard
            role="button"
            tabIndex={0}
            $selected
            onClick={onConfirm}
            onKeyDown={(event) => handleCardKeyDown(event, true, singlePlace.id)}
            aria-pressed="true"
            style={{ marginBottom: 24 }}
          >
            <S.CardTopRow>
              <S.SelectedBadge>선택됨</S.SelectedBadge>
              <S.CardConfirmButton
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onConfirm();
                }}
              >
                <CheckMarkIcon size={15} />
                {confirmLabel}
              </S.CardConfirmButton>
            </S.CardTopRow>
            <S.CandidateName>{singlePlace.name}</S.CandidateName>
            <S.CandidateAddress>{singlePlace.address}</S.CandidateAddress>
          </S.CandidateCard>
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
                  role="button"
                  tabIndex={0}
                  $selected={selected}
                  onClick={() => {
                    if (selected) {
                      onConfirm();
                      return;
                    }
                    onSelectPlace(place.id);
                  }}
                  onKeyDown={(event) => handleCardKeyDown(event, selected, place.id)}
                  aria-pressed={selected}
                >
                  {selected && (
                    <S.CardTopRow>
                      <S.SelectedBadge>선택됨</S.SelectedBadge>
                      <S.CardConfirmButton
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onConfirm();
                        }}
                      >
                        <CheckMarkIcon size={15} />
                        {confirmLabel}
                      </S.CardConfirmButton>
                    </S.CardTopRow>
                  )}
                  <S.CandidateName>{place.name}</S.CandidateName>
                  <S.CandidateAddress>{place.address}</S.CandidateAddress>
                </S.CandidateCard>
              );
            })}
          </S.CandidateList>
        </>
      )}
    </>
  );
}

export default memo(Result);
