import type { OperatingSystem } from './env';

export type CameraFacingMode = 'environment' | 'user';

export interface CameraErrorInfo {
  code: 'DENIED' | 'NOT_FOUND' | 'IN_USE' | 'UNSUPPORTED' | 'UNKNOWN';
  message: string;
}

export function isCameraSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

export function mapCameraError(err: unknown): CameraErrorInfo {
  const name = err instanceof DOMException || err instanceof Error ? err.name : 'Error';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      code: 'DENIED',
      message: '카메라 사용을 허용한 뒤 다시 시도해 주세요.',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      code: 'NOT_FOUND',
      message: '사용할 수 있는 카메라를 찾지 못했어요.',
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      code: 'IN_USE',
      message: '다른 앱에서 카메라를 사용 중이에요. 닫고 다시 시도해 주세요.',
    };
  }
  if (name === 'UnsupportedError') {
    return {
      code: 'UNSUPPORTED',
      message: '이 브라우저에서는 카메라를 열 수 없어요.',
    };
  }
  return {
    code: 'UNKNOWN',
    message: '카메라를 열지 못했어요. 다시 시도하거나 직접 입력해 주세요.',
  };
}

export function getCameraPermissionGuide(os: OperatingSystem): string[] {
  if (os === 'Android') {
    return [
      '주소창 왼쪽 설정 아이콘 → 권한 → 카메라 허용',
      '휴대폰 설정 → 애플리케이션 → 브라우저 → 권한 → 카메라 허용',
    ];
  }
  if (os === 'iOS') {
    return [
      '주소창 왼쪽 가/AA → 웹 사이트 설정 → 카메라 허용',
      '아이폰 설정 → Safari → 카메라 → 허용',
    ];
  }
  return [
    '브라우저 주소창 왼쪽 아이콘에서 카메라 권한을 허용해 주세요.',
    '권한을 바꾼 뒤 다시 시도 버튼을 눌러 주세요.',
  ];
}

export async function openCameraStream(
  facingMode: CameraFacingMode = 'environment',
): Promise<MediaStream> {
  if (!isCameraSupported()) {
    const err = new Error('getUserMedia not supported');
    err.name = 'UnsupportedError';
    throw err;
  }

  const constraints: MediaStreamConstraints = {
    audio: false,
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  };

  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      throw err;
    }
    return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
  }
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}

export function captureVideoFrame(video: HTMLVideoElement, quality = 0.85): string | null {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

export function captureVideoFrameBlob(
  video: HTMLVideoElement,
  quality = 0.85,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      resolve(null);
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('이미지 파일을 읽지 못했어요.'));
      }
    };
    reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했어요.'));
    reader.readAsDataURL(file);
  });
}
