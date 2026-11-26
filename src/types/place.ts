export interface Coordinates {
  lat: number;
  lng: number;
}

export interface Place {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  isCurrentLocation?: boolean;
}

export type SearchTargetType = 'origin' | 'destination';
