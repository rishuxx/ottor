import React, { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTrip } from '../context/TripContext';
import { useAuth } from '../context/AuthContext';
import { PlanMode } from '../types';
import { TripMap, MapLayerMode } from '../components/TripMap';
import { OtterLogo } from '../components/OtterLogo';
import { LoadingStepper } from '../components/LoadingStepper';
import { Toast } from '../components/Toast';
import {
  Navigation,
  Hotel,
  Landmark,
  CloudSun,
  Wallet,
  CalendarDays,
  Luggage,
  Search,
  Activity,
  User,
  LogIn,
  Bookmark,
  BookmarkCheck,
  Sparkles,
} from 'lucide-react';

export const TripLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    query,
    setQuery,
    isLoading,
    planResponse,
    submittedPlan,
    toastMessage,
    toastType,
    clearToast,
    focusedPlaceName,
    setFocusedPlaceName,
    focusedHotelName,
    setFocusedHotelName,
    submitPlan,
    resetTrip,
    isCurrentTripSaved,
    savingTrip,
    toggleSaveCurrentTrip,
  } = useTrip();

  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('transport');

  // Keep Mapbox layer synced to the active route page
  useEffect(() => {
    if (location.pathname.includes('/trip/attractions')) {
      setMapLayerMode('attractions');
    } else if (location.pathname.includes('/trip/hotels')) {
      setMapLayerMode('hotels');
    } else if (location.pathname.includes('/trip/transport')) {
      setMapLayerMode('transport');
      setFocusedPlaceName(null);
    }
  }, [location.pathname, setFocusedPlaceName]);

  if (!planResponse || !submittedPlan) {
    return <Navigate to="/" replace />;
  }

  const navItems = [
    planResponse.transport && {
      to: '/trip/transport',
      label: 'Transport',
      icon: Navigation,
    },
    planResponse.hotels && {
      to: '/trip/hotels',
      label: 'Hotels',
      icon: Hotel,
    },
    planResponse.activities && {
      to: '/trip/attractions',
      label: 'Attractions',
      icon: Landmark,
    },
    planResponse.weather && {
      to: '/trip/weather',
      label: 'Weather',
      icon: CloudSun,
    },
    planResponse.budget && {
      to: '/trip/budget',
      label: 'Budget',
      icon: Wallet,
    },
    planResponse.itinerary && {
      to: '/trip/itinerary',
      label: 'Itinerary',
      icon: CalendarDays,
    },
    {
      to: '/trip/packing',
      label: 'Packing',
      icon: Luggage,
    },
  ].filter(Boolean) as Array<{
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#2E1065] selection:bg-[#7C3AED] selection:text-white">
      {/* Sticky Pure White Header with Search & Page Route Tabs */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#EDE9FE] px-4 sm:px-6 py-3 no-print">
        <div className="max-w-[1831px] mx-auto flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={resetTrip}
              aria-label="Otter Home"
              className="flex items-center group cursor-pointer shrink-0"
            >
              <OtterLogo className="h-7 sm:h-8 w-auto text-[#2E1065] transition-transform group-hover:scale-105" />
            </button>

            <form
              onSubmit={(e) => submitPlan(e, undefined, 'full_trip')}
              className="flex-1 max-w-2xl flex items-center gap-2 bg-[#FAF8FF] border border-[#DDD6FE] focus-within:border-[#7C3AED] rounded-full px-3.5 py-1.5"
            >
              <Search className="w-4 h-4 text-[#7C3AED] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search full trip: e.g. Delhi to Shimla 3 days..."
                className="flex-1 bg-transparent text-sm text-[#0F172A] placeholder-[#94A3B8] focus:outline-none min-w-0 px-1"
              />
              <button
                type="submit"
                disabled={isLoading || !query.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <span>{isLoading ? 'Planning...' : 'Search'}</span>
              </button>
            </form>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleSaveCurrentTrip}
                disabled={savingTrip}
                title={user ? (isCurrentTripSaved ? 'Remove from Saved Trips' : 'Save this trip to your account') : 'Sign in to save trips'}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                  isCurrentTripSaved
                    ? 'bg-[#EEF7FF] border-[#0284C7] text-[#0284C7]'
                    : 'bg-white border-[#E2E8F0] hover:border-[#0284C7] text-[#0F172A]'
                }`}
              >
                {isCurrentTripSaved ? (
                  <BookmarkCheck className="w-3.5 h-3.5 text-[#0284C7]" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5 text-[#0284C7]" />
                )}
                <span>{savingTrip ? 'Saving...' : isCurrentTripSaved ? 'Saved' : 'Save Trip'}</span>
              </button>
              <Link
                to="/monitoring"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E2E8F0] hover:border-[#0284C7] text-xs text-[#0F172A] transition-colors"
              >
                <Activity className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Monitoring</span>
              </Link>
              {user ? (
                <Link
                  to="/account"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E2E8F0] hover:border-[#0284C7] text-xs text-[#0F172A] transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span className="max-w-[110px] truncate">{user.email}</span>
                </Link>
              ) : (
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-xs text-white transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign in</span>
                </Link>
              )}
            </div>
          </div>

          {/* Dedicated Page Route Tabs + Travel Memory Personalization Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <nav className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors border ${
                      isActive
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#0F172A] hover:border-[#CBD5E1]'
                    }`
                  }
                >
                  <item.icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>

            {planResponse.memory_applied && planResponse.memory_applied.length > 0 && (
              <Link
                to="/account"
                title="Click to manage your Travel Memory"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[11px] font-medium text-[#5B21B6] hover:bg-[#EDE9FE] transition-colors"
              >
                <Sparkles className="w-3 h-3 text-[#7C3AED] shrink-0" />
                <span>Memory applied: {planResponse.memory_applied.join(' · ')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <main className="flex-1 w-full max-w-[1831px] mx-auto px-3 sm:px-6 py-5 flex gap-4 lg:gap-5 items-start bg-white print-area">
        {/* Left Vertical Route Icon Rail (Rome2Rio style) */}
        <aside className="hidden lg:flex flex-col items-center gap-2 w-12 shrink-0 sticky top-28 pt-1 no-print">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={item.label}
              className={({ isActive }) =>
                `w-10 h-10 rounded-xl border flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm'
                    : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#0284C7] hover:border-[#0284C7]/40'
                }`
              }
            >
              <item.icon className="w-4 h-4" />
            </NavLink>
          ))}
        </aside>

        {/* Split-Screen Content: Active Route Page (Left) + Sticky Interactive Map (Right) */}
        <div className="flex-1 min-w-0 flex flex-col-reverse lg:flex-row gap-5 items-start">
          <div className="w-full lg:w-[54%] min-w-0">
            {isLoading ? (
              <LoadingStepper />
            ) : (
              <Outlet />
            )}
          </div>

          <div className="w-full lg:w-[46%] h-[380px] sm:h-[440px] lg:h-[calc(100vh-8.5rem)] lg:sticky lg:top-28 shrink-0 no-print">
            <TripMap
              trip={planResponse.trip}
              transport={planResponse.transport}
              selectedTransportName={planResponse.selected_transport}
              activities={planResponse.activities}
              hotels={planResponse.hotels}
              layerMode={mapLayerMode}
              onLayerModeChange={(next) => {
                setMapLayerMode(next);
                if (next === 'attractions' && planResponse.activities) {
                  navigate('/trip/attractions');
                } else if (next === 'hotels' && planResponse.hotels) {
                  navigate('/trip/hotels');
                } else if (next === 'transport' && planResponse.transport) {
                  setFocusedPlaceName(null);
                  navigate('/trip/transport');
                }
              }}
              focusedPlaceName={focusedPlaceName}
              onSelectPlace={(name) => {
                setFocusedPlaceName(name);
                if (!location.pathname.includes('/trip/attractions')) {
                  navigate('/trip/attractions');
                }
              }}
              focusedHotelName={focusedHotelName}
              onSelectHotel={(name) => {
                setFocusedHotelName(name);
                if (!location.pathname.includes('/trip/hotels')) {
                  navigate('/trip/hotels');
                }
              }}
            />
          </div>
        </div>
      </main>

      {toastMessage && (
        <Toast message={toastMessage} type={toastType} onClose={clearToast} />
      )}
    </div>
  );
};
