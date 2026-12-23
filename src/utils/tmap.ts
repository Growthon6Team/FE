export interface TmapLatLngInstance {
  lat(): number;
  lng(): number;
}

export interface TmapLatLngBoundsInstance {
  extend(latLng: TmapLatLngInstance): void;
  getSouthWest?(): TmapLatLngInstance;
  getNorthEast?(): TmapLatLngInstance;
}

export interface TmapMapInstance {
  setCenter(latLng: TmapLatLngInstance): void;
  getCenter?(): TmapLatLngInstance;
  getBounds?(): TmapLatLngBoundsInstance | null;
  getZoom?(): number;
  setZoom(zoom: number): void;
  zoomIn?(): void;
  zoomOut?(): void;
  addListener?(eventName: string, callback: () => void): void;
  fitBounds(
    bounds: TmapLatLngBoundsInstance,
    margin?: number | { left: number; top: number; right: number; bottom: number },
  ): void;
  resize?(width?: number | string, height?: number | string): void;
  destroy(): void;
}

export interface TmapMarkerInstance {
  setMap(map: TmapMapInstance | null): void;
  setPosition(latLng: TmapLatLngInstance): void;
}

export interface TmapPolylineInstance {
  setMap(map: TmapMapInstance | null): void;
  setVisible?(visible: boolean): void;
}

export interface TmapSizeInstance {
  width: number;
  height: number;
}

export interface TmapPointInstance {
  x: number;
  y: number;
}

export interface TmapV2Namespace {
  LatLng: new (lat: number, lng: number) => TmapLatLngInstance;
  LatLngBounds: new (sw?: TmapLatLngInstance, ne?: TmapLatLngInstance) => TmapLatLngBoundsInstance;
  Size: new (width: number, height: number) => TmapSizeInstance;
  Point?: new (x: number, y: number) => TmapPointInstance;
  Map: new (
    container: HTMLElement | string,
    options: {
      center: TmapLatLngInstance;
      width?: string;
      height?: string;
      zoom?: number;
      zoomControl?: boolean;
      scrollwheel?: boolean;
    },
  ) => TmapMapInstance;
  Marker: new (options: {
    position: TmapLatLngInstance;
    map: TmapMapInstance;
    icon?: string;
    iconSize?: TmapSizeInstance;
    offset?: TmapPointInstance;
    zIndex?: number;
    title?: string;
    label?: string;
  }) => TmapMarkerInstance;
  Polyline: new (options: {
    path: TmapLatLngInstance[];
    strokeColor?: string;
    strokeWeight?: number;
    strokeOpacity?: number;
    strokeStyle?: 'solid' | 'dash' | 'dot' | 'dashdot';
    outline?: boolean;
    outlineColor?: string;
    outlineOpacity?: number;
    zIndex?: number;
    map: TmapMapInstance;
  }) => TmapPolylineInstance;
}

declare global {
  interface Window {
    Tmapv2?: TmapV2Namespace;
  }
}

export function getTmapV2(): TmapV2Namespace | null {
  if (typeof window === 'undefined') return null;
  return window.Tmapv2 && typeof window.Tmapv2.Map === 'function' ? window.Tmapv2 : null;
}

export function waitForTmapV2(timeoutMs = 3500): Promise<TmapV2Namespace | null> {
  const existing = getTmapV2();
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      const sdk = getTmapV2();
      if (sdk) {
        window.clearInterval(timer);
        resolve(sdk);
        return;
      }
      if (Date.now() - start >= timeoutMs) {
        window.clearInterval(timer);
        resolve(null);
      }
    }, 120);
  });
}

function toSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const TMAP_MARKER_ICONS = {
  current: toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="12" fill="rgba(31,95,168,0.22)"/>
      <circle cx="14" cy="14" r="7" fill="#1f5fa8" stroke="#ffffff" stroke-width="3"/>
    </svg>`,
  ),
  destination: toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="36" viewBox="0 0 30 36">
      <path d="M15 1C7.8 1 2 6.8 2 14c0 9.6 13 21 13 21s13-11.4 13-21C28 6.8 22.2 1 15 1z" fill="#111111" stroke="#ffffff" stroke-width="2"/>
      <circle cx="15" cy="14" r="5" fill="#ffffff"/>
    </svg>`,
  ),
  shelter: toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="3" fill="#4d8b31" stroke="#ffffff" stroke-width="2.5"/>
      <path d="M7 13h10M8.5 13v3M15.5 13v3M8 10h8" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`,
  ),
  stop: toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">
      <circle cx="11" cy="11" r="8" fill="#ffffff" stroke="#1f5fa8" stroke-width="3.5"/>
    </svg>`,
  ),
};

const checkpointIconCache = new Map<string, string>();

function sanitizeHex(color: string | null | undefined, fallback = '#808080'): string {
  if (!color) return fallback;
  return /^#[0-9a-f]{3,6}$/i.test(color.trim()) ? color.trim().toUpperCase() : fallback;
}

/**
 * 버스 정류장 체크포인트 아이콘 (서버 color 배경 + textColor 전경 실루엣)
 */
export function createBusStopMarkerIcon(
  fillColor: string,
  textColor = '#FFFFFF',
  dimmed = false,
): string {
  const safeColor = sanitizeHex(fillColor, '#808080');
  const safeText = sanitizeHex(textColor, '#FFFFFF');
  const key = `bus:${safeColor}:${safeText}:${dimmed ? 'dim' : 'active'}`;
  const cached = checkpointIconCache.get(key);
  if (cached) return cached;

  const opacity = dimmed ? '0.38' : '1';
  const ringColor = dimmed ? '#d1d5db' : '#ffffff';
  const iconUrl = toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <g opacity="${opacity}">
        <circle cx="16" cy="16" r="14.2" fill="${safeColor}" stroke="rgba(17,17,17,0.22)" stroke-width="1"/>
        <circle cx="16" cy="16" r="13.2" fill="${safeColor}" stroke="${ringColor}" stroke-width="2.2"/>
        <!-- 측면 버스 차체 -->
        <path d="M8.2 11.4h14.1c1.1 0 2 .7 2.3 1.8l.9 3.3c.1.4.2.9.2 1.4v1.1c0 .8-.6 1.4-1.4 1.4h-1.2a2.5 2.5 0 0 0-4.8 0h-4.6a2.5 2.5 0 0 0-4.8 0H8.2c-.8 0-1.4-.6-1.4-1.4v-6.2c0-.8.6-1.4 1.4-1.4z" fill="${safeText}"/>
        <!-- 창문 4칸 -->
        <rect x="8.1" y="12.8" width="3.2" height="2.8" rx="0.5" fill="${safeColor}"/>
        <rect x="12" y="12.8" width="3.2" height="2.8" rx="0.5" fill="${safeColor}"/>
        <rect x="15.9" y="12.8" width="3.2" height="2.8" rx="0.5" fill="${safeColor}"/>
        <path d="M19.8 12.8h2.2c.5 0 .9.3 1.1.8l.5 2h-3.8v-2.8z" fill="${safeColor}"/>
        <!-- 바퀴 2개 -->
        <circle cx="11.3" cy="20.6" r="2" fill="${safeText}" stroke="${safeColor}" stroke-width="0.9"/>
        <circle cx="11.3" cy="20.6" r="0.85" fill="${safeColor}"/>
        <circle cx="20.7" cy="20.6" r="2" fill="${safeText}" stroke="${safeColor}" stroke-width="0.9"/>
        <circle cx="20.7" cy="20.6" r="0.85" fill="${safeColor}"/>
      </g>
    </svg>`,
  );
  checkpointIconCache.set(key, iconUrl);
  return iconUrl;
}

/**
 * 전철/지하철역 체크포인트 아이콘 (서버 color 배경 + textColor 전경 실루엣)
 */
export function createSubwayMarkerIcon(
  fillColor: string,
  textColor = '#FFFFFF',
  dimmed = false,
): string {
  const safeColor = sanitizeHex(fillColor, '#808080');
  const safeText = sanitizeHex(textColor, '#FFFFFF');
  const key = `subway:${safeColor}:${safeText}:${dimmed ? 'dim' : 'active'}`;
  const cached = checkpointIconCache.get(key);
  if (cached) return cached;

  const opacity = dimmed ? '0.38' : '1';
  const ringColor = dimmed ? '#d1d5db' : '#ffffff';
  const iconUrl = toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
      <g opacity="${opacity}">
        <circle cx="16" cy="16" r="14.2" fill="${safeColor}" stroke="rgba(17,17,17,0.22)" stroke-width="1"/>
        <circle cx="16" cy="16" r="13.2" fill="${safeColor}" stroke="${ringColor}" stroke-width="2.2"/>
        <!-- 정면 전철 차체 -->
        <rect x="9.6" y="7.8" width="12.8" height="13.6" rx="3.5" fill="${safeText}"/>
        <!-- 전면 유리창 2칸 -->
        <path d="M11.3 11.3c0-1 .8-1.8 1.8-1.8h2.2v5.1h-4v-3.3z" fill="${safeColor}"/>
        <path d="M16.7 9.5h2.2c1 0 1.8.8 1.8 1.8v3.3h-4V9.5z" fill="${safeColor}"/>
        <!-- 전조등 2개 -->
        <circle cx="12.6" cy="18.1" r="1.35" fill="${safeColor}"/>
        <circle cx="19.4" cy="18.1" r="1.35" fill="${safeColor}"/>
        <!-- 하단 선로 받침 -->
        <path d="M12.5 21.7h7l1.7 2.2H10.8l1.7-2.2z" fill="${safeText}"/>
      </g>
    </svg>`,
  );
  checkpointIconCache.set(key, iconUrl);
  return iconUrl;
}

