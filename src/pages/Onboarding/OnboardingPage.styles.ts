import styled from 'styled-components';

export const ONBOARDING_DONE_KEY = 'shimpyo-onboarding-done';

export const Container = styled.main`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 100dvh;
  padding: 20px var(--page-padding-x) 28px;
  background-color: var(--color-bg-surface);
`;

export const TopBar = styled.header<{ $align?: 'left' | 'right' | 'between' }>`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  margin-bottom: 18px;
`;

export const TopSpacer = styled.div`
  min-height: 50px;
`;

export const TopNavButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 50px;
  padding: 10px 14px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text-brand);
  cursor: pointer;

  &:active {
    background-color: var(--color-bg-subtle);
  }
`;

export const IllustrationCard = styled.section`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-height: 360px;
  padding: 28px 20px;
  border: 2.5px dashed var(--color-bg-splash);
  border-radius: 6px;
  background-color: var(--color-bg-subtle);
`;

export const StepIndicator = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  width: 78%;
  margin: 14px auto 22px;
`;

export const StepBar = styled.span<{ $active: boolean }>`
  height: 8px;
  border-radius: var(--radius-pill);
  background-color: ${({ $active }) =>
    $active ? 'var(--color-bg-splash)' : 'var(--color-progress-inactive)'};
  transition: background-color 0.2s ease;
`;

export const CopyBlock = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 24px;
`;

export const Title = styled.h1`
  font-size: 28px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
`;

export const Description = styled.p`
  font-size: 20px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--color-text-primary);
`;

export const ShelterCaption = styled.strong`
  margin-top: 22px;
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
`;

export const CameraPreviewFrame = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88%;
  min-height: 132px;
  border: 4px dashed var(--color-shelter-accent);
  border-radius: var(--radius-md);
`;

export const CameraFrameLabel = styled.strong`
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text-primary);
`;

export const CameraFrameSub = styled.p`
  margin-top: 14px;
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-primary);
`;

export const BottomActions = styled.div`
  margin-top: auto;
`;
