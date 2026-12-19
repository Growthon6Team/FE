import styled from 'styled-components';

export const Container = styled.main`
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 480px;
  min-height: 100dvh;
  margin: 0 auto;
  padding: 20px var(--page-padding-x) 40px;
  background-color: var(--color-bg-surface);
  box-sizing: border-box;
`;

export const Header = styled.header`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
`;

export const LogoMark = styled.img`
  width: 38px;
  height: 44px;
  object-fit: contain;
  flex-shrink: 0;
`;

export const AppTitle = styled.h1`
  margin: 0;
  font-size: 26px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
`;

export const OriginCard = styled.section`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border: 1.5px solid var(--color-border-soft);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-subtle);
`;

export const OriginInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const OriginLabel = styled.span`
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--color-text-primary);
`;

export const OriginValue = styled.strong`
  font-size: 21px;
  font-weight: 800;
  line-height: 1.35;
  color: var(--color-text-primary);
  word-break: keep-all;
`;

export const OriginSubText = styled.span`
  font-size: 14px;
  font-weight: 500;
  line-height: 1.35;
  color: var(--color-text-secondary);
  word-break: keep-all;
`;

export const OriginActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
`;

export const ChangeButton = styled.button`
  flex-shrink: 0;
  min-height: 46px;
  padding: 8px 18px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-text-primary);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-muted);
  }
`;

export const Section = styled.section`
  margin-top: 26px;
`;

export const SectionTitle = styled.h2`
  margin: 0;
  font-size: 23px;
  font-weight: 800;
  line-height: 1.35;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
`;

export const InputMethodGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  margin-top: 14px;
`;

export const MethodTitle = styled.span`
  font-size: 21px;
  font-weight: 800;
  line-height: 1.25;
  color: var(--color-text-brand);
`;

export const SelectedPill = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-top: 10px;
  padding: 5px 14px;
  border-radius: var(--radius-pill);
  background-color: var(--color-bg-primary);
  font-size: 15px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-text-inverse);
`;

export const PhotoInputButton = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  padding: 16px 12px;
  border: 3px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-selected);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-muted);
  }
`;

export const DirectInputButton = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  padding: 16px 12px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-subtle);
  }
`;

export const RecentHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

export const ClearAllButton = styled.button`
  flex-shrink: 0;
  min-height: 44px;
  padding: 8px 16px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  font-size: 17px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-text-brand);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-subtle);
  }
`;

export const RecentList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
`;

export const RecentCard = styled.button`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 18px 20px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  text-align: left;
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-subtle);
  }
`;

export const RecentName = styled.strong`
  font-size: 21px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--color-text-primary);
`;

export const RecentAddress = styled.span`
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--color-text-secondary);
`;

export const EmptyText = styled.p`
  margin: 20px 0 0;
  padding: 20px 16px;
  border: 1.5px dashed var(--color-border-soft);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-subtle);
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text-secondary);
  text-align: center;
`;
