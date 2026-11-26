export type TransportMode = 'walk' | 'transit';

export type RoutePreferenceTag = 'no-stairs' | 'rest-spots' | 'main-road';

export interface ShelterSpot {
  id: string;
  name: string;
  distanceMeters: number;
  lat: number;
  lng: number;
}

export type NavigationStepKind =
  | 'walk'
  | 'to-stop'
  | 'boarding'
  | 'riding'
  | 'transfer'
  | 'final-walk';

export interface RouteStep {
  id: string;
  kind: NavigationStepKind;
  headline: string;
  instruction: string;
  subText: string;
  cardLabel: string;
  cardTitle: string;
  cardSubText: string;
  actionLabel?: string;
  distanceMeters?: number;
  durationMinutes?: number;
  busNumber?: string;
  stopName?: string;
  remainingStops?: number;
  shelterNearby?: ShelterSpot;
}

export interface RouteOption {
  id: string;
  mode: TransportMode;
  tag: RoutePreferenceTag;
  title: string;
  summary: string;
  description: string;
  totalMinutes: number;
  distanceMeters?: number;
  walkMinutes?: number;
  transferCount?: number;
  shelterCount: number;
  shelters: ShelterSpot[];
  steps: RouteStep[];
}
