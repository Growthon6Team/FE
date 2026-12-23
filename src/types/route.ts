export type TransportMode = 'walk' | 'transit';
export type ApiTransportMode = 'WALK' | 'TRANSIT';

export type RoutePreferenceTag = 'no-stairs' | 'rest-spots' | 'main-road';
export type ApiRouteCriterion = 'NO_STAIRS' | 'REST_STOP' | 'MAIN_ROAD';
export type ApiLegType = 'WALK' | 'BUS' | 'SUBWAY';

export interface RoutePathPointDto {
  lat: number;
  lng: number;
}

export interface RouteStopPointDto {
  index: number;
  id: string | null;
  name: string;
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
  routeType?: string | number | null;
  color?: string | null;
  textColor?: string | null;
  otherBusNames?: string[];
  direction: string | null;
  startStopName: string | null;
  platform: string | null;
  endStopName: string | null;
  stationCount: number | null;
  stops?: RouteStopPointDto[];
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
  legIndex?: number;
  headline: string;
  instruction: string;
  subText: string;
  cardLabel: string;
  cardTitle: string;
  cardSubText: string;
  actionLabel?: string;
  distanceMeters?: number;
  durationMinutes?: number;
  legType?: ApiLegType;
  busNumber?: string;
  lineColor?: string;
  lineTextColor?: string;
  lineTypeLabel?: string;
  otherBusNames?: string[];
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

export interface BusArrivalItemDto {
  requestedName: string;
  busNumber: string;
  found: boolean;
  intervalMinutes: number | null;
  arrivalMsg1: string | null;
  arrivalMsg2: string | null;
  lowFloor1: boolean;
  lowFloor2: boolean;
  direction: string | null;
}

export interface BusArrivalsResponseDto {
  arsId: string | null;
  stationName: string | null;
  buses: BusArrivalItemDto[];
}

export interface SubwayDirectionArrivalDto {
  subwayId: string | null;
  lineName: string | null;
  updnLine: string | null;
  direction: string | null;
  found: boolean;
  intervalMinutes: number | null;
  intervalSource: string | null;
  arrivalMsg1: string | null;
  arrivalSec1: number | null;
  currentStation1: string | null;
  trainType1: string | null;
  lastTrain1: boolean;
  arrivalMsg2: string | null;
  arrivalSec2: number | null;
}

export interface SubwayArrivalsResponseDto {
  stationName: string | null;
  lineName: string | null;
  arrivals: SubwayDirectionArrivalDto[];
}
