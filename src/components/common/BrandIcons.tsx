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
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TransitModeMiniIcon({
  legType,
  size = 16,
}: {
  legType: 'BUS' | 'SUBWAY';
  size?: number;
}) {
  if (legType === 'SUBWAY') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect x="4" y="2.5" width="12" height="12.5" rx="3" stroke="currentColor" strokeWidth="1.8" />
        <line x1="4.8" y1="8.5" x2="15.2" y2="8.5" stroke="currentColor" strokeWidth="1.6" />
        <line x1="10" y1="3.2" x2="10" y2="8.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="7.4" cy="11.8" r="1.1" fill="currentColor" />
        <circle cx="12.6" cy="11.8" r="1.1" fill="currentColor" />
        <path d="M6.8 15.2L5 17.8H15L13.2 15.2" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M2.5 6.5C2.5 5.4 3.4 4.5 4.5 4.5H14.5C15.5 4.5 16.4 5.2 16.7 6.2L17.5 9.2V13.5C17.5 14.3 16.8 15 16 15H15.2M5.2 15H4C3.2 15 2.5 14.3 2.5 13.5V6.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <line x1="3.2" y1="9.6" x2="16.8" y2="9.6" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="6.6" cy="15" r="1.6" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="13.6" cy="15" r="1.6" stroke="currentColor" strokeWidth="1.6" />
      <line x1="8.4" y1="15" x2="11.8" y2="15" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}
