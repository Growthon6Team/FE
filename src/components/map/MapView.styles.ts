import styled from 'styled-components';

export const MapFrame = styled.div<{ $height?: number; $minHeight: number }>`
  position: relative;
  width: 100%;
  flex: ${({ $height }) => ($height ? '0 0 auto' : '1')};
  height: ${({ $height }) => ($height ? `${$height}px` : '100%')};
  min-height: ${({ $height, $minHeight }) => ($height ? `${$height}px` : `${$minHeight}px`)};
  border: 1.5px solid var(--color-border-soft);
  border-radius: var(--radius-md);
  background-color: #f4f5f2;
  overflow: hidden;
  user-select: none;
`;

export const TmapContainer = styled.div`
  position: absolute;
  inset: 0;
  width: 100% !important;
  height: 100% !important;
`;

export const MapSvg = styled.svg`
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
`;

export const PinBadge = styled.div<{ $top: string; $left: string; $tone?: 'dark' | 'light' | 'shelter' }>`
  position: absolute;
  top: ${({ $top }) => $top};
  left: ${({ $left }) => $left};
  transform: translate(-50%, -50%);
  padding: 5px 10px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(13, 42, 82, 0.16);

  ${({ $tone = 'light' }) => {
    if ($tone === 'dark') {
      return `
        border: 1.5px solid #0d2a52;
        background-color: #194b8b;
        color: #ffffff;
      `;
    }
    if ($tone === 'shelter') {
      return `
        border: 2px solid #194b8b;
        background-color: #fccb6b;
        color: #0d2a52;
      `;
    }
    return `
      border: 1.5px solid #194b8b;
      background-color: #ffffff;
      color: #111111;
    `;
  }}
`;

export const RecenterButton = styled.button`
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 10;
  padding: 6px 12px;
  border: 1.5px solid #194b8b;
  border-radius: var(--radius-sm);
  background-color: rgba(255, 255, 255, 0.94);
  font-size: 13px;
  font-weight: 700;
  color: #194b8b;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.14);

  &:active {
    background-color: #eef4fc;
  }
`;

export const ZoomControlGroup = styled.div`
  position: absolute;
  top: 50%;
  right: 10px;
  transform: translateY(-50%);
  z-index: 12;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 26px;
  padding: 4px 0;
  border-radius: 13px;
  background-color: rgba(68, 74, 88, 0.9);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.24);
  touch-action: none;
`;

export const ZoomButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 22px;
  padding: 0;
  border: none;
  background-color: transparent;
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
  color: #ffffff;
  cursor: pointer;

  &:active {
    opacity: 0.7;
  }

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }
`;

export const ZoomTrack = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  width: 26px;
  height: 72px;
  padding: 5px 0;
  cursor: pointer;
  touch-action: none;
`;

export const ZoomDot = styled.span`
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background-color: rgba(255, 255, 255, 0.42);
  pointer-events: none;
`;

export const ZoomThumb = styled.span<{ $topPercent: number }>`
  position: absolute;
  left: 50%;
  top: ${({ $topPercent }) => `${$topPercent}%`};
  transform: translate(-50%, -50%);
  width: 11px;
  height: 11px;
  border: 2.5px solid #7f97e8;
  border-radius: 50%;
  background-color: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  pointer-events: none;
`;

export const ShelterLegendBadge = styled.div`
  position: absolute;
  left: 10px;
  bottom: 10px;
  z-index: 10;
  padding: 5px 10px;
  border: 2px solid #194b8b;
  border-radius: var(--radius-sm);
  background-color: rgba(252, 203, 107, 0.96);
  font-size: 12px;
  font-weight: 800;
  color: #0d2a52;
`;

export const MapCaption = styled.span`
  position: absolute;
  right: 8px;
  bottom: 6px;
  z-index: 10;
  padding: 2px 6px;
  border-radius: 4px;
  background-color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-muted);
`;
