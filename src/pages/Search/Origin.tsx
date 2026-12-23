import { memo } from 'react';
import * as S from './SearchPage.styles';

interface OriginProps {
  onSelectSuggestion: (keyword: string) => void;
}

const ORIGIN_SUGGESTIONS = ['시청역', '서울역', '서울시청'];

function Origin({ onSelectSuggestion }: OriginProps) {
  return (
    <>
      <S.HelperText>출발할 곳을 입력하면 바로 찾아요</S.HelperText>

      <S.QuickChipRow aria-label="자주 찾는 출발지">
        {ORIGIN_SUGGESTIONS.map((keyword) => (
          <S.QuickChip
            key={keyword}
            type="button"
            onClick={() => onSelectSuggestion(keyword)}
          >
            {keyword}
          </S.QuickChip>
        ))}
      </S.QuickChipRow>
    </>
  );
}

export default memo(Origin);
