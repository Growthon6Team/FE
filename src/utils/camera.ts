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

interface VideoCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * object-fit: cover로 렌더링된 <video> 위에서 가이드 프레임(cropTarget)이
 * 실제로 비추는 원본 비디오 픽셀 좌표 영역을 계산합니다.
 */
function computeVideoCropRect(
  video: HTMLVideoElement,
  cropTarget?: HTMLElement | null,
): VideoCropRect | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;

  if (!cropTarget) {
    return { sx: 0, sy: 0, sw: vw, sh: vh };
  }

  const vRect = video.getBoundingClientRect();
  const gRect = cropTarget.getBoundingClientRect();
  if (vRect.width <= 0 || vRect.height <= 0 || gRect.width <= 0 || gRect.height <= 0) {
    return { sx: 0, sy: 0, sw: vw, sh: vh };
  }

  const scale = Math.max(vRect.width / vw, vRect.height / vh);
  const renderedW = vw * scale;
  const renderedH = vh * scale;
  const offsetX = (renderedW - vRect.width) / 2;
  const offsetY = (renderedH - vRect.height) / 2;

  const relLeft = gRect.left - vRect.left;
  const relTop = gRect.top - vRect.top;

  const sx = Math.min(vw - 1, Math.max(0, Math.round((relLeft + offsetX) / scale)));
  const sy = Math.min(vh - 1, Math.max(0, Math.round((relTop + offsetY) / scale)));
  const sw = Math.min(vw - sx, Math.max(1, Math.round(gRect.width / scale)));
  const sh = Math.min(vh - sy, Math.max(1, Math.round(gRect.height / scale)));

  return { sx, sy, sw, sh };
}

export function captureVideoFrame(
  video: HTMLVideoElement,
  quality = 0.85,
  cropTarget?: HTMLElement | null,
): string | null {
  const rect = computeVideoCropRect(video, cropTarget);
  if (!rect) return null;

  const canvas = document.createElement('canvas');
  canvas.width = rect.sw;
  canvas.height = rect.sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(video, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.sw, rect.sh);
  return canvas.toDataURL('image/jpeg', quality);
}

export function captureVideoFrameBlob(
  video: HTMLVideoElement,
  quality = 0.85,
  cropTarget?: HTMLElement | null,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const rect = computeVideoCropRect(video, cropTarget);
    if (!rect) {
      resolve(null);
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = rect.sw;
    canvas.height = rect.sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    ctx.drawImage(video, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.sw, rect.sh);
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

const OCR_COMPRESS_SKIP_BYTES = 350 * 1024;
const OCR_MAX_DIMENSION = 1600;
const OCR_JPEG_QUALITY = 0.82;

function loadImageFromFile(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file).then((bitmap) => ({
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    }));
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('이미지를 불러오지 못했어요.'));
    };
    img.src = objectUrl;
  });
}

/**
 * 고해상도 사진 파일을 OCR 인식에 충분한 해상도(최대 1600px) JPEG으로 압축합니다.
 * 이미 작은 파일이거나 압축이 실패·비효율적인 경우 원본 파일을 그대로 반환합니다.
 */
export async function compressImageFileForOcr(
  file: File,
  maxDimension = OCR_MAX_DIMENSION,
  quality = OCR_JPEG_QUALITY,
): Promise<File> {
  if (
    typeof document === 'undefined' ||
    file.size <= OCR_COMPRESS_SKIP_BYTES ||
    !/^image\/(jpeg|jpg|png)$/i.test(file.type)
  ) {
    return file;
  }

  let loaded: Awaited<ReturnType<typeof loadImageFromFile>> | null = null;
  try {
    loaded = await loadImageFromFile(file);
    const { source, width, height } = loaded;
    if (width <= 0 || height <= 0) return file;

    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/jpeg', quality),
    );
    if (!blob || blob.size === 0 || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'destination';
    return new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    loaded?.cleanup();
  }
}
