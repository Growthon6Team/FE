import styled from 'styled-components';

interface LogoBoxProps {
  $width?: number | string;
  $height?: number | string;
}

const formatSize = (size?: number | string, fallback = '196px'): string => {
  if (size === undefined) return fallback;
  return typeof size === 'number' ? `${size}px` : size;
};

export const Container = styled.main`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 100dvh;
  padding: 0 24px 56px;
  background-color: var(--color-bg-splash);
  box-sizing: border-box;
  cursor: pointer;
`;

export const LogoBox = styled.div<LogoBoxProps>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: ${({ $width }) => formatSize($width)};
  height: ${({ $height }) => formatSize($height)};
  background-color: transparent;
  flex-shrink: 0;

  img,
  svg {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
`;

export const Slogan = styled.p`
  margin: 28px 0 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--color-text-inverse);
  text-align: center;
  word-break: keep-all;
  letter-spacing: -0.01em;
`;
