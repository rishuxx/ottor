/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { OtterLogo } from './OtterLogo';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import { PlanMode } from '../types';
import {
  Menu,
  X,
  Search,
  Route,
  Activity,
  User,
  LogIn,
  LogOut,
  ChevronDown,
  Compass,
  Train,
  Hotel,
  CloudSun,
  Landmark,
  Wallet,
} from 'lucide-react';

const PLAN_MODES: {
  value: PlanMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: 'full_trip', label: 'Full Trip', icon: Compass },
  { value: 'transport', label: 'Transport', icon: Train },
  { value: 'hotels', label: 'Hotels', icon: Hotel },
  { value: 'weather', label: 'Weather', icon: CloudSun },
  { value: 'activities', label: 'Attractions', icon: Landmark },
  { value: 'budget', label: 'Budget', icon: Wallet },
];

export const Navbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { user, signOut } = useAuth();
  const {
    mode,
    setMode,
    query,
    isLoading,
    planResponse,
    submittedPlan,
    getDefaultRouteForPlan,
  } = useTrip();

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  // Inside /trip/*, TripLayout renders the dedicated search & trip subpage bar
  if (location.pathname.startsWith('/trip')) {
    return null;
  }

  const isOnHome = location.pathname === '/' || location.pathname === '/plan';
  const hasTrip = Boolean(planResponse && submittedPlan && !planResponse.needs_clarification);
  const tripUrl =
    hasTrip && planResponse && submittedPlan
      ? getDefaultRouteForPlan(submittedPlan.mode, planResponse)
      : '/';

  const userInitial = (
    (user?.user_metadata?.full_name as string | undefined)?.[0] ||
    user?.email?.[0] ||
    'O'
  ).toUpperCase();

  const MODE_TO_ROUTE: Record<PlanMode, string> = {
    full_trip: '/trip/transport',
    transport: '/trip/transport',
    hotels: '/trip/hotels',
    weather: '/trip/weather',
    activities: '/trip/attractions',
    budget: '/trip/budget',
  };

  const handleModeClick = (nextMode: PlanMode) => {
    setMode(nextMode);
    if (hasTrip && (!query.trim() || query.trim() === submittedPlan?.query?.trim())) {
      navigate(MODE_TO_ROUTE[nextMode]);
    } else if (!isOnHome) {
      navigate('/');
    }
    setMobileMenuOpen(false);
  };

  return (
    <div className="sticky top-3 left-0 right-0 z-50 h-0 overflow-visible px-3 sm:px-6 pointer-events-none">
      <header className="w-full md:w-fit max-w-full mx-auto pointer-events-auto">
        <div className="rounded-full bg-white/95 backdrop-blur-md border border-[#DDD6FE] shadow-[0_8px_30px_rgba(46,16,101,0.12)] px-2.5 sm:px-3.5 py-1.5 flex items-center justify-between md:justify-center gap-2">
          {/* Left: Logo + Search Circle */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/"
              aria-label="Otter Home"
              className="flex items-center pr-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded-full"
            >
              <OtterLogo className="h-7 sm:h-8 w-auto text-[#0F172A] transition-transform hover:scale-105 duration-200" />
            </Link>

            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Search trips"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] hover:border-[#CBD5E1] flex items-center justify-center text-[#0F172A] transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* Center: Home + Mode Tabs + Monitoring (visible on md+ and scrollable horizontally on narrower screens) */}
          <nav className="hidden md:flex min-w-0 items-center gap-0.5 overflow-x-auto no-scrollbar px-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-full text-xs lg:text-sm transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#E2E8F0]/80 text-[#0F172A] font-semibold'
                    : 'text-[#334155] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`
              }
            >
              Home
            </NavLink>

            <span className="h-4 w-px bg-[#E2E8F0] mx-0.5 lg:mx-1 shrink-0" aria-hidden="true" />

            {PLAN_MODES.map((item) => {
              const active = isOnHome && mode === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleModeClick(item.value)}
                  className={`inline-flex items-center gap-1 px-2 lg:px-2.5 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-[#EDE9FE] text-[#6D28D9] font-semibold border border-[#DDD6FE]'
                      : 'text-[#5B4B7A] hover:text-[#6D28D9] hover:bg-[#F5F3FF]'
                  }`}
                >
                  <item.icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <span className="h-4 w-px bg-[#E2E8F0] mx-0.5 lg:mx-1 shrink-0" aria-hidden="true" />

            <NavLink
              to="/packing"
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-full text-xs lg:text-sm transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#EDE9FE] text-[#4C1D95] font-semibold'
                    : 'text-[#4C1D95]/80 hover:text-[#2E1065] hover:bg-[#F5F3FF]'
                }`
              }
            >
              Packing
            </NavLink>

            <NavLink
              to="/monitoring"
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-full text-xs lg:text-sm transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#EDE9FE] text-[#4C1D95] font-semibold'
                    : 'text-[#4C1D95]/80 hover:text-[#2E1065] hover:bg-[#F5F3FF]'
                }`
              }
            >
              Monitoring
            </NavLink>
          </nav>

          {/* Right: Active Trip Badge + Profile / Sign In Pill */}
          <div className="flex items-center gap-2 shrink-0">
            {hasTrip && (
              <Link
                to={tripUrl}
                title="Open current trip"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-[#0F172A] hover:bg-[#F8FAFC] transition-colors"
              >
                <Route className="w-4 h-4 text-[#0284C7]" />
                <span className="font-semibold">1</span>
              </Link>
            )}

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full bg-[#0F172A] text-white text-xs flex items-center justify-center">
                    {userInitial}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#475569]" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl p-1.5 z-50">
                    <div className="px-3 py-2 border-b border-[#F1F5F9]">
                      <p className="text-xs font-semibold text-[#0F172A] truncate">
                        {(user.user_metadata?.full_name as string | undefined) || 'Traveler'}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/account"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#0F172A] hover:bg-[#F8FAFC] mt-1"
                    >
                      <User className="w-3.5 h-3.5 text-[#0284C7]" />
                      <span>Account</span>
                    </Link>
                    <Link
                      to="/monitoring"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <Activity className="w-3.5 h-3.5 text-[#0284C7]" />
                      <span>Monitoring</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        signOut();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                state={{ from: location }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#DDD6FE] bg-[#FAF8FF] hover:bg-[#8B5CF6] hover:text-white hover:border-[#8B5CF6] text-xs font-medium text-[#6D28D9] transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="md:hidden p-2 rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-2 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl p-2.5 flex flex-col gap-1">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-2 rounded-xl text-sm text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Home
            </Link>
            <div className="grid grid-cols-2 gap-1 py-1">
              {PLAN_MODES.map((item) => {
                const active = isOnHome && mode === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleModeClick(item.value)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-left cursor-pointer ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-[#F8FAFC] text-[#334155] hover:text-[#0F172A]'
                    }`}
                  >
                    <item.icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            {hasTrip && (
              <Link
                to={tripUrl}
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2 rounded-xl text-sm text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Current Trip
              </Link>
            )}
            <Link
              to="/monitoring"
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-2 rounded-xl text-sm text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Monitoring
            </Link>
            <Link
              to={user ? '/account' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-2 rounded-xl text-sm text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              {user ? user.email || 'Account' : 'Sign in'}
            </Link>
          </div>
        )}
      </header>
    </div>
  );
};
