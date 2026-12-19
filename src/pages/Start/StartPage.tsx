import { useCallback, useEffect, useTransition, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNavigationStore } from '../../store/useNavigationStore';
import { useRouteStore } from '../../store/useRouteStore';
import { ONBOARDING_DONE_KEY } from '../Onboarding/OnboardingPage.styles';
import * as S from './StartPage.styles';

interface StartPageProps {
  logoWidth?: number | string;
  logoHeight?: number | string;
  autoRedirectMs?: number;
}

function hasCompletedOnboarding(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_DONE_KEY) === 'true';
  } catch {
    return true;
  }
}

function StartPage({
  logoWidth = 196,
  logoHeight = 216,
  autoRedirectMs = 1500,
}: StartPageProps) {
  const navigate = useNavigate();
  const [, startTransition] = useTransition();

  const navStatus = useNavigationStore((state) => state.status);
  const destination = useRouteStore((state) => state.destination);
  const routesCount = useRouteStore((state) => state.routes.length);

  const hasActiveGuidance = Boolean(
    destination &&
      routesCount > 0 &&
      (navStatus === 'guiding' || navStatus === 'gps-lost' || navStatus === 'resting'),
  );

  const nextPath = hasActiveGuidance
    ? '/navigation'
    : hasCompletedOnboarding()
      ? '/main'
      : '/onboarding';

  const handleGoNext = useCallback(() => {
    startTransition(() => {
      navigate(nextPath, { replace: true });
    });
  }, [navigate, nextPath, startTransition]);

  useEffect(() => {
    if (hasActiveGuidance) {
      // 통화·앱 전환 후 앱을 다시 열었을 때 진행 중인 길 안내로 즉시 복귀
      void import('../Navigation/NavigationPage');
      handleGoNext();
      return;
    }
    if (nextPath === '/onboarding') {
      void import('../Onboarding/OnboardingPage');
    } else {
      void import('../Main/MainPage');
    }
  }, [handleGoNext, hasActiveGuidance, nextPath]);

  useEffect(() => {
    if (hasActiveGuidance || autoRedirectMs <= 0) return;
    const timer = window.setTimeout(() => {
      handleGoNext();
    }, autoRedirectMs);

    return () => window.clearTimeout(timer);
  }, [autoRedirectMs, handleGoNext, hasActiveGuidance]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleGoNext();
    }
  };

  return (
    <S.Container onClick={handleGoNext} onKeyDown={handleKeyDown} role="button" tabIndex={0}>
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
