export interface Coordinates {
  lat: number;
  lng: number;
}

export interface PlaceCandidateDto {
  kakaoPlaceId: string;
  placeName: string;
  address: string;
  lat?: number;
  lng?: number;
  latitude?: number;
  longitude?: number;
}

export interface PlaceSearchResponseDto {
  candidates: PlaceCandidateDto[];
}

export interface OcrSearchResponseDto {
  rawText: string;
  candidates: PlaceCandidateDto[];
}

export interface Place {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  isCurrentLocation?: boolean;
}

export interface OcrSearchResult {
  rawText: string;
  candidates: Place[];
}

export type SearchTargetType = 'origin' | 'destination';
