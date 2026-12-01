import { useCallback, useEffect, useRef, useState } from 'react';
import {
  captureVideoFrame,
  captureVideoFrameBlob,
  mapCameraError,
  openCameraStream,
  stopCameraStream,
  type CameraErrorInfo,
  type CameraFacingMode,
} from '../utils/camera';
import { logger } from '../utils/logger';

export type CameraStatus = 'idle' | 'loading' | 'active' | 'error';

export function useCamera(defaultFacingMode: CameraFacingMode = 'environment') {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<CameraErrorInfo | null>(null);

  const stopCamera = useCallback(() => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('idle');
  }, []);

  const startCamera = useCallback(
    async (facingMode: CameraFacingMode = defaultFacingMode) => {
      stopCameraStream(streamRef.current);
      streamRef.current = null;
      setStatus('loading');
      setError(null);

      try {
        const stream = await openCameraStream(facingMode);
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        setStatus('active');
        logger.ok(`카메라 실행 성공 (${facingMode})`);
        return true;
      } catch (err) {
        const mapped = mapCameraError(err);
        setError(mapped);
        setStatus('error');
        logger.error(`카메라 실행 실패: ${mapped.code}`, err);
        return false;
      }
    },
    [defaultFacingMode],
  );

  const captureFrame = useCallback((): string | null => {
    if (!videoRef.current) return null;
    return captureVideoFrame(videoRef.current);
  }, []);

  const captureBlob = useCallback(async (): Promise<Blob | null> => {
    if (!videoRef.current) return null;
    return captureVideoFrameBlob(videoRef.current);
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  return {
    videoRef,
    status,
    error,
    startCamera,
    stopCamera,
    captureFrame,
    captureBlob,
  };
}
