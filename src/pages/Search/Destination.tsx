import type { FormEvent } from 'react';
import Button from '../../components/common/Button';
import * as S from './SearchPage.styles';

interface DestinationProps {
  originName: string;
  query: string;
  onChangeOrigin: () => void;
  onQueryChange: (value: string) => void;
  onClear: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

const DESTINATION_SUGGESTIONS = ['서울시청', '관악구청', '서울역', '서울대학교병원'];

function Destination({
  originName,
  query,
  onChangeOrigin,
  onQueryChange,
  onClear,
  onSubmit,
}: DestinationProps) {
  return (
    <>
      <S.SummaryRow aria-label="출발지 정보">
        <S.SummaryInfo>
          <S.SmallLabel>출발지</S.SmallLabel>
          <S.SummaryValue>{originName}</S.SummaryValue>
        </S.SummaryInfo>
        <S.InlineOutlineButton type="button" onClick={onChangeOrigin}>
          변경
        </S.InlineOutlineButton>
      </S.SummaryRow>

      <form onSubmit={onSubmit}>
        <S.FieldBlock>
          <S.FieldLabel htmlFor="destination-search-input">목적지</S.FieldLabel>
          <S.InputRow>
            <S.InputBox>
              <S.TextInput
                id="destination-search-input"
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="예: 서울시청"
                autoFocus
              />
            </S.InputBox>
            <S.SideActionButton type="button" onClick={onClear} disabled={!query}>
              지우기
            </S.SideActionButton>
          </S.InputRow>
        </S.FieldBlock>

        <S.HelperText>이름이나 주소를 입력해요</S.HelperText>

        <Button type="submit" variant="primary" fullWidth disabled={!query.trim()}>
          장소 검색
        </Button>

        <S.QuickChipRow aria-label="예시 목적지">
          {DESTINATION_SUGGESTIONS.map((keyword) => (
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

export default Destination;
