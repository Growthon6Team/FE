import { memo } from 'react';
import Button from '../../components/common/Button';
import type { SearchTargetType } from '../../types/place';
import * as S from './SearchPage.styles';

export type SearchErrorKind = 'location' | 'empty' | 'request';

interface ErrorViewProps {
  kind?: SearchErrorKind;
  targetType: SearchTargetType;
  originName: string;
  query: string;
  errorMessage?: string;
  onChangeOrigin?: () => void;
  onRetryLocation?: () => void;
  onRetrySearch?: () => void;
  onGoToCamera?: () => void;
  onEditInput: () => void;
}

function ErrorView({
  kind,
  targetType,
  originName,
  query,
  errorMessage,
  onChangeOrigin,
  onRetryLocation,
  onRetrySearch,
  onGoToCamera,
  onEditInput,
}: ErrorViewProps) {
  const resolvedKind: SearchErrorKind = kind ?? (targetType === 'origin' ? 'location' : 'empty');

  if (resolvedKind === 'location') {
    return (
      <>
        <S.SummaryRow aria-label="현재 위치 상태">
          <S.SummaryInfo>
            <S.SmallLabel>현재 위치</S.SmallLabel>
            <S.SummaryValue>확인 불가</S.SummaryValue>
          </S.SummaryInfo>
        </S.SummaryRow>

        <S.FieldBlock>
          <S.FieldLabel as="span">출발지</S.FieldLabel>
          <S.InputRow>
            <S.StaticQueryBox>
              {query ? (
                <S.QueryText>{query}</S.QueryText>
              ) : (
                <S.QueryPlaceholder>출발지 입력</S.QueryPlaceholder>
              )}
            </S.StaticQueryBox>
            <S.SideActionButton type="button" onClick={onEditInput}>
              수정
            </S.SideActionButton>
          </S.InputRow>
        </S.FieldBlock>

        <S.PromptHeading>출발지를 직접 입력해요</S.PromptHeading>

        <S.InfoBox>
          <S.InfoTitle>위치 사용을 확인해요</S.InfoTitle>
          <S.InfoDesc>
            {errorMessage || (
              <>
                출발지를 직접 정해도 괜찮아요 ·
                <br />
                위치 권한은 설정에서 바꿔요
              </>
            )}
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

  const isOrigin = targetType === 'origin';
  const fieldLabel = isOrigin ? '출발지' : '목적지';
  const editButtonLabel = isOrigin ? '출발지 수정' : '목적지 수정';

  if (resolvedKind === 'request') {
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
          <S.FieldLabel as="span">{fieldLabel}</S.FieldLabel>
          <S.StaticQueryBox>
            <S.QueryText>{query}</S.QueryText>
          </S.StaticQueryBox>
        </S.FieldBlock>

        <S.PromptHeading>장소를 찾지 못했어요</S.PromptHeading>

        <S.InfoBox role="alert">
          <S.InfoTitle>잠시 후 다시 시도해 주세요</S.InfoTitle>
          <S.InfoDesc>{errorMessage || '인터넷 연결을 확인해 주세요.'}</S.InfoDesc>
        </S.InfoBox>

        <S.BottomActions>
          <Button variant="secondary" fullWidth onClick={onEditInput}>
            {editButtonLabel}
          </Button>
          {onRetrySearch && (
            <Button variant="primary" fullWidth onClick={onRetrySearch}>
              다시 시도
            </Button>
          )}
        </S.BottomActions>
      </>
    );
  }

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
        <S.FieldLabel as="span">{fieldLabel}</S.FieldLabel>
        <S.StaticQueryBox>
          <S.QueryText>{query}</S.QueryText>
        </S.StaticQueryBox>
      </S.FieldBlock>

      <S.PromptHeading>검색한 장소가 없어요</S.PromptHeading>

      <S.InfoBox>
        <S.InfoTitle>다시 입력해 주세요</S.InfoTitle>
        <S.InfoDesc>
          {errorMessage ? (
            errorMessage
          ) : (
            <>
              이름이나 주소를 확인해 주세요 ·
              <br />
              입력한 글자를 고칠 수 있어요
            </>
          )}
        </S.InfoDesc>
      </S.InfoBox>

      <S.BottomActions>
        {!isOrigin && onGoToCamera && (
          <Button variant="secondary" fullWidth onClick={onGoToCamera}>
            사진으로 입력
          </Button>
        )}
        <Button variant="primary" fullWidth onClick={onEditInput}>
          {editButtonLabel}
        </Button>
      </S.BottomActions>
    </>
  );
}

export default memo(ErrorView);
