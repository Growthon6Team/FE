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

function hasLiveVideoTrack(stream: MediaStream | null): boolean {
  if (!stream) return false;
  return stream.getVideoTracks().some((track) => track.readyState === 'live');
}

export function useCamera(defaultFacingMode: CameraFacingMode = 'environment') {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startingRef = useRef(false);

  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<CameraErrorInfo | null>(null);

  const stopCamera = useCallback(() => {
    startingRef.current = false;
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('idle');
  }, []);

  const startCamera = useCallback(
    async (facingMode: CameraFacingMode = defaultFacingMode) => {
      if (startingRef.current) return false;
      startingRef.current = true;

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
      } finally {
        startingRef.current = false;
      }
    },
    [defaultFacingMode],
  );

  // <video> 요소가 언마운트 후 다시 마운트될 때 기존 라이브 스트림을 재연결하거나 재시작
  const ensureVideoAttached = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    if (hasLiveVideoTrack(streamRef.current)) {
      if (video.srcObject !== streamRef.current) {
        video.srcObject = streamRef.current;
      }
      await video.play().catch(() => {});
      setStatus('active');
      return;
    }

    await startCamera(defaultFacingMode);
  }, [defaultFacingMode, startCamera]);

  const captureFrame = useCallback((cropTarget?: HTMLElement | null): string | null => {
    if (!videoRef.current) return null;
    return captureVideoFrame(videoRef.current, 0.85, cropTarget);
  }, []);

  const captureBlob = useCallback(
    async (cropTarget?: HTMLElement | null): Promise<Blob | null> => {
      if (!videoRef.current) return null;
      return captureVideoFrameBlob(videoRef.current, 0.85, cropTarget);
    },
    [],
  );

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
    ensureVideoAttached,
    captureFrame,
    captureBlob,
  };
}
