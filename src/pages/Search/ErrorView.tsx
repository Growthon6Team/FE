import { memo } from 'react';
import Button from '../../components/common/Button';
import type { SearchTargetType } from '../../types/place';
import * as S from './SearchPage.styles';

export type SearchErrorKind = 'location' | 'empty' | 'request';

interface ErrorViewProps {
  kind?: SearchErrorKind;
  targetType: SearchTargetType;
  errorMessage?: string;
  onRetryLocation?: () => void;
  onRetrySearch?: () => void;
  onFocusInput?: () => void;
}

function ErrorView({
  kind,
  targetType,
  errorMessage,
  onRetryLocation,
  onRetrySearch,
  onFocusInput,
}: ErrorViewProps) {
  const resolvedKind: SearchErrorKind = kind ?? (targetType === 'origin' ? 'location' : 'empty');

  if (resolvedKind === 'location') {
    return (
      <>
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
          <Button variant="primary" fullWidth onClick={onFocusInput}>
            출발지 입력
          </Button>
        </S.BottomActions>
      </>
    );
  }

  if (resolvedKind === 'request') {
    return (
      <>
        <S.PromptHeading>장소를 찾지 못했어요</S.PromptHeading>

        <S.InfoBox role="alert">
          <S.InfoTitle>잠시 후 다시 시도해 주세요</S.InfoTitle>
          <S.InfoDesc>{errorMessage || '인터넷 연결을 확인해 주세요.'}</S.InfoDesc>
        </S.InfoBox>

        {onRetrySearch && (
          <S.BottomActions>
            <Button variant="primary" fullWidth onClick={onRetrySearch}>
              다시 시도
            </Button>
          </S.BottomActions>
        )}
      </>
    );
  }

  return (
    <>
      <S.PromptHeading>검색한 장소가 없어요</S.PromptHeading>

      <S.InfoBox>
        <S.InfoTitle>다시 입력해 주세요</S.InfoTitle>
        <S.InfoDesc $emphasized={!errorMessage}>
          {errorMessage || '수도권(서울·경기·인천) 지역 장소만 검색돼요'}
        </S.InfoDesc>
      </S.InfoBox>
    </>
  );
}

export default memo(ErrorView);
