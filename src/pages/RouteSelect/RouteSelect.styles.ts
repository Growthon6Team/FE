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

export const HeaderBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
`;

export const RouteHeading = styled.h2`
  font-size: var(--font-size-xl);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const RouteSubHeading = styled.p`
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
`;

export const TabGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-bottom: 18px;
`;

export const TabButton = styled.button<{ $active: boolean }>`
  min-height: 48px;
  padding: 10px 14px;
  border: 1.5px solid
    ${({ $active }) => ($active ? 'var(--color-bg-primary)' : 'var(--color-border)')};
  background-color: ${({ $active }) =>
    $active ? 'var(--color-bg-primary)' : 'var(--color-bg-surface)'};
  color: ${({ $active }) =>
    $active ? 'var(--color-text-inverse)' : 'var(--color-text-primary)'};
  font-size: var(--font-size-md);
  font-weight: 700;
  cursor: pointer;
`;

export const RouteList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
`;

export const RouteCard = styled.button<{ $selected: boolean }>`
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

export const RouteTag = styled.span<{ $selected: boolean }>`
  font-size: var(--font-size-sm);
  font-weight: 700;
  color: ${({ $selected }) =>
    $selected ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'};
`;

export const RouteMetric = styled.strong`
  font-size: var(--font-size-xl);
  font-weight: 800;
  color: var(--color-text-primary);
`;

export const RouteDescription = styled.span`
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
`;

export const StatusPanel = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  flex: 1;
  padding: 28px 20px;
  margin: 12px 0 24px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-subtle);
`;

export const CenterErrorPanel = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  flex: 1;
  padding: 24px 4px;
`;

export const StatusTitle = styled.strong`
  font-size: var(--font-size-xl);
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const StatusDesc = styled.p`
  font-size: var(--font-size-md);
  color: var(--color-text-secondary);
  line-height: 1.5;
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: auto;
`;
