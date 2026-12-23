import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Place } from '../types/place';
import type { RouteOption, TransportMode } from '../types/route';

export type OriginLocationStatus = 'idle' | 'locating' | 'resolved' | 'unavailable';

export const DEFAULT_CURRENT_ORIGIN: Place = {
  id: 'current-location',
  name: '현재 위치',
  address: '현재 내 위치 기준',
  lat: 37.565715,
  lng: 126.977088,
  isCurrentLocation: true,
};

interface RouteState {
  origin: Place;
  locationStatus: OriginLocationStatus;
  locationError: string | null;
  destination: Place | null;
  transportMode: TransportMode;
  routes: RouteOption[];
  selectedRouteId: string | null;
  setOrigin: (origin: Place) => void;
  resetOriginToCurrent: (coords?: { lat: number; lng: number; address?: string }) => void;
  setLocationStatus: (status: OriginLocationStatus, error?: string | null) => void;
  setDestination: (destination: Place | null) => void;
  setTransportMode: (mode: TransportMode) => void;
  setRoutes: (routes: RouteOption[]) => void;
  replaceRoutes: (routes: RouteOption[], preferredRouteId?: string | null) => void;
  selectRoute: (routeId: string | null) => void;
  getSelectedRoute: () => RouteOption | null;
  resetRouteSession: () => void;
}

export const useRouteStore = create<RouteState>()(
  persist(
    (set, get) => ({
      origin: DEFAULT_CURRENT_ORIGIN,
      locationStatus: 'idle',
      locationError: null,
      destination: null,
      transportMode: 'walk',
      routes: [],
      selectedRouteId: null,
      setOrigin: (origin) =>
        set({
          origin,
          locationStatus: origin.isCurrentLocation ? 'resolved' : 'idle',
          locationError: null,
        }),
      resetOriginToCurrent: (coords) =>
        set({
          origin: {
            ...DEFAULT_CURRENT_ORIGIN,
            address: coords?.address ?? DEFAULT_CURRENT_ORIGIN.address,
            lat: coords?.lat ?? DEFAULT_CURRENT_ORIGIN.lat,
            lng: coords?.lng ?? DEFAULT_CURRENT_ORIGIN.lng,
          },
          locationStatus: coords ? 'resolved' : 'idle',
          locationError: null,
        }),
      setLocationStatus: (locationStatus, locationError = null) =>
        set({ locationStatus, locationError }),
      setDestination: (destination) => set({ destination }),
      setTransportMode: (transportMode) => set({ transportMode }),
      setRoutes: (routes) =>
        set({
          routes,
          selectedRouteId: routes[0]?.id ?? null,
        }),
      replaceRoutes: (routes, preferredRouteId) =>
        set({
          routes,
          selectedRouteId:
            (preferredRouteId && routes.some((r) => r.id === preferredRouteId)
              ? preferredRouteId
              : routes[0]?.id) ?? null,
        }),
      selectRoute: (selectedRouteId) => set({ selectedRouteId }),
      getSelectedRoute: () => {
        const { routes, selectedRouteId } = get();
        return routes.find((route) => route.id === selectedRouteId) ?? routes[0] ?? null;
      },
      resetRouteSession: () =>
        set({
          routes: [],
          selectedRouteId: null,
        }),
    }),
    {
      name: 'shimpyo-route-session',
      partialize: (state) => {
        const selected =
          state.routes.find((route) => route.id === state.selectedRouteId) ??
          state.routes[0] ??
          null;
        return {
          origin: state.origin,
          destination: state.destination,
          transportMode: state.transportMode,
          routes: selected ? [selected] : [],
          selectedRouteId: selected?.id ?? null,
        };
      },
    },
  ),
);
