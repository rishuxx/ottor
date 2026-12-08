import React from 'react';
import { Link } from 'react-router-dom';
import { Hero } from '../components/Hero';
import { LoadingStepper } from '../components/LoadingStepper';
import { ClarifyCard } from '../components/ClarifyCard';
import { Toast } from '../components/Toast';
import { TravelBackgroundSlideshow } from '../components/TravelBackgroundSlideshow';
import { useTrip } from '../context/TripContext';
import { useAuth } from '../context/AuthContext';
import { PlanMode } from '../types';
import {
  ArrowRight,
  Bookmark,
  Brain,
  Clock,
  MapPin,
  RotateCw,
} from 'lucide-react';

function formatRelativeDate(iso?: string | null): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const {
    health,
    mode,
    setMode,
    query,
    setQuery,
    isLoading,
    planResponse,
    submittedPlan,
    toastMessage,
    toastType,
    clearToast,
    submitPlan,
    clarifySubmit,
    getDefaultRouteForPlan,
    userMemory,
    savedTrips,
    lastTripSearch,
    openSavedTrip,
    openLoadedTrip,
  } = useTrip();

  const hasSessionTrip = Boolean(planResponse && submittedPlan && !planResponse.needs_clarification);
  const memorySummaryParts: string[] = [];
  if (userMemory?.auto_apply) {
    if (userMemory.home_city) memorySummaryParts.push(`From ${userMemory.home_city}`);
    if (userMemory.travel_style) memorySummaryParts.push(`${userMemory.travel_style} style`);
    if (userMemory.favorite_interests?.length) {
      memorySummaryParts.push(userMemory.favorite_interests.slice(0, 2).join(', '));
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col justify-center bg-[#120B24] text-white overflow-hidden">
      <TravelBackgroundSlideshow />

      <div className="relative z-10 flex-1 flex flex-col justify-center">
        <Hero
          health={health}
          mode={mode}
          onSelectMode={setMode}
          query={query}
          onQueryChange={setQuery}
          onSubmit={submitPlan}
          isLoading={isLoading}
        />

        {isLoading && (
          <div className="w-full px-4 sm:px-8 pb-12">
            <LoadingStepper />
          </div>
        )}

        {planResponse?.needs_clarification && planResponse.question && !isLoading && (
          <div className="w-full px-4 sm:px-8 pb-12">
            <ClarifyCard
              question={planResponse.question}
              onSubmitAnswer={clarifySubmit}
              loading={isLoading}
            />
          </div>
        )}

        {/* Per-User Quick Panel: Last Trip Search, Saved Trips & Travel Memory */}
        {!isLoading && user && (lastTripSearch || savedTrips.length > 0 || memorySummaryParts.length > 0) && (
          <div className="max-w-3xl w-full mx-auto px-4 pb-10 space-y-3">
            {/* Last Trip Search Card (persisted per user) */}
            {lastTripSearch && (
              <div className="p-4 rounded-2xl bg-white/95 backdrop-blur-xl border border-white/80 shadow-2xl shadow-slate-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#0284C7] shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-[#0284C7] uppercase tracking-wider">
                        Last Trip Search
                      </span>
                      {lastTripSearch.searched_at && (
                        <span className="text-[11px] text-[#64748B]">
                          · {formatRelativeDate(lastTripSearch.searched_at)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {lastTripSearch.origin && lastTripSearch.destination
                        ? `${lastTripSearch.origin} → ${lastTripSearch.destination}${lastTripSearch.days ? ` (${lastTripSearch.days}d)` : ''}`
                        : lastTripSearch.destination || lastTripSearch.query}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      &ldquo;{lastTripSearch.query}&rdquo;
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(lastTripSearch.query);
                      submitPlan(undefined, lastTripSearch.query, (lastTripSearch.mode as PlanMode) || 'full_trip');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[#CBD5E1] hover:border-[#0284C7] text-xs font-semibold text-[#334155] hover:text-[#0284C7] transition-colors cursor-pointer"
                    title="Run a fresh search with this query"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Re-run</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openLoadedTrip(
                        lastTripSearch.plan,
                        lastTripSearch.query,
                        (lastTripSearch.mode as PlanMode) || 'full_trip'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>Resume Trip</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Saved Trips + Travel Memory Quick Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2">
                {savedTrips.slice(0, 3).map((trip) => (
                  <button
                    key={trip.id}
                    type="button"
                    onClick={() => openSavedTrip(trip.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white text-[#0F172A] text-xs font-medium shadow-md border border-white/80 hover:border-[#38BDF8] transition-all cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3 text-[#0284C7]" />
                    <span className="max-w-[160px] truncate">{trip.title}</span>
                  </button>
                ))}
                {savedTrips.length > 3 && (
                  <Link
                    to="/account"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md text-white text-xs font-medium transition-colors"
                  >
                    +{savedTrips.length - 3} saved
                  </Link>
                )}
              </div>

              <Link
                to="/account"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white text-xs transition-colors"
              >
                <Brain className="w-3.5 h-3.5 text-[#7DD3FC]" />
                <span>
                  {memorySummaryParts.length > 0
                    ? `Memory: ${memorySummaryParts.join(' · ')}`
                    : 'Manage Travel Memory & Saved Trips'}
                </span>
              </Link>
            </div>
          </div>
        )}

        {/* Fallback Session Card for Guests (or Signed-in user with no DB history yet) */}
        {hasSessionTrip && !isLoading && (!user || !lastTripSearch) && planResponse && submittedPlan && (
          <div className="max-w-2xl w-full mx-auto px-4 pb-8">
            <Link
              to={getDefaultRouteForPlan(submittedPlan.mode, planResponse)}
              className="flex items-center justify-between p-4 rounded-2xl bg-white/95 backdrop-blur-xl border border-white/80 hover:border-[#38BDF8] shadow-2xl shadow-slate-950/25 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-[#EFF6FF] border border-[#E2E8F0] text-[#0284C7]">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs text-[#64748B] uppercase tracking-wider">Recent Trip Loaded</p>
                  <p className="text-sm text-[#0F172A] font-semibold">
                    {planResponse.trip.origin
                      ? `${planResponse.trip.origin} → ${planResponse.trip.destination}`
                      : planResponse.trip.destination}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] group-hover:translate-x-0.5 transition-transform">
                Open Trip Pages <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
        )}
      </div>

      {toastMessage && (
        <Toast message={toastMessage} type={toastType} onClose={clearToast} />
      )}
    </div>
  );
};
