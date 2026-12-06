/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { CustomEdgeScrollbar } from './components/CustomEdgeScrollbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SplashScreen } from './components/SplashScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TripProvider } from './context/TripContext';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { AccountPage } from './pages/AccountPage';
import { TripLayout } from './pages/TripLayout';
import {
  TripIndexRedirect,
  TripTransportPage,
  TripHotelsPage,
  TripAttractionsPage,
  TripWeatherPage,
  TripBudgetPage,
  TripItineraryPage,
  TripPackingPage,
  StandalonePackingPage,
} from './pages/TripPages';
import { StatsPage } from './pages/StatsPage';

const SPLASH_KEY = 'otter_splash_seen';

const AppShell: React.FC = () => {
  const { user, loading, isConfigured } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem(SPLASH_KEY);
    } catch {
      return true;
    }
  });

  const handleSplashComplete = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_KEY, '1');
    } catch {}
    setShowSplash(false);

    // After initial splash, guide signed-out visitors on home straight to Sign In
    if (
      isConfigured &&
      !loading &&
      !user &&
      (location.pathname === '/' || location.pathname === '/plan')
    ) {
      navigate('/login', { replace: true });
    }
  }, [isConfigured, loading, user, location.pathname, navigate]);

  return (
    <>
      {showSplash && <SplashScreen onComplete={handleSplashComplete} durationMs={5500} />}
      <CustomEdgeScrollbar />
      <Navbar />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/plan" element={<HomePage />} />
        <Route path="/login" element={<AuthPage initialMode="signin" />} />
        <Route path="/signup" element={<AuthPage initialMode="signup" />} />
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />

        <Route path="/trip" element={<TripLayout />}>
          <Route index element={<TripIndexRedirect />} />
          <Route path="transport" element={<TripTransportPage />} />
          <Route path="hotels" element={<TripHotelsPage />} />
          <Route path="attractions" element={<TripAttractionsPage />} />
          <Route path="weather" element={<TripWeatherPage />} />
          <Route path="budget" element={<TripBudgetPage />} />
          <Route path="itinerary" element={<TripItineraryPage />} />
          <Route path="packing" element={<TripPackingPage />} />
        </Route>

        <Route path="/packing" element={<StandalonePackingPage />} />
        <Route path="/monitoring" element={<StatsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <TripProvider>
          <AppShell />
        </TripProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
