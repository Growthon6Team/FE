import { useCallback, useState, useTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShelterCommaIcon } from '../../components/common/BrandIcons';
import Button from '../../components/common/Button';
import * as S from './OnboardingPage.styles';

interface OnboardingSlide {
  id: number;
  title: string;
  description: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 0,
    title: '계단 없는 길로 안내해요',
    description: '계단이 적은 길부터 먼저 보여드려요',
  },
  {
    id: 1,
    title: '쉴 곳을 알려드려요',
    description: '쉼터 50m 앞에 오면 알려드려요',
  },
  {
    id: 2,
    title: '사진으로도 입력해요',
    description: '종이에 적힌 주소를 찍으면 읽어드려요',
  },
];

function RouteIllustration() {
  return (
    <svg
      width="100%"
      height="210"
      viewBox="0 0 300 210"
      fill="none"
      aria-label="현재 위치에서 목적지까지 계단 없는 경로 안내 예시"
    >
      <path
        d="M54 148V126H198V56H212"
        stroke="#1B7A3E"
        strokeWidth="9"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      {/* 현재 위치 마커 */}
      <circle cx="54" cy="150" r="11" fill="#194B8B" stroke="#FFFFFF" strokeWidth="3.5" />
      <text x="64" y="137" fill="#111111" fontSize="15" fontWeight="800">
        현재 위치
      </text>

      {/* 목적지 핀 마커 */}
      <g transform="translate(212, 38)">
        <rect x="0" y="0" width="28" height="28" rx="6" fill="#EEF4FC" />
        <path
          d="M14 4C9.58 4 6 7.58 6 12C6 17.25 14 24 14 24C14 24 22 17.25 22 12C22 7.58 18.42 4 14 4Z"
          stroke="#194B8B"
          strokeWidth="2.2"
          fill="#FFFFFF"
        />
        <circle cx="14" cy="11.5" r="3" stroke="#194B8B" strokeWidth="2" />
      </g>
      <text x="234" y="34" fill="#111111" fontSize="15" fontWeight="800">
        목적지
      </text>
    </svg>
  );
}

function OnboardingPage() {
  const navigate = useNavigate();
  const [, startTransition] = useTransition();
  const [step, setStep] = useState(0);

  const finishOnboarding = useCallback(() => {
    try {
      window.localStorage.setItem(S.ONBOARDING_DONE_KEY, 'true');
    } catch {
      // 스토리지 비활성 환경 무시
    }
    startTransition(() => {
      navigate('/main', { replace: true });
    });
  }, [navigate, startTransition]);

  const handleNext = () => {
    if (step < SLIDES.length - 1) {
      setStep((prev) => prev + 1);
      return;
    }
    finishOnboarding();
  };

  const handlePrev = () => {
    if (step > 0) {
      setStep((prev) => prev - 1);
    }
  };

  const current = SLIDES[step];

  return (
    <S.Container>
      <S.TopBar>
        {step > 0 ? (
          <S.TopNavButton type="button" onClick={handlePrev}>
            이전
          </S.TopNavButton>
        ) : (
          <S.TopSpacer />
        )}

        {step < SLIDES.length - 1 ? (
          <S.TopNavButton type="button" onClick={finishOnboarding}>
            건너뛰기
          </S.TopNavButton>
        ) : (
          <S.TopSpacer />
        )}
      </S.TopBar>

      <S.IllustrationCard aria-live="polite">
        {step === 0 && <RouteIllustration />}
        {step === 1 && (
          <>
            <ShelterCommaIcon size={114} withBorder={false} />
            <S.ShelterCaption>야외 벤치 · 50m</S.ShelterCaption>
          </>
        )}
        {step === 2 && (
          <>
            <S.CameraPreviewFrame>
              <S.CameraFrameLabel>목적지</S.CameraFrameLabel>
            </S.CameraPreviewFrame>
            <S.CameraFrameSub>글자가 잘 보이게 맞춰 주세요</S.CameraFrameSub>
          </>
        )}
      </S.IllustrationCard>

      <S.StepIndicator aria-label={`안내 ${step + 1}단계 / 총 ${SLIDES.length}단계`}>
        {SLIDES.map((slide) => (
          <S.StepBar key={slide.id} $active={slide.id <= step} />
        ))}
      </S.StepIndicator>

      <S.CopyBlock>
        <S.Title>{current.title}</S.Title>
        <S.Description>{current.description}</S.Description>
      </S.CopyBlock>

      <S.BottomActions>
        <Button variant="primary" fullWidth onClick={handleNext}>
          {step < SLIDES.length - 1 ? '다음' : '시작하기'}
        </Button>
      </S.BottomActions>
    </S.Container>
  );
}

export default OnboardingPage;
