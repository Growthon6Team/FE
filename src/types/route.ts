export type TransportMode = 'walk' | 'transit';
export type ApiTransportMode = 'WALK' | 'TRANSIT';

export type RoutePreferenceTag = 'no-stairs' | 'rest-spots' | 'main-road';
export type ApiRouteCriterion = 'NO_STAIRS' | 'REST_STOP' | 'MAIN_ROAD';
export type ApiLegType = 'WALK' | 'BUS' | 'SUBWAY';

export interface RoutePathPointDto {
  lat: number;
  lng: number;
}

export interface RouteGuideDto {
  turnType: number;
  distance: number;
  description: string;
  lat?: number;
  lng?: number;
}

export type ShelterType = 'BENCH' | 'CLIMATE_SHELTER' | 'COOLING_CENTER' | 'SHADE' | (string & {});

export interface RouteShelterDto {
  id: number;
  shelterType: ShelterType;
  name: string;
  district?: string | null;
  address?: string | null;
  lat?: number;
  lng?: number;
  latitude?: number;
  longitude?: number;
  openHours?: string | null;
  operatingHours?: string | null;
}

export interface RouteLegDto {
  legType: ApiLegType;
  distance: number;
  time: number;
  routeName: string | null;
  direction: string | null;
  startStopName: string | null;
  platform: string | null;
  endStopName: string | null;
  stationCount: number | null;
  path: RoutePathPointDto[];
  guides: RouteGuideDto[];
  shelters: RouteShelterDto[];
}

export interface RouteItemDto {
  criterion: ApiRouteCriterion;
  title: string;
  summaryText: string;
  totalTime: number;
  totalDistance: number;
  walkTime: number;
  transferCount: number;
  shelterCount: number;
  legs: RouteLegDto[];
}

export interface RouteSearchRequestDto {
  mode: ApiTransportMode;
  startLat: number;
  startLng: number;
  destLat: number;
  destLng: number;
}

export interface RouteSearchResponseDto {
  mode: ApiTransportMode;
  routes: RouteItemDto[];
}

export interface ShelterSpot {
  id: string;
  shelterType?: ShelterType;
  name: string;
  district?: string;
  address?: string;
  operatingHours?: string;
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
  targetCoords?: RoutePathPointDto;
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
  legs?: RouteLegDto[];
}
