import { apiClient, createApiError } from './client';
import { findMockPlaceCandidates, mapPlaceCandidateDto, searchPlaces } from './placeApi';
import type { OcrSearchResponseDto, OcrSearchResult } from '../types/place';
import { getAppEnv } from '../utils/env';
import { roundCoordinate } from '../utils/location';

export type OcrImageInput = File | Blob | string;

export interface RecognizeOptions {
  lat?: number;
  lng?: number;
  signal?: AbortSignal;
  mockText?: string;
  simulateFailure?: boolean;
}

interface LegacyOcrExtractResponse {
  extractedText?: string;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png']);

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

function isValidCoordinatePair(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function extensionForMime(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  return 'jpg';
}

function dataUrlToFile(dataUrl: string, filenamePrefix = 'destination'): File {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw createApiError('INVALID_IMAGE_FILE', undefined, 400);
  }

  const mimeType = match[1].toLowerCase();
  const base64Data = match[2];

  let binary: string;
  try {
    binary = atob(base64Data);
  } catch {
    throw createApiError('INVALID_IMAGE_FILE', undefined, 400);
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  const ext = extensionForMime(mimeType);
  return new File([bytes], `${filenamePrefix}.${ext}`, { type: mimeType });
}

function toUploadFile(input: OcrImageInput): File {
  if (typeof input === 'string') {
    if (!input.trim()) {
      throw createApiError('INVALID_IMAGE_FILE', undefined, 400);
    }
    return dataUrlToFile(input);
  }

  if (input instanceof File) {
    return input;
  }

  const mimeType = input.type || 'image/jpeg';
  const ext = extensionForMime(mimeType);
  return new File([input], `destination.${ext}`, { type: mimeType });
}

function validateUploadFile(file: File): void {
  if (file.size === 0) {
    throw createApiError('INVALID_IMAGE_FILE', undefined, 400);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw createApiError(
      'INVALID_IMAGE_FILE',
      '사진 용량이 너무 커요. 10MB 이하의 사진으로 다시 찍어 주세요.',
      400,
    );
  }

  const mime = file.type.toLowerCase();
  const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
  const mimeValid = mime ? ALLOWED_MIME_TYPES.has(mime) : false;
  const extValid = ext ? ALLOWED_EXTENSIONS.has(ext) : false;

  if ((mime && !mimeValid) || (!mime && ext && !extValid)) {
    throw createApiError(
      'INVALID_IMAGE_FILE',
      'JPG 또는 PNG 형식의 사진만 읽을 수 있어요.',
      400,
    );
  }
}

function mapOcrSearchResponse(dto: OcrSearchResponseDto): OcrSearchResult {
  const rawText = typeof dto?.rawText === 'string' ? dto.rawText.trim() : '';
  const candidates = Array.isArray(dto?.candidates)
    ? dto.candidates.map(mapPlaceCandidateDto)
    : [];

  return {
    rawText,
    candidates,
  };
}

export async function recognizeTextFromImage(
  imageInput: OcrImageInput,
  options: RecognizeOptions = {},
): Promise<OcrSearchResult> {
  const { lat, lng, signal, mockText, simulateFailure } = options;
  const { apiMode } = getAppEnv();
  const hasCoords = isValidCoordinatePair(lat, lng);

  if (apiMode === 'backend') {
    const uploadFile = toUploadFile(imageInput);
    validateUploadFile(uploadFile);

    const formData = new FormData();
    formData.append('image', uploadFile);

    const params: Record<string, number> = {};
    if (hasCoords) {
      params.lat = roundCoordinate(lat!);
      params.lng = roundCoordinate(lng!);
    }

    const response = await apiClient.post<OcrSearchResponseDto>('/api/v1/ocr/search', formData, {
      params,
      signal,
      timeout: 15000,
    });

    const mapped = mapOcrSearchResponse(response.data);
    if (!mapped.rawText && mapped.candidates.length === 0) {
      throw createApiError('OCR_TEXT_NOT_FOUND', undefined, 422);
    }

    return mapped;
  }

  // direct 모드: 기존 BE OCR(/api/ocr/extract)이 떠 있으면 텍스트 추출 후 TMAP POI로 후보 검색
  if (apiMode === 'direct') {
    const uploadFile = toUploadFile(imageInput);
    validateUploadFile(uploadFile);

    if (mockText?.trim()) {
      const candidates = await searchPlaces(mockText.trim(), { lat, lng, signal });
      return { rawText: mockText.trim(), candidates };
    }

    const formData = new FormData();
    formData.append('file', uploadFile);

    const response = await apiClient.post<LegacyOcrExtractResponse>('/api/ocr/extract', formData, {
      signal,
      timeout: 15000,
    });

    const extracted =
      typeof response.data?.extractedText === 'string' ? response.data.extractedText.trim() : '';
    if (!extracted) {
      throw createApiError('OCR_TEXT_NOT_FOUND', undefined, 422);
    }

    const candidates = await searchPlaces(extracted, { lat, lng, signal });
    return { rawText: extracted, candidates };
  }

  await delay(900, signal);

  if (simulateFailure || !imageInput) {
    throw createApiError('OCR_TEXT_NOT_FOUND', undefined, 422);
  }

  if (imageInput instanceof File) {
    validateUploadFile(imageInput);
  }

  const rawText = mockText?.trim() || '서울시청';
  const mockDto: OcrSearchResponseDto = {
    rawText,
    candidates: findMockPlaceCandidates(rawText, hasCoords ? { lat, lng } : undefined).slice(0, 1),
  };

  return mapOcrSearchResponse(mockDto);
}
