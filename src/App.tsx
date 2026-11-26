import { BrowserRouter, Route, Routes } from 'react-router-dom';
import styled from 'styled-components';
import StartPage from './pages/Start/StartPage';
import MainPage from './pages/Main/MainPage';
import SearchPage from './pages/Search/SearchPage';
import CameraPage from './pages/Camera/CameraPage';
import RouteSelect from './pages/RouteSelect/RouteSelect';
import NavigationPage from './pages/Navigation/NavigationPage';
import NotFoundPage from './pages/NotFoundPage';

const AppShell = styled.div`
  width: 100%;
  max-width: 480px;
  min-height: 100dvh;
  margin: 0 auto;
  background-color: #ffffff;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.08);
`;

function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<StartPage />} />
          <Route path="/main" element={<MainPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/search/:type" element={<SearchPage />} />
          <Route path="/camera" element={<CameraPage />} />
          <Route path="/route-select" element={<RouteSelect />} />
          <Route path="/navigation" element={<NavigationPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;