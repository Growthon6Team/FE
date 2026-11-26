import styled from 'styled-components';

export const Container = styled.main`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100dvh;
  padding: 20px var(--page-padding-x) 32px;
  background-color: var(--color-bg-surface);
`;

export const TopBar = styled.header`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
`;

export const BackButton = styled.button`
  flex-shrink: 0;
  min-height: 40px;
  padding: 8px 16px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-surface);
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-text-primary);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-subtle);
  }
`;

export const PageTitle = styled.h1`
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const SummaryRow = styled.section`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  background-color: var(--color-bg-subtle);
  margin-bottom: 20px;
`;

export const SummaryInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const SmallLabel = styled.span`
  font-size: var(--font-size-xs);
  font-weight: 600;
  color: var(--color-text-secondary);
`;

export const SummaryValue = styled.strong`
  font-size: var(--font-size-md);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const FieldBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
`;

export const FieldLabel = styled.label`
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const InputBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px 6px 14px;
  border: 1.5px solid var(--color-border-strong);
  background-color: var(--color-bg-surface);
`;

export const TextInput = styled.input`
  flex: 1;
  min-width: 0;
  min-height: 44px;
  border: none;
  background: transparent;
  font-size: var(--font-size-lg);
  font-weight: 600;
  color: var(--color-text-primary);

  &:focus {
    outline: none;
  }

  &::placeholder {
    color: #888888;
    font-weight: 500;
  }
`;

export const StaticQueryBox = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 54px;
  padding: 10px 14px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-surface);
`;

export const QueryText = styled.span`
  font-size: var(--font-size-md);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const HelperText = styled.p`
  font-size: var(--font-size-sm);
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 16px;
`;

export const PromptHeading = styled.h2`
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 4px 0 14px;
`;

export const QuickChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
`;

export const QuickChip = styled.button`
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-subtle);
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-primary);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-muted);
  }
`;

export const CandidateList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
`;

export const CandidateCard = styled.button<{ $selected?: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  width: 100%;
  padding: 18px 16px;
  border: ${({ $selected }) =>
    $selected ? '2px solid var(--color-border-strong)' : '1px solid var(--color-border)'};
  background-color: ${({ $selected }) =>
    $selected ? 'var(--color-bg-selected)' : 'var(--color-bg-surface)'};
  text-align: left;
  cursor: pointer;
`;

export const CandidateName = styled.strong`
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const CandidateAddress = styled.span`
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
`;

export const CandidateBadge = styled.span<{ $selected?: boolean }>`
  margin-top: 4px;
  font-size: var(--font-size-xs);
  font-weight: 700;
  color: ${({ $selected }) => ($selected ? 'var(--color-text-primary)' : 'var(--color-text-muted)')};
`;

export const InfoBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px 18px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-subtle);
  margin-bottom: 24px;
`;

export const InfoTitle = styled.strong`
  font-size: var(--font-size-lg);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const InfoDesc = styled.p`
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  line-height: 1.5;
`;

export const LoadingBox = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 12px;
  flex: 1;
  padding: 28px 20px;
  margin: 20px 0 24px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-subtle);
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: auto;
  padding-top: 16px;
`;
