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

export const RouteCard = styled.div<{ $selected: boolean }>`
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

  &:focus-visible {
    outline: 3px solid var(--color-border);
    outline-offset: 2px;
  }
`;

export const CardTopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  margin-bottom: 4px;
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
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 7px 14px;
  border: none;
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-primary);
  color: var(--color-text-inverse);
  font-size: 15px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(13, 42, 82, 0.22);
  flex-shrink: 0;

  &:active {
    opacity: 0.88;
  }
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

export const LegSummaryBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-top: 6px;
`;

export const LegColorBar = styled.div`
  display: flex;
  width: 100%;
  height: 10px;
  border-radius: var(--radius-pill);
  overflow: hidden;
  background-color: var(--color-bg-muted);
  gap: 2px;
`;

export const LegBarSegment = styled.span<{ $color: string; $flex: number }>`
  flex: ${({ $flex }) => Math.max(1, $flex)} 1 0%;
  min-width: 10px;
  height: 100%;
  background-color: ${({ $color }) => $color};
`;

export const LegChipList = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
  row-gap: 8px;
  column-gap: 4px;
  width: 100%;

  @media (max-width: 400px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

export const LegChipItem = styled.span`
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  min-width: 0;
`;

export const LegChip = styled.span<{ $bg: string; $fg: string }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-width: 0;
  gap: 3px;
  min-height: 34px;
  padding: 5px 6px;
  border: 2px solid transparent;
  border-radius: var(--radius-pill);
  background-color: ${({ $bg }) => $bg};
  color: ${({ $fg }) => $fg};
  font-size: 13px;
  font-weight: 800;
  line-height: 1.25;
  white-space: nowrap;
`;

export const LegChipButton = styled.button<{ $bg: string; $fg: string; $expanded?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-width: 0;
  gap: 3px;
  min-height: 34px;
  padding: 5px 6px;
  border: ${({ $expanded }) =>
    $expanded ? '2px solid var(--color-text-primary)' : '2px solid transparent'};
  border-radius: var(--radius-pill);
  background-color: ${({ $bg }) => $bg};
  color: ${({ $fg }) => $fg};
  font-size: 13px;
  font-weight: 800;
  line-height: 1.25;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(13, 42, 82, 0.2);

  &:active {
    opacity: 0.88;
  }
`;

export const LegChipChevron = styled.span`
  display: inline-flex;
  align-items: center;
  font-size: 22px;
  line-height: 0.7;
  opacity: 0.95;
`;

export const LegArrow = styled.span<{ $hidden?: boolean }>`
  flex-shrink: 0;
  width: 12px;
  text-align: center;
  font-size: 12px;
  font-weight: 800;
  color: var(--color-text-muted);
  visibility: ${({ $hidden }) => ($hidden ? 'hidden' : 'visible')};
`;

export const BusCandidatesBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-top: 6px;
  padding: 12px 14px;
  border: 1.5px solid var(--color-border-soft);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
`;

export const BusCandidatesHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
`;

export const BusCandidatesHeader = styled.span`
  font-size: 15px;
  font-weight: 800;
  color: var(--color-text-brand);
`;

export const ArrivalRefreshButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  border: 1.5px solid var(--color-border-soft);
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-subtle);
  color: var(--color-text-brand);
  font-size: 13px;
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
  flex-shrink: 0;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }

  &:active:not(:disabled) {
    background-color: var(--color-bg-muted);
  }
`;

export const ArrivalStatusNotice = styled.p<{ $tone?: 'info' | 'error' }>`
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background-color: ${({ $tone }) =>
    $tone === 'error' ? 'rgba(185, 28, 28, 0.08)' : 'var(--color-bg-subtle)'};
  color: ${({ $tone }) => ($tone === 'error' ? '#b91c1c' : 'var(--color-text-secondary)')};
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
`;

export const BusCandidateList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const BusCandidateRow = styled.li`
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-subtle);
  font-size: 18px;
  font-weight: 800;
  color: var(--color-text-primary);
  line-height: 1.3;
`;

export const BusCandidateTopLine = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
`;

export const BusNameGroup = styled.div`
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
`;

export const BusIntervalText = styled.span`
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text-secondary);
  white-space: nowrap;
`;

export const SubwayDirectionText = styled.span`
  font-size: 13px;
  font-weight: 700;
  color: var(--color-text-brand);
`;

export const SubwayTagBadge = styled.span<{ $tone?: 'express' | 'last' }>`
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background-color: ${({ $tone }) => ($tone === 'last' ? '#fef2f2' : '#eff6ff')};
  border: 1px solid ${({ $tone }) => ($tone === 'last' ? '#d92d20' : '#1d4ed8')};
  color: ${({ $tone }) => ($tone === 'last' ? '#b91c1c' : '#1e40af')};
  font-size: 12px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
`;

export const BusArrivalLines = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const BusArrivalLine = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
`;

export const BusArrivalPrimary = styled.span<{ $tone?: 'danger' | 'muted' | 'default' }>`
  color: ${({ $tone }) =>
    $tone === 'danger'
      ? '#d92d20'
      : $tone === 'muted'
        ? 'var(--color-text-muted)'
        : 'var(--color-text-brand)'};
  font-weight: 800;
`;

export const BusArrivalSecondary = styled.span<{ $tone?: 'danger' | 'muted' | 'default' }>`
  color: ${({ $tone }) =>
    $tone === 'danger'
      ? '#d92d20'
      : $tone === 'muted'
        ? 'var(--color-text-muted)'
        : 'var(--color-text-secondary)'};
  font-weight: ${({ $tone }) => ($tone === 'danger' ? 800 : 700)};
`;

export const BusArrivalPrefix = styled.span`
  color: var(--color-text-secondary);
  font-weight: 700;
`;

export const LowFloorBadge = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background-color: #e6f4ea;
  border: 1px solid #1b7a3e;
  color: #145a2d;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
`;

export const BusArrivalUnavailable = styled.span<{ $tone?: 'warning' | 'muted' }>`
  font-size: 14px;
  font-weight: 700;
  color: ${({ $tone }) => ($tone === 'warning' ? '#ea580c' : 'var(--color-text-secondary)')};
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
