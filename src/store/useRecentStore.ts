import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Place } from '../types/place';

const DEFAULT_RECENT_PLACES: Place[] = [
  {
    id: 'seoul-city-hall',
    name: '서울시청',
    address: '서울 중구 세종대로 110',
    lat: 37.566535,
    lng: 126.977969,
  },
  {
    id: 'gwanak-gu-office',
    name: '관악구청',
    address: '서울 관악구 관악로 145',
    lat: 37.478154,
    lng: 126.951484,
  },
];

interface RecentState {
  recentPlaces: Place[];
  addRecentPlace: (place: Place) => void;
  removeRecentPlace: (id: string) => void;
  clearRecentPlaces: () => void;
}

export const useRecentStore = create<RecentState>()(
  persist(
    (set) => ({
      recentPlaces: DEFAULT_RECENT_PLACES,
      addRecentPlace: (place) =>
        set((state) => {
          const filtered = state.recentPlaces.filter((item) => item.id !== place.id);
          return {
            recentPlaces: [place, ...filtered].slice(0, 6),
          };
        }),
      removeRecentPlace: (id) =>
        set((state) => ({
          recentPlaces: state.recentPlaces.filter((item) => item.id !== id),
        })),
      clearRecentPlaces: () => set({ recentPlaces: [] }),
    }),
    {
      name: 'shimpyo-recent-places',
    },
  ),
);
