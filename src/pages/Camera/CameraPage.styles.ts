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

export const InstructionHeading = styled.h2`
  font-size: 22px;
  font-weight: 800;
  line-height: 1.4;
  color: var(--color-text-primary);
  margin-bottom: 16px;
  letter-spacing: -0.02em;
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
  max-height: 500px;
  padding: 24px 20px;
  border-radius: 12px;
  background-color: var(--color-bg-camera);
  overflow: hidden;
  margin-bottom: 18px;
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
  min-height: 136px;
  padding: 16px;
  border: 4px dashed var(--color-shelter-accent);
  border-radius: var(--radius-md);
  background-color: transparent;
  box-shadow: 0 0 0 9999px rgba(9, 27, 56, 0.34);
  text-align: center;
  pointer-events: none;
`;

export const GuideFrameText = styled.span`
  padding: 6px 14px;
  border-radius: var(--radius-sm);
  background-color: rgba(9, 27, 56, 0.65);
  font-size: 20px;
  font-weight: 800;
  color: var(--color-text-inverse);
`;

export const ViewfinderCaption = styled.p`
  position: relative;
  z-index: 2;
  margin-top: 16px;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  background-color: rgba(9, 27, 56, 0.62);
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-inverse);
  text-align: center;
  pointer-events: none;
`;

export const CameraOffTitle = styled.strong`
  font-size: 28px;
  font-weight: 800;
  color: var(--color-text-inverse);
  text-align: center;
  margin-bottom: 14px;
`;

export const CameraOffDesc = styled.p`
  font-size: 19px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--color-text-inverse);
  text-align: center;
  max-width: 280px;
  word-break: keep-all;
`;

export const PermissionGuideList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 22px;
  padding: 12px 14px;
  width: 100%;
  border-radius: var(--radius-md);
  background-color: rgba(255, 255, 255, 0.12);
  font-size: 13px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.9);
  line-height: 1.45;
`;

export const StatusBox = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  flex: 1;
  padding: 32px 24px;
  margin: 4px 0 20px;
  border: 1.5px solid var(--color-border-soft);
  border-radius: 12px;
  background-color: var(--color-bg-subtle);
`;

export const StatusProgressWrap = styled.div`
  margin-top: 6px;
`;

export const CenterMessageBox = styled.div`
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
  line-height: 1.3;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
`;

export const StatusSubTitle = styled.p`
  font-size: 21px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--color-text-primary);
`;

export const StatusDesc = styled.p`
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text-secondary);
  line-height: 1.5;
`;

export const HiddenFileInput = styled.input`
  display: none;
`;

export const BottomActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: auto;
`;
