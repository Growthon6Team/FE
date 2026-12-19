import styled, { keyframes } from 'styled-components';

const progressSlide = keyframes`
  0% {
    transform: translateX(-100%);
  }
  50% {
    transform: translateX(65%);
  }
  100% {
    transform: translateX(250%);
  }
`;

const ProgressTrack = styled.div`
  position: relative;
  width: 100%;
  height: 9px;
  border-radius: var(--radius-pill);
  background-color: var(--color-progress-track);
  overflow: hidden;
`;

const ProgressFill = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 40%;
  height: 100%;
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-primary);
  animation: ${progressSlide} 1.6s ease-in-out infinite;
`;

export function LoadingProgressBar() {
  return (
    <ProgressTrack aria-hidden="true">
      <ProgressFill />
    </ProgressTrack>
  );
}

export function AlertCircleIcon({ size = 76 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 76 76"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle cx="38" cy="38" r="33" stroke="#B3261E" strokeWidth="6" />
      <rect x="34.5" y="20" width="7" height="23" rx="3.5" fill="#B3261E" />
      <circle cx="38" cy="52.5" r="4" fill="#B3261E" />
    </svg>
  );
}

export function ShelterCommaIcon({
  size = 52,
  withBorder = true,
}: {
  size?: number;
  withBorder?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <circle
        cx="32"
        cy="32"
        r={withBorder ? 29 : 31}
        fill="#FCCB6B"
        stroke={withBorder ? '#194B8B' : 'none'}
        strokeWidth={withBorder ? 4 : 0}
      />
      <path d="M25 20H39V34L33 44H27L31 34H25V20Z" fill="#194B8B" />
    </svg>
  );
}

export function CheckMarkIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M3 8.5L6.5 12L13 4.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
