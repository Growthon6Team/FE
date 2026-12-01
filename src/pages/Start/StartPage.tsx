import { useEffect, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import * as S from './StartPage.styles';

interface StartPageProps {
  logoWidth?: number | string;
  logoHeight?: number | string;
  autoRedirectMs?: number;
}

function StartPage({
  logoWidth = 200,
  logoHeight = 200,
  autoRedirectMs = 1500,
}: StartPageProps) {
  const navigate = useNavigate();

  useEffect(() => {
    if (autoRedirectMs <= 0) return;
    const timer = window.setTimeout(() => {
      navigate('/main', { replace: true });
    }, autoRedirectMs);

    return () => window.clearTimeout(timer);
  }, [autoRedirectMs, navigate]);

  const handleGoMain = () => {
    navigate('/main', { replace: true });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleGoMain();
    }
  };

  return (
    <S.Container onClick={handleGoMain} onKeyDown={handleKeyDown} role="button" tabIndex={0}>
      <S.LogoBox $width={logoWidth} $height={logoHeight}>
        <img src={`${import.meta.env.BASE_URL}Glowthon6logo.png`} alt="쉼표길 로고" />
      </S.LogoBox>

      <S.Slogan>
        쉬어가도 괜찮아요.
        <br />
        편안한 길을 함께 찾아요.
      </S.Slogan>
    </S.Container>
  );
}

export default StartPage;
