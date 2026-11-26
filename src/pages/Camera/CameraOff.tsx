import Button from '../../components/common/Button';
import { detectClientEnvironment } from '../../utils/env';
import { getCameraPermissionGuide } from '../../utils/camera';
import * as S from './CameraPage.styles';

interface CameraOffProps {
  errorMessage?: string;
  onDirectInput: () => void;
  onRetryCamera: () => void;
  onSelectPhotoFile: () => void;
  onSampleCapture: () => void;
}

function CameraOff({
  errorMessage,
  onDirectInput,
  onRetryCamera,
  onSelectPhotoFile,
  onSampleCapture,
}: CameraOffProps) {
  const { os } = detectClientEnvironment();
  const guides = getCameraPermissionGuide(os);

  return (
    <>
      <S.InstructionHeading>
        사진을 찍을 수 없어요
        <br />
        직접 입력으로 계속해요
      </S.InstructionHeading>

      <S.Viewfinder>
        <S.GuideFrame>
          <S.GuideFrameText>카메라 꺼짐</S.GuideFrameText>
        </S.GuideFrame>
        <S.ViewfinderCaption>
          {errorMessage || '카메라 사용을 허용한 뒤 다시 시도해 주세요.'}
        </S.ViewfinderCaption>
        <S.PermissionGuideList>
          {guides.map((line) => (
            <li key={line}>• {line}</li>
          ))}
        </S.PermissionGuideList>
      </S.Viewfinder>

      <S.BottomActions>
        <Button variant="primary" fullWidth onClick={onDirectInput}>
          직접 입력
        </Button>
        <Button variant="secondary" fullWidth onClick={onRetryCamera}>
          다시 시도
        </Button>
        <Button variant="subtle" size="md" fullWidth onClick={onSelectPhotoFile}>
          사진 파일에서 불러오기
        </Button>
        <Button variant="ghost" size="sm" fullWidth onClick={onSampleCapture}>
          예시 종이 사진으로 인식 체험하기 (서울시청)
        </Button>
      </S.BottomActions>
    </>
  );
}

export default CameraOff;
