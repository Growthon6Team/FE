import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { recognizeTextFromImage, type OcrImageInput } from '../../api/pictureApi';
import Button from '../../components/common/Button';
import { useCamera } from '../../hooks/useCamera';
import { useRouteStore } from '../../store/useRouteStore';
import { isApiError, isCanceledError, type ApiErrorCode } from '../../types/api';
import { compressImageFileForOcr } from '../../utils/camera';
import CameraOff from './CameraOff';
import * as S from './CameraPage.styles';
import PicResult from './PicResult';

type CameraViewStage = 'capturing' | 'recognizing' | 'failed';

function resolveOcrErrorMessage(code: ApiErrorCode, fallbackMessage: string): string {
  switch (code) {
    case 'OCR_TEXT_NOT_FOUND':
      return '종이가 잘 보이게 다시 찍어 주세요';
    case 'INVALID_IMAGE_FILE':
    case 'INVALID_REQUEST':
      return fallbackMessage || 'JPG 또는 PNG(10MB 이하) 사진으로 다시 시도해 주세요.';
    case 'EXTERNAL_API_ERROR':
    case 'NETWORK_ERROR':
    case 'TIMEOUT':
    case 'INTERNAL_SERVER_ERROR':
      return fallbackMessage;
    default:
      return fallbackMessage || '종이가 잘 보이게 다시 찍어 주세요';
  }
}

function CameraPage() {
  const navigate = useNavigate();
  const origin = useRouteStore((state) => state.origin);
  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    startCamera,
    stopCamera,
    ensureVideoAttached,
    captureFrame,
    captureBlob,
  } = useCamera('environment');

  const [stage, setStage] = useState<CameraViewStage>('capturing');
  const [ocrError, setOcrError] = useState<string | undefined>(undefined);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const guideFrameRef = useRef<HTMLDivElement | null>(null);
  const ocrAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      ocrAbortRef.current?.abort();
      stopCamera();
    };
  }, [stopCamera]);

  const runOcr = useCallback(
    async (imageInput: OcrImageInput, mockText?: string) => {
      ocrAbortRef.current?.abort();
      const controller = new AbortController();
      ocrAbortRef.current = controller;

      setStage('recognizing');
      setOcrError(undefined);

      try {
        const result = await recognizeTextFromImage(imageInput, {
          lat: origin.lat,
          lng: origin.lng,
          signal: controller.signal,
          mockText,
        });
        if (controller.signal.aborted) return;

        stopCamera();
        navigate('/search/destination', {
          replace: true,
          state: {
            initialQuery: result.rawText,
            initialResults: result.candidates,
          },
        });
      } catch (err) {
        if (isCanceledError(err)) return;
        const message = isApiError(err)
          ? resolveOcrErrorMessage(err.code, err.message)
          : '종이가 잘 보이게 다시 찍어 주세요';
        setOcrError(message);
        setStage('failed');
      }
    },
    [navigate, origin.lat, origin.lng, stopCamera],
  );

  const handleCaptureClick = async () => {
    const cropTarget = guideFrameRef.current;
    const blob = await captureBlob(cropTarget);
    const fallbackFrame = blob ?? captureFrame(cropTarget);
    if (!fallbackFrame) {
      setOcrError('카메라 화면이 준비되지 않았어요. 잠시 후 다시 찍어 주세요.');
      setStage('failed');
      return;
    }
    await runOcr(fallbackFrame);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const optimizedFile = await compressImageFileForOcr(file);
    await runOcr(optimizedFile);
  };

  const handleSampleCapture = () => {
    void runOcr('data:image/png;base64,iVBORw0KGgo=', '서울시청');
  };

  const handleBackToCamera = () => {
    ocrAbortRef.current?.abort();
    setStage('capturing');
    setOcrError(undefined);
  };

  // 최초 진입 및 인식 실패·취소 후 촬영 화면 복귀 시 <video>에 카메라 스트림 연결/재시작
  useEffect(() => {
    if (stage !== 'capturing' || cameraStatus === 'error') {
      return;
    }
    const id = window.setTimeout(() => {
      void ensureVideoAttached();
    }, 0);
    return () => window.clearTimeout(id);
  }, [cameraStatus, ensureVideoAttached, stage]);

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

  const showCameraOff = stage === 'capturing' && cameraStatus === 'error';

  return (
    <S.Container>
      <S.TopBar>
        <S.BackButton type="button" onClick={handleBack}>
          이전
        </S.BackButton>
        <S.PageTitle>목적지 촬영</S.PageTitle>
      </S.TopBar>

      <S.HiddenFileInput
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png"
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
            <S.GuideFrame ref={guideFrameRef}>
              {cameraStatus !== 'active' && (
                <S.GuideFrameText>카메라 준비 중...</S.GuideFrameText>
              )}
            </S.GuideFrame>
            <S.ViewfinderCaption>
              {cameraStatus === 'active'
                ? '글자가 잘 보이게 맞춰 주세요'
                : '카메라를 준비하고 있어요'}
            </S.ViewfinderCaption>
          </S.Viewfinder>

          <S.BottomActions>
            <Button
              variant="primary"
              fullWidth
              onClick={() => void handleCaptureClick()}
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
