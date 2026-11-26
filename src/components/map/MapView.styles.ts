import styled from 'styled-components';

export const MapFrame = styled.div<{ $height: number }>`
  position: relative;
  width: 100%;
  height: ${({ $height }) => `${$height}px`};
  border: 1px solid var(--color-border);
  background-color: #f4f5f2;
  overflow: hidden;
  user-select: none;
`;

export const MapSvg = styled.svg`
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
  font-size: 13px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.14);

  ${({ $tone = 'light' }) => {
    if ($tone === 'dark') {
      return `
        border: 1px solid #111111;
        background-color: #222222;
        color: #ffffff;
      `;
    }
    if ($tone === 'shelter') {
      return `
        border: 1.5px solid var(--color-shelter-border);
        background-color: var(--color-shelter-bg);
        color: var(--color-shelter-text);
      `;
    }
    return `
      border: 1.5px solid #222222;
      background-color: #ffffff;
      color: #111111;
    `;
  }}
`;

export const MapCaption = styled.span`
  position: absolute;
  right: 8px;
  bottom: 6px;
  padding: 2px 6px;
  background-color: rgba(255, 255, 255, 0.88);
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-muted);
`;
