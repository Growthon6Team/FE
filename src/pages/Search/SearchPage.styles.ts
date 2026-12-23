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
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  margin-bottom: 18px;
`;

export const BackButton = styled.button`
  position: absolute;
  left: 0;
  flex-shrink: 0;
  min-height: 46px;
  padding: 8px 18px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-subtle);
  }
`;

export const PageTitle = styled.h1`
  font-size: 24px;
  font-weight: 800;
  color: var(--color-text-primary);
  text-align: center;
  letter-spacing: -0.02em;
`;

export const SummaryRow = styled.section`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border: 1.5px solid var(--color-border-soft);
  border-radius: var(--radius-md);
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
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const SummaryValue = styled.strong`
  font-size: 21px;
  font-weight: 800;
  color: var(--color-text-primary);
  word-break: keep-all;
`;

export const InlineOutlineButton = styled.button`
  flex-shrink: 0;
  min-height: 46px;
  padding: 8px 18px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text-primary);
  cursor: pointer;

  &:active:not(:disabled) {
    background-color: var(--color-bg-subtle);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const FieldBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 50px;
`;

export const FieldLabel = styled.label`
  font-size: 18px;
  font-weight: 800;
  color: var(--color-text-primary);
`;

export const InputRow = styled.div`
  display: flex;
  align-items: stretch;
  gap: 10px;
`;

export const InputBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  min-height: 54px;
  padding: 4px 14px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  cursor: text;
`;

export const TextInput = styled.input`
  flex: 1;
  min-width: 0;
  min-height: 44px;
  border: none;
  background: transparent;
  font-size: 19px;
  font-weight: 700;
  color: var(--color-text-primary);

  &:focus {
    outline: none;
  }

  &::placeholder {
    color: var(--color-text-brand);
    opacity: 0.6;
    font-weight: 600;
  }
`;

export const SideActionButton = styled.button`
  flex-shrink: 0;
  min-height: 54px;
  padding: 0 14px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  font-size: 21px;
  font-weight: 700;
  color: var(--color-text-primary);
  color: #FFFFFF;
  background-color: #E53935;
  cursor: pointer;

  &:active:not(:disabled) {
    background-color: var(--color-bg-subtle);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export const StaticQueryBox = styled.div`
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  min-height: 54px;
  padding: 10px 16px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
`;

export const QueryText = styled.span`
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-primary);
  word-break: break-word;
`;

export const QueryPlaceholder = styled.span`
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-brand);
`;

export const HelperText = styled.p`
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 4px 0 16px;
  letter-spacing: -0.02em;
`;

export const PromptHeading = styled.h2`
  font-size: 23px;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 4px 0 14px;
  letter-spacing: -0.02em;
`;

export const QuickChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
`;

export const QuickChip = styled.button`
  padding: 8px 14px;
  border: 1.5px solid var(--color-border-soft);
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-subtle);
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-brand);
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

export const CandidateCard = styled.div<{ $selected?: boolean }>`
  display: flex;
  flex-direction: ${({ $selected }) => ($selected ? 'row' : 'column')};
  align-items: ${({ $selected }) => ($selected ? 'stretch' : 'flex-start')};
  justify-content: ${({ $selected }) => ($selected ? 'space-between' : 'flex-start')};
  gap: ${({ $selected }) => ($selected ? '12px' : '6px')};
  width: 100%;
  padding: 18px 20px;
  border: ${({ $selected }) =>
  $selected
    ? '3px solid var(--color-border)'
    : '2px solid var(--color-border-soft)'};
  border-radius: var(--radius-md);
  background-color: ${({ $selected }) =>
    $selected ? 'var(--color-bg-selected)' : 'var(--color-bg-surface)'};
  text-align: left;
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid var(--color-border);
    outline-offset: 2px;
  }
`;

export const CardTextColumn = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  flex: 1;
  min-width: 0;
`;

export const ConfirmCard = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 20px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  margin-bottom: 24px;
`;

export const SelectedBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-surface);
  font-size: 14px;
  font-weight: 800;
  color: var(--color-text-brand);
  white-space: nowrap;
`;

export const CardConfirmButton = styled.button`
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  gap: 6px;
  min-width: 120px;
  padding: 14px 16px;
  border: none;
  border-radius: var(--radius-md);
  background-color: var(--color-bg-primary);
  color: var(--color-text-inverse);
  font-size: 20px;
  font-weight: 800;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(13, 42, 82, 0.22);
  flex-shrink: 0;

  &:active {
    opacity: 0.88;
  }
`;

export const CandidateName = styled.strong`
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

export const CandidateAddress = styled.span`
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-secondary);
  line-height: 1.45;
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

export const InfoBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  margin-bottom: 24px;
`;

export const InfoTitle = styled.strong`
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
`;

export const InfoDesc = styled.p<{ $emphasized?: boolean }>`
  font-size: ${({ $emphasized }) => ($emphasized ? '20px' : '17px')};
  font-weight: ${({ $emphasized }) => ($emphasized ? 700 : 600)};
  color: var(--color-text-secondary);
  line-height: 1.45;
`;

export const LoadingBox = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  flex: 1;
  padding: 24px 6px;
`;

export const LoadingTitle = styled.strong`
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
  margin-top: 4px;
`;

export const LoadingSubtitle = styled.p`
  font-size: 21px;
  font-weight: 700;
  color: var(--color-text-primary);
  line-height: 1.4;
`;

export const LoadingHint = styled.p`
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-secondary);
  line-height: 1.45;
`;

export const InlineLoadingBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 4px;
`;

export const InlineSearchStatus = styled.p`
  margin-bottom: 10px;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-brand);
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: auto;
  padding-top: 16px;
`;
