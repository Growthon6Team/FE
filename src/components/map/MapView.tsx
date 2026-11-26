import type { ShelterSpot, TransportMode } from '../../types/route';
import * as S from './MapView.styles';

interface MapViewProps {
  mode?: TransportMode;
  destinationName?: string;
  originLabel?: string;
  shelter?: ShelterSpot | null;
  busStopLabel?: string;
  arrived?: boolean;
  height?: number;
}

function MapView({
  mode = 'walk',
  destinationName = '목적지',
  originLabel = '현재 위치',
  shelter,
  busStopLabel,
  arrived = false,
  height = 240,
}: MapViewProps) {
  const routeColor = mode === 'transit' ? '#1f5fa8' : '#222222';

  return (
    <S.MapFrame $height={height} aria-label={`${destinationName} 경로 지도`}>
      <S.MapSvg viewBox="0 0 360 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {/* Background blocks */}
        <rect x="0" y="0" width="360" height="240" fill="#f3f4f0" />
        <rect x="16" y="16" width="84" height="58" fill="#e8eae4" rx="2" />
        <rect x="122" y="14" width="112" height="60" fill="#e5ebd9" rx="2" />
        <rect x="256" y="16" width="88" height="68" fill="#e8eae4" rx="2" />
        <rect x="16" y="96" width="90" height="70" fill="#e8eae4" rx="2" />
        <rect x="126" y="96" width="106" height="64" fill="#eceee9" rx="2" />
        <rect x="256" y="102" width="88" height="58" fill="#e5ebd9" rx="2" />
        <rect x="20" y="182" width="116" height="44" fill="#e8eae4" rx="2" />
        <rect x="158" y="180" width="184" height="46" fill="#e8eae4" rx="2" />

        {/* Roads */}
        <line x1="0" y1="84" x2="360" y2="84" stroke="#ffffff" strokeWidth="14" />
        <line x1="0" y1="172" x2="360" y2="172" stroke="#ffffff" strokeWidth="12" />
        <line x1="112" y1="0" x2="112" y2="240" stroke="#ffffff" strokeWidth="12" />
        <line x1="244" y1="0" x2="244" y2="240" stroke="#ffffff" strokeWidth="14" />

        {/* Subtle road centerlines */}
        <line x1="0" y1="84" x2="360" y2="84" stroke="#d9ddd3" strokeWidth="1" strokeDasharray="6 6" />
        <line x1="244" y1="0" x2="244" y2="240" stroke="#d9ddd3" strokeWidth="1" strokeDasharray="6 6" />

        {/* Route path */}
        {!arrived && (
          <>
            <polyline
              points="262,190 244,172 244,84 156,84 156,64"
              fill="none"
              stroke="#ffffff"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="262,190 244,172 244,84 156,84 156,64"
              fill="none"
              stroke={routeColor}
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={mode === 'transit' ? '10 6' : undefined}
            />
            {/* Current position dot */}
            <circle cx="262" cy="190" r="9" fill="rgba(34, 34, 34, 0.16)" />
            <circle cx="262" cy="190" r="5" fill="#222222" stroke="#ffffff" strokeWidth="2" />
          </>
        )}

        {/* Destination dot */}
        <circle
          cx={arrived ? '180' : '156'}
          cy={arrived ? '118' : '64'}
          r="10"
          fill="rgba(34, 34, 34, 0.16)"
        />
        <circle
          cx={arrived ? '180' : '156'}
          cy={arrived ? '118' : '64'}
          r="6"
          fill="#111111"
          stroke="#ffffff"
          strokeWidth="2"
        />

        {/* Shelter square marker */}
        {shelter && !arrived && (
          <rect
            x="92"
            y="148"
            width="14"
            height="14"
            fill="#4d8b31"
            stroke="#ffffff"
            strokeWidth="2"
          />
        )}
      </S.MapSvg>

      <S.PinBadge
        $top={arrived ? '39%' : '18%'}
        $left={arrived ? '50%' : '44%'}
        $tone="dark"
      >
        {arrived ? destinationName : `목적지 · ${destinationName}`}
      </S.PinBadge>

      {!arrived && busStopLabel && (
        <S.PinBadge $top="42%" $left="70%" $tone="light">
          {busStopLabel}
        </S.PinBadge>
      )}

      {!arrived && shelter && (
        <S.PinBadge $top="68%" $left="28%" $tone="shelter">
          쉼터 {shelter.distanceMeters}m
        </S.PinBadge>
      )}

      {!arrived && (
        <S.PinBadge $top="82%" $left="74%" $tone="light">
          {originLabel}
        </S.PinBadge>
      )}

      <S.MapCaption>지도 미리보기 (TMAP 연동 예정)</S.MapCaption>
    </S.MapFrame>
  );
}

export default MapView;
