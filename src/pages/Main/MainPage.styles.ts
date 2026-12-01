import styled from 'styled-components';

export const Container = styled.main`
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 480px;
  min-height: 100dvh;
  margin: 0 auto;
  padding: 24px 20px 40px;
  background-color: #ffffff;
  box-sizing: border-box;
`;

export const Header = styled.header`
  margin-bottom: 20px;
`;

export const AppTitle = styled.h1`
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  color: #111111;
`;

export const OriginCard = styled.section`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  background-color: #f2f2f2;
`;

export const OriginInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const OriginLabel = styled.span`
  font-size: 13px;
  font-weight: 500;
  line-height: 1.3;
  color: #333333;
`;

export const OriginValue = styled.strong`
  font-size: 17px;
  font-weight: 600;
  line-height: 1.4;
  color: #111111;
  word-break: keep-all;
`;

export const OriginSubText = styled.span`
  font-size: 13px;
  font-weight: 400;
  line-height: 1.35;
  color: #555555;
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
  padding: 8px 18px;
  border: 1px solid #b8b8b8;
  background-color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  color: #111111;
  cursor: pointer;

  &:active {
    background-color: #f5f5f5;
  }
`;

export const Section = styled.section`
  margin-top: 32px;
`;

export const SectionTitle = styled.h2`
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.4;
  color: #111111;
`;

export const InputMethodGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  margin-top: 16px;
`;

export const PhotoInputButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 112px;
  padding: 16px;
  border: 1px solid #b8b8b8;
  background-color: #e6e6e6;
  font-size: 18px;
  font-weight: 600;
  color: #111111;
  cursor: pointer;

  &:active {
    background-color: #dcdcdc;
  }
`;

export const DirectInputButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 112px;
  padding: 16px;
  border: 1px solid #b8b8b8;
  background-color: #ffffff;
  font-size: 18px;
  font-weight: 600;
  color: #111111;
  cursor: pointer;

  &:active {
    background-color: #f5f5f5;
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
  padding: 6px 14px;
  border: 1px solid #b8b8b8;
  background-color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.2;
  color: #111111;
  cursor: pointer;

  &:active {
    background-color: #f5f5f5;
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
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 18px 16px;
  border: 1px solid #b8b8b8;
  background-color: #ffffff;
  text-align: center;
  cursor: pointer;

  &:active {
    background-color: #f5f5f5;
  }
`;

export const RecentName = styled.strong`
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  color: #111111;
`;

export const RecentAddress = styled.span`
  font-size: 13px;
  font-weight: 400;
  line-height: 1.4;
  color: #333333;
`;

export const EmptyText = styled.p`
  margin: 24px 0 0;
  font-size: 15px;
  color: #666666;
  text-align: center;
`;