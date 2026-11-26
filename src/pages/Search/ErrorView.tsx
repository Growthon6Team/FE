import Button from '../../components/common/Button';
import type { SearchTargetType } from '../../types/place';
import * as S from './SearchPage.styles';

interface ErrorViewProps {
  targetType: SearchTargetType;
  originName: string;
  query: string;
  errorMessage?: string;
  onChangeOrigin?: () => void;
  onRetryLocation?: () => void;
  onGoToCamera?: () => void;
  onEditInput: () => void;
}

function ErrorView({
  targetType,
  originName,
  query,
  errorMessage,
  onChangeOrigin,
  onRetryLocation,
  onGoToCamera,
  onEditInput,
}: ErrorViewProps) {
  if (targetType === 'origin') {
    return (
      <>
        <S.SummaryRow aria-label="현재 위치 상태">
          <S.SummaryInfo>
            <S.SmallLabel>현재 위치</S.SmallLabel>
            <S.SummaryValue>확인 불가</S.SummaryValue>
          </S.SummaryInfo>
        </S.SummaryRow>

        <S.FieldBlock>
          <S.SmallLabel>출발지</S.SmallLabel>
          <S.StaticQueryBox>
            <S.QueryText>{query || '출발지 입력'}</S.QueryText>
            <Button variant="secondary" size="sm" onClick={onEditInput}>
              수정
            </Button>
          </S.StaticQueryBox>
        </S.FieldBlock>

        <S.PromptHeading>출발지를 직접 입력해요</S.PromptHeading>

        <S.InfoBox>
          <S.InfoTitle>위치 사용을 확인해요</S.InfoTitle>
          <S.InfoDesc>
            {errorMessage || '출발지를 직접 정해도 괜찮아요. 위치 권한은 설정에서 바꿀 수 있어요.'}
          </S.InfoDesc>
        </S.InfoBox>

        <S.BottomActions>
          <Button variant="secondary" fullWidth onClick={onRetryLocation}>
            위치 다시 확인
          </Button>
          <Button variant="primary" fullWidth onClick={onEditInput}>
            출발지 입력
          </Button>
        </S.BottomActions>
      </>
    );
  }

  return (
    <>
      <S.SummaryRow aria-label="출발지 정보">
        <S.SummaryInfo>
          <S.SmallLabel>출발지</S.SmallLabel>
          <S.SummaryValue>{originName}</S.SummaryValue>
        </S.SummaryInfo>
        <Button variant="secondary" size="sm" onClick={onChangeOrigin}>
          변경
        </Button>
      </S.SummaryRow>

      <S.FieldBlock>
        <S.SmallLabel>목적지</S.SmallLabel>
        <S.StaticQueryBox>
          <S.QueryText>{query}</S.QueryText>
        </S.StaticQueryBox>
      </S.FieldBlock>

      <S.PromptHeading>검색한 장소가 없어요</S.PromptHeading>

      <S.InfoBox>
        <S.InfoTitle>다시 입력해 주세요</S.InfoTitle>
        <S.InfoDesc>
          이름이나 주소를 확인해 주세요.
          <br />
          입력한 글자를 고칠 수 있어요.
        </S.InfoDesc>
      </S.InfoBox>

      <S.BottomActions>
        <Button variant="secondary" fullWidth onClick={onGoToCamera}>
          사진으로 입력
        </Button>
        <Button variant="primary" fullWidth onClick={onEditInput}>
          목적지 수정
        </Button>
      </S.BottomActions>
    </>
  );
}

export default ErrorView;
