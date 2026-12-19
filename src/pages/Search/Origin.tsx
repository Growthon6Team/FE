import type { FormEvent } from 'react';
import Button from '../../components/common/Button';
import * as S from './SearchPage.styles';

interface OriginProps {
  query: string;
  locating: boolean;
  onQueryChange: (value: string) => void;
  onClear: () => void;
  onUseCurrentLocation: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

const ORIGIN_SUGGESTIONS = ['시청역', '서울역', '서울시청'];

function Origin({
  query,
  locating,
  onQueryChange,
  onClear,
  onUseCurrentLocation,
  onSubmit,
}: OriginProps) {
  return (
    <>
      <S.SummaryRow aria-label="출발 방법">
        <S.SummaryInfo>
          <S.SmallLabel>출발 방법</S.SmallLabel>
          <S.SummaryValue>직접 입력</S.SummaryValue>
        </S.SummaryInfo>
        <S.InlineOutlineButton
          type="button"
          onClick={onUseCurrentLocation}
          disabled={locating}
        >
          {locating ? '확인 중...' : '현위치'}
        </S.InlineOutlineButton>
      </S.SummaryRow>

      <form onSubmit={onSubmit}>
        <S.FieldBlock>
          <S.FieldLabel htmlFor="origin-search-input">출발지</S.FieldLabel>
          <S.InputRow>
            <S.InputBox>
              <S.TextInput
                id="origin-search-input"
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="예: 시청역"
                autoFocus
              />
            </S.InputBox>
            <S.SideActionButton type="button" onClick={onClear} disabled={!query}>
              지우기
            </S.SideActionButton>
          </S.InputRow>
        </S.FieldBlock>

        <S.HelperText>출발할 곳을 입력해요</S.HelperText>

        <Button type="submit" variant="primary" fullWidth disabled={!query.trim()}>
          출발지 검색
        </Button>

        <S.QuickChipRow aria-label="자주 찾는 출발지">
          {ORIGIN_SUGGESTIONS.map((keyword) => (
            <S.QuickChip
              key={keyword}
              type="button"
              onClick={() => onQueryChange(keyword)}
            >
              {keyword}
            </S.QuickChip>
          ))}
        </S.QuickChipRow>
      </form>
    </>
  );
}

export default Origin;
