export type OperatingSystem = 'iOS' | 'Android' | 'Windows' | 'macOS' | '기타 OS';

export interface AppEnv {
  apiBaseUrl: string;
  useMockApi: boolean;
  tmapAppKey: string;
}

export interface ClientEnvironment {
  os: OperatingSystem;
  browser: string;
  protocol: string;
  secureContext: boolean;
  inApp: boolean;
}

function normalizeApiBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed.endsWith('/api/v1')) return trimmed.slice(0, -7);
  if (trimmed.endsWith('/api')) return trimmed.slice(0, -4);
  return trimmed;
}

export function getAppEnv(): AppEnv {
  const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
  const apiBaseUrl = normalizeApiBaseUrl(rawBaseUrl);
  const mockFlag = (import.meta.env.VITE_USE_MOCK as string | undefined)?.trim();
  const useMockApi = mockFlag === 'false' ? false : !rawBaseUrl.trim() || mockFlag === 'true';
  const tmapAppKey = (import.meta.env.VITE_TMAP_APP_KEY as string | undefined)?.trim() ?? '';

  return {
    apiBaseUrl,
    useMockApi,
    tmapAppKey,
  };
}

export function detectClientEnvironment(): ClientEnvironment {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '';
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;

  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const os: OperatingSystem = isIOS
    ? 'iOS'
    : isAndroid
      ? 'Android'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac/i.test(ua)
          ? 'macOS'
          : '기타 OS';

  let browser = '기타 브라우저';
  if (/KAKAOTALK/i.test(ua)) browser = '카카오톡 인앱';
  else if (/NAVER\(/i.test(ua)) browser = '네이버 인앱';
  else if (/Instagram|FBAN|FBAV/i.test(ua)) browser = 'SNS 인앱';
  else if (/SamsungBrowser/i.test(ua)) browser = '삼성 인터넷';
  else if (/CriOS/i.test(ua)) browser = 'Chrome (iOS)';
  else if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/Chrome/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';

  return {
    os,
    browser,
    protocol: typeof window !== 'undefined' ? window.location.protocol : 'https:',
    secureContext: typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false,
    inApp: /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua),
  };
}
