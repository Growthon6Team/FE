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

export const InstructionHeading = styled.h2`
  font-size: var(--font-size-lg);
  font-weight: 700;
  line-height: 1.45;
  color: var(--color-text-primary);
  margin-bottom: 16px;
`;

export const Viewfinder = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 360px;
  flex: 1;
  max-height: 460px;
  padding: 24px 20px;
  border: 1px solid var(--color-border);
  background-color: var(--color-bg-muted);
  overflow: hidden;
  margin-bottom: 20px;
`;

export const VideoElement = styled.video`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

export const GuideFrame = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88%;
  min-height: 132px;
  padding: 16px;
  border: 2.5px solid #ffffff;
  border-radius: 6px;
  background-color: transparent;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.32);
  text-align: center;
  pointer-events: none;
`;

export const GuideFrameText = styled.span`
  padding: 6px 12px;
  border-radius: 4px;
  background-color: rgba(0, 0, 0, 0.55);
  font-size: var(--font-size-md);
  font-weight: 700;
  color: #ffffff;
`;

export const ViewfinderCaption = styled.p`
  position: relative;
  z-index: 2;
  margin-top: 20px;
  padding: 6px 14px;
  border-radius: 999px;
  background-color: rgba(0, 0, 0, 0.62);
  font-size: var(--font-size-sm);
  font-weight: 600;
  color: #ffffff;
  text-align: center;
  pointer-events: none;
`;

export const PermissionGuideList = styled.ul`
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 16px;
  padding: 12px 14px;
  width: 100%;
  background-color: rgba(255, 255, 255, 0.92);
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  line-height: 1.45;
`;

export const StatusBox = styled.div`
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

export const CenterMessageBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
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

export const HiddenFileInput = styled.input`
  display: none;
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: auto;
`;
