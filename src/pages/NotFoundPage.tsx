import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { AlertCircleIcon } from '../components/common/BrandIcons';
import Button from '../components/common/Button';

const Container = styled.main`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
  min-height: 100dvh;
  padding: 24px var(--page-padding-x) 40px;
  background-color: var(--color-bg-surface);
  text-align: center;
`;

const Code = styled.span`
  font-size: var(--font-size-sm);
  font-weight: 800;
  color: var(--color-text-brand);
`;

const Title = styled.h1`
  font-size: var(--font-size-xl);
  font-weight: 800;
  color: var(--color-text-primary);
`;

const Description = styled.p`
  font-size: var(--font-size-md);
  font-weight: 600;
  color: var(--color-text-secondary);
  line-height: 1.5;
  margin-bottom: 16px;
`;

function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <Container>
      <AlertCircleIcon size={76} />
      <Code>404</Code>
      <Title>페이지를 찾을 수 없어요</Title>
      <Description>
        주소가 잘못되었거나 페이지가 이동했어요.
        <br />
        홈 화면으로 돌아가서 다시 길을 찾아 주세요.
      </Description>
      <Button variant="primary" fullWidth onClick={() => navigate('/main', { replace: true })}>
        홈으로 돌아가기
      </Button>
    </Container>
  );
}

export default NotFoundPage;
