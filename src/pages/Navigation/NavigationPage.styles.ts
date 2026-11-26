import styled from 'styled-components';

export const Container = styled.main`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100dvh;
  padding: 20px var(--page-padding-x) 28px;
  background-color: var(--color-bg-surface);
`;

export const TopBar = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
`;

export const TopButton = styled.button<{ $active?: boolean }>`
  min-height: 40px;
  padding: 8px 16px;
  border: 1px solid
    ${({ $active }) => ($active ? 'var(--color-border-strong)' : 'var(--color-border)')};
  background-color: ${({ $active }) =>
    $active ? 'var(--color-bg-subtle)' : 'var(--color-bg-surface)'};
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-text-primary);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-muted);
  }
`;

export const InstructionBanner = styled.section`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 18px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-subtle);
  margin-bottom: 14px;
`;

export const Headline = styled.h1`
  font-size: var(--font-size-2xl);
  font-weight: 800;
  line-height: 1.25;
  color: var(--color-text-primary);
`;

export const InstructionText = styled.p`
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const SubText = styled.span`
  margin-top: 2px;
  font-size: var(--font-size-xs);
  font-weight: 600;
  color: var(--color-text-secondary);
`;

export const MapSlot = styled.div`
  margin-bottom: 14px;
`;

export const GpsLostPlaceholder = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 240px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-subtle);
  color: var(--color-text-muted);
  font-size: var(--font-size-md);
  font-weight: 600;
  margin-bottom: 14px;
`;

export const InfoCard = styled.section<{ $highlight?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 18px;
  border: 1.5px solid
    ${({ $highlight }) => ($highlight ? 'var(--color-shelter-border)' : 'var(--color-border)')};
  background-color: ${({ $highlight }) =>
    $highlight ? 'var(--color-shelter-bg)' : 'var(--color-bg-subtle)'};
  margin-bottom: 16px;
`;

export const CardLabel = styled.span`
  font-size: var(--font-size-xs);
  font-weight: 700;
  color: var(--color-text-secondary);
`;

export const CardTitle = styled.strong`
  font-size: var(--font-size-lg);
  font-weight: 800;
  color: var(--color-text-primary);
`;

export const CardSubText = styled.span`
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: auto;
`;

export const SimulationBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  padding-top: 10px;
  border-top: 1px dashed var(--color-border-subtle);
`;

export const SimButton = styled.button`
  flex: 1;
  padding: 8px 10px;
  border: 1px solid var(--color-border-subtle);
  background-color: var(--color-bg-surface);
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-muted);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-subtle);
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
  max-width: 380px;
  padding: 24px 20px;
  border: 1px solid var(--color-border-strong);
  background-color: var(--color-bg-surface);
`;

export const ModalTitle = styled.h2`
  font-size: var(--font-size-xl);
  font-weight: 800;
  color: var(--color-text-primary);
`;

export const ModalDesc = styled.p`
  font-size: var(--font-size-md);
  font-weight: 600;
  color: var(--color-text-secondary);
`;

export const ModalNote = styled.p`
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
  margin-bottom: 10px;
`;

export const ArrivedHeader = styled.header`
  margin-bottom: 24px;
`;

export const BrandTitle = styled.span`
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const ArrivedBlock = styled.section`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 20px;
`;

export const ArrivedTitle = styled.h1`
  font-size: var(--font-size-xl);
  font-weight: 800;
  color: var(--color-text-primary);
`;

export const ArrivedPlace = styled.strong`
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const ArrivedAddress = styled.span`
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
`;
