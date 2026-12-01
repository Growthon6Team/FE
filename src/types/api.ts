export type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'INVALID_IMAGE_FILE'
  | 'ROUTE_NOT_FOUND'
  | 'OCR_TEXT_NOT_FOUND'
  | 'EXTERNAL_API_ERROR'
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'INTERNAL_SERVER_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNKNOWN';

export interface ApiErrorResponse {
  code?: string;
  message?: string;
}

export interface ApiError {
  code: ApiErrorCode;
  message: string;
  status?: number;
  rawCode?: string;
}

export function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string' &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string'
  );
}

export function isCanceledError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { name?: unknown; code?: unknown };
    return candidate.name === 'CanceledError' || candidate.code === 'ERR_CANCELED';
  }
  return false;
}
