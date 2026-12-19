import { memo } from 'react';
import Button from '../../components/common/Button';
import * as S from './NavigationPage.styles';

interface StopGuideProps {
  onContinue: () => void;
  onConfirmStop: () => void;
}

function StopGuide({ onContinue, onConfirmStop }: StopGuideProps) {
  return (
    <S.ModalBackdrop role="dialog" aria-modal="true" aria-labelledby="stop-guide-title">
      <S.ModalCard>
        <S.ModalTitle id="stop-guide-title">안내를 끝낼까요?</S.ModalTitle>
        <S.ModalDesc>선택한 길의 안내가 멈춰요</S.ModalDesc>
        <S.ModalNote>목적지는 그대로 유지돼요</S.ModalNote>

        <Button variant="secondary" fullWidth onClick={onContinue}>
          계속 안내받기
        </Button>
        <Button variant="primary" fullWidth onClick={onConfirmStop}>
          안내 끝내기
        </Button>
      </S.ModalCard>
    </S.ModalBackdrop>
  );
}

export default memo(StopGuide);
