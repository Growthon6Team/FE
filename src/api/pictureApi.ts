import { apiClient } from './client';
import type { ApiResponse } from '../types/api';
import { getAppEnv } from '../utils/env';

export interface OcrResult {
  recognizedText: string;
  confidence: number;
}

interface RecognizeOptions {
  signal?: AbortSignal;
  mockText?: string;
  simulateFailure?: boolean;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });
}

export async function recognizeTextFromImage(
  imageDataUrl: string,
  options: RecognizeOptions = {},
): Promise<OcrResult> {
  const { signal, mockText, simulateFailure } = options;
  const { useMockApi } = getAppEnv();

  if (!useMockApi) {
    const response = await apiClient.post<ApiResponse<OcrResult>>(
      '/ocr/place',
      { image: imageDataUrl },
      { signal },
    );
    return response.data.data;
  }

  await delay(900, signal);

  if (simulateFailure || !imageDataUrl) {
    throw {
      code: 'OCR_FAILED',
      message: '글자를 읽지 못했어요. 종이가 잘 보이게 다시 찍어 주세요.',
    };
  }

  return {
    recognizedText: mockText?.trim() || '서울시청',
    confidence: 0.96,
  };
}
