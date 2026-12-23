import styled from 'styled-components';

export const Container = styled.main`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100dvh;
  padding: 16px var(--page-padding-x) 20px;
  background-color: var(--color-bg-surface);
`;

export const TopBar = styled.header`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 12px;
  flex-shrink: 0;
`;

export const TopButton = styled.button<{ $active?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 8px 6px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: ${({ $active }) =>
    $active ? 'var(--color-bg-surface)' : 'var(--color-bg-subtle)'};
  font-size: 19px;
  font-weight: 800;
  white-space: nowrap;
  color: var(--color-text-brand);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-muted);
  }
`;

export const InstructionBanner = styled.section`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border-radius: 12px;
  background-color: var(--color-bg-primary);
  margin-bottom: 12px;
  flex-shrink: 0;
`;

export const BannerBadgeRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
  margin-bottom: 8px;
`;

export const TransitLineBadge = styled.span<{ $bg: string; $fg: string }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 15px;
  border: 2px solid rgba(255, 255, 255, 0.9);
  border-radius: var(--radius-pill);
  background-color: ${({ $bg }) => $bg};
  color: ${({ $fg }) => $fg};
  font-size: 19px;
  font-weight: 800;
  line-height: 1.25;
  white-space: nowrap;
`;

export const BannerArrivalButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px 15px;
  border: 2px solid rgba(255, 255, 255, 0.92);
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-surface);
  color: var(--color-text-brand);
  font-size: 18px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.16);
  flex-shrink: 0;

  &:active {
    background-color: var(--color-bg-subtle);
  }
`;

export const BannerArrivalChevron = styled.span`
  display: inline-flex;
  align-items: center;
  font-size: 20px;
  line-height: 0.8;
`;

export const Headline = styled.h1`
  font-size: 31px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--color-text-inverse);
  letter-spacing: -0.02em;
`;

export const InstructionText = styled.p`
  font-size: 22px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--color-text-inverse);
`;

export const SubText = styled.span`
  margin-top: 2px;
  font-size: 16px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.92);
`;

export const WarningBanner = styled.section`
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 18px;
  border-radius: 12px;
  background-color: var(--color-warning-bg);
  margin-bottom: 16px;
`;

export const WarningTextGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
`;

export const WarningHeadline = styled.h1`
  font-size: 28px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--color-bg-splash);
  letter-spacing: -0.02em;
`;

export const WarningSubText = styled.p`
  font-size: 21px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--color-bg-splash);
`;

export const MapSlot = styled.div<{ $compact?: boolean }>`
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: ${({ $compact }) => ($compact ? '290px' : '400px')};
  margin-bottom: 12px;
`;

export const GpsLostPlaceholder = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 auto;
  width: 100%;
  min-height: 360px;
  padding: 20px;
  border-radius: var(--radius-md);
  background-color: var(--color-bg-placeholder);
  color: var(--color-text-secondary);
  font-size: 21px;
  font-weight: 700;
  line-height: 1.45;
  text-align: center;
  margin-bottom: 12px;
`;

export const GpsPausedText = styled.p`
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  text-align: center;
  margin: 2px 0 14px;
`;

export const InfoCard = styled.section<{ $highlight?: boolean }>`
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border: ${({ $highlight }) =>
    $highlight ? '4px solid var(--color-shelter-border)' : '2px solid var(--color-border-soft)'};
  border-radius: 12px;
  background-color: ${({ $highlight }) =>
    $highlight ? 'var(--color-shelter-bg)' : 'var(--color-bg-subtle)'};
  margin-bottom: 12px;
  flex-shrink: 0;
`;

export const InfoCardBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const CardLabel = styled.span`
  font-size: 16px;
  font-weight: 800;
  color: var(--color-text-primary);
`;

export const CardTitle = styled.strong`
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
`;

export const CardSubText = styled.span`
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-secondary);
  line-height: 1.4;
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
`;

export const TransitActionRow = styled.div`
  display: grid;
  grid-template-columns: 1fr 1.35fr;
  gap: 10px;
  width: 100%;
`;

export const TransitPrimaryAction = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 70px;
  padding: 14px 12px;
  border: 2px solid var(--color-bg-primary);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-primary);
  color: var(--color-text-inverse);
  font-size: 22px;
  font-weight: 800;
  line-height: 1.25;
  text-align: center;
  word-break: keep-all;
  cursor: pointer;

  &:active {
    border-color: var(--color-bg-primary-active);
    background-color: var(--color-bg-primary-active);
  }
`;

export const TransitPrevStepButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 70px;
  padding: 14px 10px;
  border: 2px solid var(--color-danger);
  border-radius: var(--radius-md);
  background-color: var(--color-danger);
  color: var(--color-text-inverse);
  font-size: 21px;
  font-weight: 800;
  line-height: 1.25;
  text-align: center;
  word-break: keep-all;
  cursor: pointer;

  &:active:not(:disabled) {
    opacity: 0.88;
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background-color: rgba(0, 0, 0, 0.55);
`;

export const ModalCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-width: 390px;
  padding: 26px 22px;
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
  box-shadow: 0 12px 32px rgba(13, 42, 82, 0.25);
`;

export const ModalTitle = styled.h2`
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
`;

export const ModalDesc = styled.p`
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-primary);
  line-height: 1.4;
`;

export const ModalNote = styled.p`
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-secondary);
  margin-bottom: 10px;
`;

export const ArrivedHeader = styled.header`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
`;

export const LogoMark = styled.img`
  width: 40px;
  height: 40px;
  border-radius: 10px;
  object-fit: contain;
  flex-shrink: 0;
`;

export const BrandTitle = styled.span`
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
`;

export const ArrivedBlock = styled.section`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 20px;
`;

export const ArrivedTitle = styled.h1`
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
  letter-spacing: -0.02em;
`;

export const ArrivedPlace = styled.strong`
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
  letter-spacing: -0.02em;
`;

export const ArrivedAddress = styled.span`
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-secondary);
`;
