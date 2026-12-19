import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import styled from 'styled-components';
import StartPage from './pages/Start/StartPage';

const OnboardingPage = lazy(() => import('./pages/Onboarding/OnboardingPage'));
const MainPage = lazy(() => import('./pages/Main/MainPage'));
const SearchPage = lazy(() => import('./pages/Search/SearchPage'));
const CameraPage = lazy(() => import('./pages/Camera/CameraPage'));
const RouteSelect = lazy(() => import('./pages/RouteSelect/RouteSelect'));
const NavigationPage = lazy(() => import('./pages/Navigation/NavigationPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const AppShell = styled.div`
  width: 100%;
  max-width: 480px;
  min-height: 100dvh;
  margin: 0 auto;
  background-color: var(--color-bg-surface);
  box-shadow: 0 0 0 1px rgba(13, 42, 82, 0.08);
`;

const RouteFallback = styled.main`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 100dvh;
  padding: 24px;
  font-size: var(--font-size-md);
  font-weight: 700;
  color: var(--color-text-brand);
  background-color: var(--color-bg-surface);
`;

function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Suspense fallback={<RouteFallback role="status">화면을 불러오고 있어요...</RouteFallback>}>
          <Routes>
            <Route path="/" element={<StartPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/main" element={<MainPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/search/:type" element={<SearchPage />} />
            <Route path="/camera" element={<CameraPage />} />
            <Route path="/route-select" element={<RouteSelect />} />
            <Route path="/navigation" element={<NavigationPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
