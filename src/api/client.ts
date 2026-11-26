import axios, { AxiosError } from 'axios';
import type { ApiError } from '../types/api';
import { getAppEnv } from '../utils/env';
import { logger } from '../utils/logger';

const { apiBaseUrl } = getAppEnv();

export const apiClient = axios.create({
  baseURL: apiBaseUrl || '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  logger.info(`API 요청: ${config.method?.toUpperCase()} ${config.url}`);
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const normalized: ApiError = normalizeAxiosError(error);
    logger.error(`API 오류: ${normalized.code} - ${normalized.message}`);
    return Promise.reject(normalized);
  },
);

export function normalizeAxiosError(error: unknown): ApiError {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    if (error.code === 'ECONNABORTED') {
      return {
        code: 'TIMEOUT',
        message: '응답 시간이 초과되었어요. 다시 시도해 주세요.',
      };
    }
    if (!error.response) {
      return {
        code: 'NETWORK_ERROR',
        message: '인터넷 연결을 확인해 주세요.',
      };
    }
    const status = error.response.status;
    return {
      code: status === 404 ? 'NOT_FOUND' : 'SERVER_ERROR',
      status,
      message: error.response.data?.message ?? '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.',
    };
  }

  return {
    code: 'UNKNOWN',
    message: '알 수 없는 오류가 발생했어요.',
  };
}
