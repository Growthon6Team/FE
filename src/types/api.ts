export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'NOT_FOUND'
  | 'OCR_FAILED'
  | 'SERVER_ERROR'
  | 'UNKNOWN';

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  status?: number;
}
