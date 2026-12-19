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

export const HeaderBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
`;

export const RouteHeading = styled.h2`
  font-size: 25px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
  letter-spacing: -0.02em;
`;

export const RouteSubHeading = styled.p`
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const TabGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 18px;
`;

export const TabButton = styled.button<{ $active: boolean }>`
  min-height: 54px;
  padding: 12px 14px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: ${({ $active }) =>
    $active ? 'var(--color-bg-primary)' : 'var(--color-bg-surface)'};
  color: ${({ $active }) =>
    $active ? 'var(--color-text-inverse)' : 'var(--color-text-brand)'};
  font-size: 21px;
  font-weight: 800;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease;

  &:active {
    opacity: 0.9;
  }
`;

export const RouteList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 22px;
`;

export const RouteCard = styled.button<{ $selected: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  width: 100%;
  padding: 18px 20px;
  border: ${({ $selected }) =>
    $selected ? '3px solid var(--color-border)' : '2px solid var(--color-border)'};
  border-radius: var(--radius-md);
  background-color: ${({ $selected }) =>
    $selected ? 'var(--color-bg-selected)' : 'var(--color-bg-surface)'};
  text-align: left;
  cursor: pointer;
`;

export const SelectedBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 4px;
  padding: 4px 12px;
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-primary);
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text-inverse);
`;

export const RouteTag = styled.span`
  font-size: 20px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
`;

export const RouteMetric = styled.strong`
  font-size: 27px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.25;
  letter-spacing: -0.02em;
`;

export const RouteDescription = styled.span`
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-secondary);
  line-height: 1.4;
`;

export const StatusPanel = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
  flex: 1;
  padding: 24px 6px;
`;

export const CenterErrorPanel = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  flex: 1;
  padding: 24px 8px;
  text-align: center;
`;

export const StatusTitle = styled.strong`
  font-size: 27px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
  letter-spacing: -0.02em;
`;

export const StatusDesc = styled.p`
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-primary);
  line-height: 1.45;
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: auto;
`;
