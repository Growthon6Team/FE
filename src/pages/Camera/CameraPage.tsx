import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { recognizeTextFromImage } from '../../api/pictureApi';
import Button from '../../components/common/Button';
import { useCamera } from '../../hooks/useCamera';
import { readImageFileAsDataUrl } from '../../utils/camera';
import CameraOff from './CameraOff';
import * as S from './CameraPage.styles';
import PicResult from './PicResult';

type CameraViewStage = 'capturing' | 'recognizing' | 'failed';

function CameraPage() {
  const navigate = useNavigate();
  const { videoRef, status: cameraStatus, error: cameraError, startCamera, stopCamera, captureFrame } =
    useCamera('environment');

  const [stage, setStage] = useState<CameraViewStage>('capturing');
  const [ocrError, setOcrError] = useState<string | undefined>(undefined);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void startCamera('environment');
    }, 0);
    return () => {
      window.clearTimeout(id);
      ocrAbortRef.current?.abort();
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  const runOcr = useCallback(
    async (imageDataUrl: string, mockText?: string) => {
      ocrAbortRef.current?.abort();
      const controller = new AbortController();
      ocrAbortRef.current = controller;

      setStage('recognizing');
      setOcrError(undefined);

      try {
        const result = await recognizeTextFromImage(imageDataUrl, {
          signal: controller.signal,
          mockText,
        });
        if (controller.signal.aborted) return;

        stopCamera();
        navigate('/search/destination', {
          replace: true,
          state: {
            initialQuery: result.recognizedText,
            autoSearch: true,
          },
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const message =
          typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : '종이가 잘 보이게 다시 찍어 주세요.';
        setOcrError(message);
        setStage('failed');
      }
    },
    [navigate, stopCamera],
  );

  const handleCaptureClick = () => {
    const frame = captureFrame();
    if (!frame) {
      setOcrError('카메라 화면이 준비되지 않았어요. 잠시 후 다시 찍어 주세요.');
      setStage('failed');
      return;
    }
    void runOcr(frame);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      await runOcr(dataUrl);
    } catch {
      setOcrError('사진 파일을 읽지 못했어요. 다시 시도해 주세요.');
      setStage('failed');
    }
  };

  const handleSampleCapture = () => {
    void runOcr('data:image/png;base64,sample', '서울시청');
  };

  const handleBackToCamera = () => {
    ocrAbortRef.current?.abort();
    setStage('capturing');
    setOcrError(undefined);
    if (cameraStatus !== 'active') {
      void startCamera('environment');
    }
  };

  const handleBack = () => {
    if (stage === 'recognizing' || stage === 'failed') {
      handleBackToCamera();
      return;
    }
    stopCamera();
    navigate(-1);
  };

  const handleDirectInput = () => {
    stopCamera();
    navigate('/search/destination');
  };

  const pageTitle = stage === 'failed' ? '목적지 입력' : '목적지 촬영';
  const showCameraOff = stage === 'capturing' && cameraStatus === 'error';

  return (
    <S.Container>
      <S.TopBar>
        <S.BackButton type="button" onClick={handleBack}>
          이전
        </S.BackButton>
        <S.PageTitle>{pageTitle}</S.PageTitle>
      </S.TopBar>

      <S.HiddenFileInput
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFileChange(e)}
      />

      {stage === 'recognizing' && (
        <PicResult
          mode="recognizing"
          onBackToCamera={handleBackToCamera}
          onDirectInput={handleDirectInput}
        />
      )}

      {stage === 'failed' && (
        <PicResult
          mode="failed"
          errorMessage={ocrError}
          onBackToCamera={handleBackToCamera}
          onDirectInput={handleDirectInput}
        />
      )}

      {showCameraOff && (
        <CameraOff
          errorMessage={cameraError?.message}
          onDirectInput={handleDirectInput}
          onRetryCamera={() => void startCamera('environment')}
          onSelectPhotoFile={() => fileInputRef.current?.click()}
          onSampleCapture={handleSampleCapture}
        />
      )}

      {stage === 'capturing' && !showCameraOff && (
        <>
          <S.InstructionHeading>
            종이에 적힌 목적지를
            <br />
            네모 안에 맞춰 주세요
          </S.InstructionHeading>

          <S.Viewfinder>
            <S.VideoElement ref={videoRef} playsInline muted autoPlay />
            <S.GuideFrame>
              <S.GuideFrameText>
                {cameraStatus === 'active' ? '여기에 글자를 맞춰 주세요' : '카메라 준비 중...'}
              </S.GuideFrameText>
            </S.GuideFrame>
            <S.ViewfinderCaption>글자가 잘 보이게 맞춰 주세요</S.ViewfinderCaption>
          </S.Viewfinder>

          <S.BottomActions>
            <Button
              variant="primary"
              fullWidth
              onClick={handleCaptureClick}
              disabled={cameraStatus !== 'active'}
            >
              사진 찍기
            </Button>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => fileInputRef.current?.click()}
            >
              사진 파일로 올리기
            </Button>
          </S.BottomActions>
        </>
      )}
    </S.Container>
  );
}

export default CameraPage;
