import { AlertCircleIcon, LoadingProgressBar } from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import * as S from './CameraPage.styles';

interface PicResultProps {
  mode: 'recognizing' | 'failed';
  errorMessage?: string;
  onBackToCamera: () => void;
  onDirectInput: () => void;
}

function PicResult({ mode, errorMessage, onBackToCamera, onDirectInput }: PicResultProps) {
  if (mode === 'recognizing') {
    return (
      <>
        <S.InstructionHeading>목적지 확인 중</S.InstructionHeading>

        <S.StatusBox role="status" aria-live="polite">
          <S.StatusTitle>
            사진 속 글자를 읽고
            <br />
            있어요
          </S.StatusTitle>
          <S.StatusSubTitle>잠시만 기다려 주세요</S.StatusSubTitle>
          <S.StatusDesc>확인이 끝나면 장소를 보여드려요</S.StatusDesc>
          <S.StatusProgressWrap>
            <LoadingProgressBar />
          </S.StatusProgressWrap>
        </S.StatusBox>

        <S.BottomActions>
          <Button variant="primary" fullWidth onClick={onBackToCamera}>
            촬영으로 돌아가기
          </Button>
        </S.BottomActions>
      </>
    );
  }

  return (
    <>
      <S.CenterMessageBox role="alert">
        <AlertCircleIcon size={80} />
        <S.StatusTitle>글자를 읽지 못했어요</S.StatusTitle>
        <S.StatusSubTitle>
          {errorMessage || '종이가 잘 보이게 다시 찍어 주세요'}
        </S.StatusSubTitle>
      </S.CenterMessageBox>

      <S.BottomActions>
        <Button variant="secondary" fullWidth onClick={onDirectInput}>
          직접 입력
        </Button>
        <Button variant="primary" fullWidth onClick={onBackToCamera}>
          다시 찍기
        </Button>
      </S.BottomActions>
    </>
  );
}

export default PicResult;
