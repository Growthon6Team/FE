import axios, { AxiosError, AxiosHeaders } from 'axios';
import type { ApiError, ApiErrorCode, ApiErrorResponse } from '../types/api';
import { getAppEnv } from '../utils/env';
import { logger } from '../utils/logger';

const KNOWN_ERROR_CODES = new Set<ApiErrorCode>([
  'INVALID_REQUEST',
  'INVALID_IMAGE_FILE',
  'ROUTE_NOT_FOUND',
  'OCR_TEXT_NOT_FOUND',
  'EXTERNAL_API_ERROR',
  'BAD_REQUEST',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'INTERNAL_SERVER_ERROR',
  'NETWORK_ERROR',
  'TIMEOUT',
  'UNKNOWN',
]);

const DEFAULT_ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  INVALID_REQUEST: '입력한 내용을 다시 확인해 주세요.',
  INVALID_IMAGE_FILE: '사진 파일이 올바르지 않아요. JPG 또는 PNG(10MB 이하) 사진으로 다시 찍어 주세요.',
  ROUTE_NOT_FOUND: '경로를 찾지 못했어요. 목적지를 바꿔서 다시 검색해 주세요.',
  OCR_TEXT_NOT_FOUND: '글자를 읽지 못했어요. 종이가 잘 보이게 다시 찍어 주세요.',
  EXTERNAL_API_ERROR: '외부 안내 서버 연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.',
  BAD_REQUEST: '입력한 내용을 다시 확인해 주세요.',
  UNAUTHENTICATED: '인증이 필요한 요청이에요.',
  FORBIDDEN: '이 기능에 접근할 수 없어요.',
  NOT_FOUND: '요청한 정보를 찾지 못했어요.',
  RATE_LIMITED: '요청이 잠시 몰렸어요. 잠시 후 다시 시도해 주세요.',
  INTERNAL_SERVER_ERROR: '서버에 일시적인 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
  NETWORK_ERROR: '인터넷 연결을 확인해 주세요.',
  TIMEOUT: '응답 시간이 초과되었어요. 다시 시도해 주세요.',
  UNKNOWN: '알 수 없는 오류가 발생했어요. 다시 시도해 주세요.',
};

export function getDefaultErrorMessage(code: ApiErrorCode): string {
  return DEFAULT_ERROR_MESSAGES[code] ?? DEFAULT_ERROR_MESSAGES.UNKNOWN;
}

export function createApiError(
  code: ApiErrorCode,
  message?: string,
  status?: number,
  rawCode?: string,
): ApiError {
  return {
    code,
    message: message?.trim() || getDefaultErrorMessage(code),
    status,
    rawCode,
  };
}

function isKnownErrorCode(value: string): value is ApiErrorCode {
  return KNOWN_ERROR_CODES.has(value as ApiErrorCode);
}

function mapStatusToErrorCode(status: number): ApiErrorCode {
  if (status === 400) return 'INVALID_REQUEST';
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 413 || status === 415) return 'INVALID_IMAGE_FILE';
  if (status === 422) return 'OCR_TEXT_NOT_FOUND';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 502 || status === 503 || status === 504) return 'EXTERNAL_API_ERROR';
  if (status >= 500) return 'INTERNAL_SERVER_ERROR';
  return 'UNKNOWN';
}

const { apiBaseUrl } = getAppEnv();

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 10000,
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const headers = AxiosHeaders.from(config.headers);
  if (config.data instanceof FormData) {
    headers.delete('Content-Type');
  } else if (config.data !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  config.headers = headers;

  logger.info(`API 요청: ${config.method?.toUpperCase()} ${config.url}`);
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }

    const normalized: ApiError = normalizeAxiosError(error);
    logger.error(
      `API 오류: [${normalized.status ?? 'CLIENT'}] ${normalized.code} - ${normalized.message}`,
    );
    return Promise.reject(normalized);
  },
);

export function normalizeAxiosError(error: unknown): ApiError {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return createApiError('TIMEOUT');
    }

    if (!error.response) {
      return createApiError('NETWORK_ERROR');
    }

    const { status, data } = error.response;
    const rawCode = typeof data?.code === 'string' ? data.code.trim() : undefined;
    const code: ApiErrorCode =
      rawCode && isKnownErrorCode(rawCode) ? rawCode : mapStatusToErrorCode(status);

    const serverMessage = typeof data?.message === 'string' ? data.message.trim() : undefined;
    return createApiError(code, serverMessage, status, rawCode);
  }

  return createApiError('UNKNOWN');
}
