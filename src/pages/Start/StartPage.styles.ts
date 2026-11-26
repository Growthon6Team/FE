import styled from 'styled-components';

interface LogoBoxProps {
  $width?: number | string;
  $height?: number | string;
}

const formatSize = (size?: number | string, fallback = '200px'): string => {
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
  padding: 0 20px 60px; /* 시안처럼 화면 정중앙보다 살짝 위에 배치 */
  background-color: #ffffff;
  box-sizing: border-box;
`;

export const LogoBox = styled.div<LogoBoxProps>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: ${({ $width }) => formatSize($width)};
  height: ${({ $height }) => formatSize($height)};
  background-color: #d9d9d9; /* 추후 실제 로고 삽입 시 transparent로 변경 */
  flex-shrink: 0;

  /* 로고 이미지/SVG를 넣었을 때 박스 크기에 자동 맞춤 */
  img,
  svg {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
`;

export const LogoPlaceholderText = styled.span`
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: #111111;
  text-align: center;
`;

export const Slogan = styled.p`
  margin: 24px 0 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.5;
  color: #111111;
  text-align: center;
  word-break: keep-all;
`;