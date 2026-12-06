import React from 'react';
import { Link } from 'react-router-dom';
import { Hero } from '../components/Hero';
import { LoadingStepper } from '../components/LoadingStepper';
import { ClarifyCard } from '../components/ClarifyCard';
import { Toast } from '../components/Toast';
import { TravelBackgroundSlideshow } from '../components/TravelBackgroundSlideshow';
import { useTrip } from '../context/TripContext';
import { ArrowRight, MapPin } from 'lucide-react';

export const HomePage: React.FC = () => {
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
  } = useTrip();

  const hasPreviousTrip = Boolean(planResponse && submittedPlan && !planResponse.needs_clarification);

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

        {hasPreviousTrip && !isLoading && planResponse && submittedPlan && (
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
                  <p className="text-sm text-[#0F172A]">
                    {planResponse.trip.origin
                      ? `${planResponse.trip.origin} -> ${planResponse.trip.destination}`
                      : planResponse.trip.destination}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-[#0284C7] group-hover:translate-x-0.5 transition-transform">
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
