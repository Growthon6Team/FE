import Button from '../../components/common/Button';
import { getCameraPermissionGuide } from '../../utils/camera';
import { detectClientEnvironment } from '../../utils/env';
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
        종이에 적힌 목적지를
        <br />
        네모 안에 맞춰 주세요
      </S.InstructionHeading>

      <S.Viewfinder>
        <S.CameraOffTitle>카메라 꺼짐</S.CameraOffTitle>
        <S.CameraOffDesc>
          {errorMessage || '카메라 사용을 허용한 뒤 다시 시도해 주세요'}
        </S.CameraOffDesc>
        <S.PermissionGuideList>
          {guides.map((line) => (
            <li key={line}>• {line}</li>
          ))}
        </S.PermissionGuideList>
      </S.Viewfinder>

      <S.BottomActions>
        <Button variant="secondary" fullWidth onClick={onDirectInput}>
          직접 입력
        </Button>
        <Button variant="primary" fullWidth onClick={onRetryCamera}>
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
