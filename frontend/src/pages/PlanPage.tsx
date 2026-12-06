/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { HealthResponse, PlanMode, PlanResponse } from '../types';
import { getHealth, postPlan, postReplan } from '../api';
import { Hero } from '../components/Hero';
import { LoadingStepper } from '../components/LoadingStepper';
import { ClarifyCard } from '../components/ClarifyCard';
import { TripSummary } from '../components/TripSummary';
import { TransportGrid } from '../components/TransportGrid';
import { HotelCard } from '../components/HotelCard';
import { WeatherStrip } from '../components/WeatherStrip';
import { Attractions } from '../components/Attractions';
import { BudgetBar } from '../components/BudgetBar';
import { Itinerary } from '../components/Itinerary';
import { Toast } from '../components/Toast';
import { TripMap, MapLayerMode } from '../components/TripMap';
import { OtterLogo } from '../components/OtterLogo';
import {
  Navigation,
  Hotel,
  Landmark,
  CloudSun,
  Wallet,
  CalendarDays,
  Search,
  Activity,
} from 'lucide-react';

export const PlanPage: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [mode, setMode] = useState<PlanMode>('full_trip');
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [planResponse, setPlanResponse] = useState<PlanResponse | null>(null);
  const [submittedPlan, setSubmittedPlan] = useState<{ mode: PlanMode; query: string } | null>(null);
  const [replanPendingName, setReplanPendingName] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'error' | 'success' | 'info'>('error');
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('transport');
  const [focusedPlaceName, setFocusedPlaceName] = useState<string | null>(null);

  const resultsRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef<HTMLDivElement>(null);

  // Poll Health on load and every 30s
  useEffect(() => {
    let mounted = true;

    const fetchHealth = async () => {
      try {
        const data = await getHealth();
        if (mounted) {
          setHealth(data);
          if (data.status !== 'ok') {
            setToastType('error');
            setToastMessage('Backend service is currently unreachable (offline).');
          }
        }
      } catch (err) {
        if (mounted) {
          setHealth({
            status: 'offline',
            redis: false,
            plan_storage: 'Local Fallback',
            model: 'openai/gpt-oss-20b',
          });
          setToastType('error');
          setToastMessage('Backend service is currently unreachable (offline).');
        }
      }
    };

    fetchHealth();
    const interval = setInterval(fetchHealth, 30000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  // Submit Plan
  const handleSubmit = async (e?: React.FormEvent, customQuery?: string, submittedMode = mode) => {
    if (e) e.preventDefault();
    const queryToSend = customQuery ?? query;
    if (!queryToSend.trim() || isLoading) return;

    setIsLoading(true);
    setToastMessage(null);

    // Smooth scroll down to loading stepper so user sees the progress immediately
    setTimeout(() => {
      loadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);

    try {
      const response = await postPlan({
        mode: submittedMode,
        query: queryToSend,
      });

      setSubmittedPlan({ mode: submittedMode, query: queryToSend });
      setPlanResponse(response);
      setFocusedPlaceName(null);
      if (submittedMode === 'activities' || (!response.transport && response.activities)) {
        setMapLayerMode('attractions');
      } else if (submittedMode === 'hotels' || (!response.transport && response.hotels)) {
        setMapLayerMode('hotels');
      } else {
        setMapLayerMode('transport');
      }

      // If results are available and not asking for clarification, scroll down
      if (!response.needs_clarification) {
        setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 150);
      }
    } catch (err: any) {
      setToastType('error');
      setToastMessage(
        err?.message || 'Could not generate itinerary. Please try again or refine your query.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Clarification Answer Submission
  const handleClarifySubmit = (answer: string) => {
    if (!submittedPlan) return;
    const enrichedQuery = `${submittedPlan.query}. ${answer}`;
    setMode(submittedPlan.mode);
    setQuery(enrichedQuery);
    handleSubmit(undefined, enrichedQuery, submittedPlan.mode);
  };

  // Replan transport choice
  const handleSelectTransport = async (transportName: string) => {
    if (!planResponse || replanPendingName) return;

    setReplanPendingName(transportName);

    try {
      const updated = await postReplan({
        thread_id: planResponse.thread_id,
        selected_transport: transportName,
      });

      setPlanResponse((prev) => {
        if (prev?.thread_id !== planResponse.thread_id) return prev;
        return {
          ...prev,
          selected_transport: updated.selected_transport,
          budget: updated.budget,
          itinerary: updated.itinerary,
        };
      });

      setToastType('success');
      setToastMessage(`Updated plan budget & schedule for ${transportName}`);
    } catch (err: any) {
      setToastType('error');
      setToastMessage(
        err?.message || 'Failed to update transport. Backend could be momentarily busy.'
      );
    } finally {
      setReplanPendingName(null);
    }
  };

  const handlePlanAnother = () => {
    setPlanResponse(null);
    setSubmittedPlan(null);
    setFocusedPlaceName(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (id: string, layer?: MapLayerMode) => {
    if (layer) setMapLayerMode(layer);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFocusPlace = (placeName: string) => {
    setMapLayerMode('attractions');
    setFocusedPlaceName(placeName);
  };

  const showSplitWorkspace = Boolean(planResponse && submittedPlan && !planResponse.needs_clarification && !isLoading);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F8FC] selection:bg-[#0284C7] selection:text-white">
      {/* Dark Cinematic Hero Zone (hidden once split results workspace is active) */}
      {!showSplitWorkspace && (
        <div className="relative">
          <Hero
            health={health}
            mode={mode}
            onSelectMode={setMode}
            query={query}
            onQueryChange={setQuery}
            onSubmit={handleSubmit}
            isLoading={isLoading}
          />

          {/* Loading Stepper Panel overlay */}
          {isLoading && (
            <div ref={loadingRef} className="w-full px-4 sm:px-8 pt-10 sm:pt-16 md:pt-20 pb-16 relative z-20">
              <LoadingStepper />
            </div>
          )}

          {/* Clarification Inline Card */}
          {planResponse?.needs_clarification && planResponse.question && !isLoading && (
            <div className="w-full px-4 sm:px-8 pt-10 sm:pt-16 md:pt-20 pb-16 relative z-20">
              <ClarifyCard
                question={planResponse.question}
                onSubmitAnswer={handleClarifySubmit}
                loading={isLoading}
              />
            </div>
          )}
        </div>
      )}

      {/* Rome2Rio-style Sticky Search Bar + Split-Screen Map Results Workspace */}
      {showSplitWorkspace && planResponse && submittedPlan && (
        <>
          <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#D5E3F0] px-4 sm:px-6 py-3 shadow-sm no-print">
            <div className="max-w-[1831px] mx-auto flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handlePlanAnother}
                className="flex items-center gap-2 group cursor-pointer shrink-0"
              >
                <OtterLogo className="w-7 h-7" />
                <span className="font-display font-extrabold text-xl text-[#0F2747] tracking-tight">
                  otter
                </span>
              </button>

              <form
                onSubmit={(e) => handleSubmit(e)}
                className="flex-1 max-w-2xl flex items-center gap-2 bg-[#F4F8FC] border border-[#D5E3F0] focus-within:border-[#0284C7] rounded-full px-3 py-1.5"
              >
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PlanMode)}
                  className="bg-transparent text-xs font-bold text-[#0F2747] pr-2 border-r border-[#D5E3F0] focus:outline-none cursor-pointer"
                >
                  <option value="full_trip">Full Trip</option>
                  <option value="transport">Transport</option>
                  <option value="hotels">Hotels</option>
                  <option value="activities">Attractions</option>
                  <option value="weather">Weather</option>
                  <option value="budget">Budget</option>
                </select>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Try: Delhi to Shimla 3 days..."
                  className="flex-1 bg-transparent text-sm text-[#0F2747] placeholder-[#64748B] focus:outline-none min-w-0 px-1"
                />
                <button
                  type="submit"
                  disabled={isLoading || !query.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#075985] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>
              </form>

              <Link
                to="/monitoring"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D5E3F0] hover:border-[#0284C7] text-xs font-bold text-[#0F2747] transition-colors shrink-0"
              >
                <Activity className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>Monitoring</span>
              </Link>
            </div>
          </header>

          <main
            ref={resultsRef}
            className="flex-1 w-full max-w-[1831px] mx-auto px-3 sm:px-6 py-5 flex gap-4 lg:gap-5 items-start print-area"
          >
            {/* Left Vertical Section Rail (Rome2Rio style) */}
            <aside className="hidden lg:flex flex-col items-center gap-2 w-12 shrink-0 sticky top-20 pt-1 no-print">
              {planResponse.transport && (
                <button
                  type="button"
                  title="Transport"
                  onClick={() => scrollToSection('transport', 'transport')}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    mapLayerMode === 'transport'
                      ? 'bg-[#0F2747] text-white border-[#0F2747] shadow-md'
                      : 'bg-white text-[#64748B] border-[#D5E3F0] hover:text-[#0284C7]'
                  }`}
                >
                  <Navigation className="w-4 h-4" />
                </button>
              )}
              {planResponse.hotels && (
                <button
                  type="button"
                  title="Hotels"
                  onClick={() => scrollToSection('hotels', 'hotels')}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    mapLayerMode === 'hotels'
                      ? 'bg-[#0F2747] text-white border-[#0F2747] shadow-md'
                      : 'bg-white text-[#64748B] border-[#D5E3F0] hover:text-[#0284C7]'
                  }`}
                >
                  <Hotel className="w-4 h-4" />
                </button>
              )}
              {planResponse.activities && (
                <button
                  type="button"
                  title="Things to do & Map Pins"
                  onClick={() => scrollToSection('attractions', 'attractions')}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    mapLayerMode === 'attractions'
                      ? 'bg-[#0F2747] text-white border-[#0F2747] shadow-md'
                      : 'bg-white text-[#64748B] border-[#D5E3F0] hover:text-[#0284C7]'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                </button>
              )}
              {planResponse.weather && (
                <button
                  type="button"
                  title="Weather"
                  onClick={() => scrollToSection('weather')}
                  className="w-10 h-10 rounded-xl border bg-white text-[#64748B] border-[#D5E3F0] hover:text-[#0284C7] flex items-center justify-center transition-all cursor-pointer"
                >
                  <CloudSun className="w-4 h-4" />
                </button>
              )}
              {planResponse.budget && (
                <button
                  type="button"
                  title="Budget"
                  onClick={() => scrollToSection('budget')}
                  className="w-10 h-10 rounded-xl border bg-white text-[#64748B] border-[#D5E3F0] hover:text-[#0284C7] flex items-center justify-center transition-all cursor-pointer"
                >
                  <Wallet className="w-4 h-4" />
                </button>
              )}
              {planResponse.itinerary && (
                <button
                  type="button"
                  title="Itinerary"
                  onClick={() => scrollToSection('itinerary')}
                  className="w-10 h-10 rounded-xl border bg-white text-[#64748B] border-[#D5E3F0] hover:text-[#0284C7] flex items-center justify-center transition-all cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4" />
                </button>
              )}
            </aside>

            {/* Split-Screen Content: Left Scrollable Details + Right Sticky Interactive Map */}
            <div className="flex-1 min-w-0 flex flex-col-reverse lg:flex-row gap-5 items-start">
              {/* Left Pane */}
              <div className="w-full lg:w-[54%] space-y-6 min-w-0">
                <TripSummary
                  trip={planResponse.trip}
                  onPlanAnother={handlePlanAnother}
                />

                {(submittedPlan.mode === 'full_trip' || submittedPlan.mode === 'transport') && planResponse.transport && (
                  <div
                    id="transport"
                    className="scroll-mt-24"
                    onMouseEnter={() => {
                      if (mapLayerMode !== 'transport' && !focusedPlaceName) {
                        setMapLayerMode('transport');
                      }
                    }}
                  >
                    <TransportGrid
                      transport={planResponse.transport}
                      recommendedTransport={planResponse.recommended_transport}
                      selectedTransportName={planResponse.selected_transport}
                      onSelectTransport={(name) => {
                        setMapLayerMode('transport');
                        handleSelectTransport(name);
                      }}
                      replanPendingName={replanPendingName}
                    />
                  </div>
                )}

                {(submittedPlan.mode === 'full_trip' || submittedPlan.mode === 'hotels') && planResponse.hotels && (
                  <div id="hotels" className="scroll-mt-24">
                    <HotelCard
                      chosenHotel={planResponse.chosen_hotel}
                      hotelsData={planResponse.hotels}
                    />
                  </div>
                )}

                {(submittedPlan.mode === 'full_trip' || submittedPlan.mode === 'activities') && planResponse.activities && (
                  <div id="attractions" className="scroll-mt-24">
                    <Attractions
                      activities={planResponse.activities}
                      onRefineQuery={handleClarifySubmit}
                      isRefining={isLoading}
                      focusedPlaceName={focusedPlaceName}
                      onFocusPlace={handleFocusPlace}
                    />
                  </div>
                )}

                {(submittedPlan.mode === 'full_trip' || submittedPlan.mode === 'weather') && planResponse.weather && (
                  <div id="weather" className="scroll-mt-24">
                    <WeatherStrip weather={planResponse.weather} />
                  </div>
                )}

                {(submittedPlan.mode === 'full_trip' || submittedPlan.mode === 'budget') && planResponse.budget && (
                  <div
                    id="budget"
                    className={`scroll-mt-24 transition-opacity duration-200 ${
                      replanPendingName ? 'opacity-40 pointer-events-none' : 'opacity-100'
                    }`}
                  >
                    <BudgetBar budget={planResponse.budget} />
                  </div>
                )}

                {submittedPlan.mode === 'full_trip' && planResponse.itinerary && (
                  <div
                    id="itinerary"
                    className={`scroll-mt-24 transition-opacity duration-200 ${
                      replanPendingName ? 'opacity-40 pointer-events-none' : 'opacity-100'
                    }`}
                  >
                    <Itinerary
                      itinerary={planResponse.itinerary}
                      weatherForecast={planResponse.weather?.forecast}
                    />
                  </div>
                )}
              </div>

              {/* Right Sticky Mapbox Map Pane */}
              <div className="w-full lg:w-[46%] h-[380px] sm:h-[440px] lg:h-[calc(100vh-6.25rem)] lg:sticky lg:top-20 shrink-0 no-print">
                <TripMap
                  trip={planResponse.trip}
                  transport={planResponse.transport}
                  selectedTransportName={planResponse.selected_transport}
                  activities={planResponse.activities}
                  hotels={planResponse.hotels}
                  layerMode={mapLayerMode}
                  onLayerModeChange={(next) => {
                    setMapLayerMode(next);
                    if (next !== 'attractions') setFocusedPlaceName(null);
                  }}
                  focusedPlaceName={focusedPlaceName}
                  onSelectPlace={handleFocusPlace}
                />
              </div>
            </div>
          </main>
        </>
      )}

      {/* Floating Dismissible Toast */}
      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
};
