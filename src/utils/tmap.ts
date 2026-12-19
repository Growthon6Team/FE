export interface TmapLatLngInstance {
  lat(): number;
  lng(): number;
}

export interface TmapLatLngBoundsInstance {
  extend(latLng: TmapLatLngInstance): void;
}

export interface TmapMapInstance {
  setCenter(latLng: TmapLatLngInstance): void;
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
}

export interface TmapSizeInstance {
  width: number;
  height: number;
}

export interface TmapV2Namespace {
  LatLng: new (lat: number, lng: number) => TmapLatLngInstance;
  LatLngBounds: new (sw?: TmapLatLngInstance, ne?: TmapLatLngInstance) => TmapLatLngBoundsInstance;
  Size: new (width: number, height: number) => TmapSizeInstance;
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
    title?: string;
    label?: string;
  }) => TmapMarkerInstance;
  Polyline: new (options: {
    path: TmapLatLngInstance[];
    strokeColor?: string;
    strokeWeight?: number;
    strokeOpacity?: number;
    strokeStyle?: 'solid' | 'dash' | 'dot' | 'dashdot';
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