/**
 * 전철 경로선 위에 표시할 진행 방향 화살표(>) 아이콘
 */
export function createSubwayChevronIcon(angleDeg: number, strokeColor = '#FFFFFF'): string {
  const quantized = ((Math.round(angleDeg / 5) * 5) % 360 + 360) % 360;
  const safeStroke = sanitizeHex(strokeColor, '#FFFFFF');
  const key = `chevron:${quantized}:${safeStroke}`;
  const cached = checkpointIconCache.get(key);
  if (cached) return cached;

  const iconUrl = toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12">
      <g transform="rotate(${quantized} 6 6)">
        <path d="M4.1 2.2 L8.3 6 L4.1 9.8" fill="none" stroke="${safeStroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>`,
  );
  checkpointIconCache.set(key, iconUrl);
  return iconUrl;
}

export function createTransitCheckpointIcon(
  legType: 'BUS' | 'SUBWAY',
  fillColor: string,
  textColor = '#FFFFFF',
  dimmed = false,
): string {
  return legType === 'SUBWAY'
    ? createSubwayMarkerIcon(fillColor, textColor, dimmed)
    : createBusStopMarkerIcon(fillColor, textColor, dimmed);
}

/**
 * 가는 길 중간 경유 역·버스 정류장용 절반 크기(16x16) 체크포인트 아이콘
 */
export function createIntermediateStopIcon(
  fillColor: string,
  textColor = '#FFFFFF',
  dimmed = false,
): string {
  const safeColor = sanitizeHex(fillColor, '#808080');
  const safeText = sanitizeHex(textColor, '#FFFFFF');
  const key = `intermediate:${safeColor}:${safeText}:${dimmed ? 'dim' : 'active'}`;
  const cached = checkpointIconCache.get(key);
  if (cached) return cached;

  const opacity = dimmed ? '0.32' : '1';
  const ringColor = dimmed ? '#d1d5db' : '#ffffff';
  const iconUrl = toSvgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
      <g opacity="${opacity}">
        <circle cx="8" cy="8" r="6.8" fill="${safeColor}" stroke="rgba(17,17,17,0.25)" stroke-width="0.8"/>
        <circle cx="8" cy="8" r="6" fill="${safeColor}" stroke="${ringColor}" stroke-width="1.8"/>
        <circle cx="8" cy="8" r="2.2" fill="${safeText}"/>
      </g>
    </svg>`,
  );
  checkpointIconCache.set(key, iconUrl);
  return iconUrl;
}
