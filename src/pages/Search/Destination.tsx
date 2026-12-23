import { memo } from 'react';
import * as S from './SearchPage.styles';

interface DestinationProps {
  onSelectSuggestion: (keyword: string) => void;
}

const DESTINATION_SUGGESTIONS = ['서울시청', '관악구청', '서울역', '서울대학교병원'];

function Destination({ onSelectSuggestion }: DestinationProps) {
  return (
    <>
      <S.HelperText>이름이나 주소를 입력하면 바로 찾아요</S.HelperText>

      <S.QuickChipRow aria-label="예시 목적지">
        {DESTINATION_SUGGESTIONS.map((keyword) => (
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

export default memo(Destination);
