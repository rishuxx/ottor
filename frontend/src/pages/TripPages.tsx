import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTrip } from '../context/TripContext';
import { TripSummary } from '../components/TripSummary';
import { TransportGrid } from '../components/TransportGrid';
import { HotelCard } from '../components/HotelCard';
import { Attractions } from '../components/Attractions';
import { WeatherStrip } from '../components/WeatherStrip';
import { BudgetBar } from '../components/BudgetBar';
import { Itinerary } from '../components/Itinerary';
import { PackingList } from '../components/PackingList';
import { ArrowRight, Hotel, Landmark, CalendarDays, Wallet, CloudSun } from 'lucide-react';

export const TripIndexRedirect: React.FC = () => {
  const { planResponse, submittedPlan, getDefaultRouteForPlan } = useTrip();
  if (!planResponse || !submittedPlan) return <Navigate to="/" replace />;
  return <Navigate to={getDefaultRouteForPlan(submittedPlan.mode, planResponse)} replace />;
};

export const TripTransportPage: React.FC = () => {
  const { planResponse, resetTrip, selectTransport, replanPendingName } = useTrip();
  if (!planResponse) return <Navigate to="/" replace />;

  return (
    <div className="space-y-5">
      <TripSummary trip={planResponse.trip} onPlanAnother={resetTrip} />

      {planResponse.transport ? (
        <TransportGrid
          transport={planResponse.transport}
          recommendedTransport={planResponse.recommended_transport}
          selectedTransportName={planResponse.selected_transport}
          onSelectTransport={selectTransport}
          replanPendingName={replanPendingName}
        />
      ) : (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
          No transport options were generated for this query.
        </div>
      )}

      {/* Quick navigation cards to the other dedicated trip pages */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        {planResponse.hotels && (
          <Link
            to="/trip/hotels"
            className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0284C7] transition-colors flex items-center justify-between text-xs text-[#0F172A]"
          >
            <span className="flex items-center gap-2"><Hotel className="w-4 h-4 text-[#0284C7]" /> Hotels</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
          </Link>
        )}
        {planResponse.activities && (
          <Link
            to="/trip/attractions"
            className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0284C7] transition-colors flex items-center justify-between text-xs text-[#0F172A]"
          >
            <span className="flex items-center gap-2"><Landmark className="w-4 h-4 text-[#0284C7]" /> Attractions</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
          </Link>
        )}
        {planResponse.weather && (
          <Link
            to="/trip/weather"
            className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0284C7] transition-colors flex items-center justify-between text-xs text-[#0F172A]"
          >
            <span className="flex items-center gap-2"><CloudSun className="w-4 h-4 text-[#0284C7]" /> Weather</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
          </Link>
        )}
        {planResponse.itinerary && (
          <Link
            to="/trip/itinerary"
            className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0284C7] transition-colors flex items-center justify-between text-xs text-[#0F172A]"
          >
            <span className="flex items-center gap-2"><CalendarDays className="w-4 h-4 text-[#0284C7]" /> Itinerary</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
          </Link>
        )}
        {planResponse.budget && (
          <Link
            to="/trip/budget"
            className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] hover:border-[#0284C7] transition-colors flex items-center justify-between text-xs text-[#0F172A]"
          >
            <span className="flex items-center gap-2"><Wallet className="w-4 h-4 text-[#0284C7]" /> Budget</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
          </Link>
        )}
      </div>
    </div>
  );
};

export const TripHotelsPage: React.FC = () => {
  const { planResponse, focusedHotelName, setFocusedHotelName } = useTrip();
  if (!planResponse) return <Navigate to="/" replace />;
  return planResponse.hotels ? (
    <HotelCard
      chosenHotel={planResponse.chosen_hotel}
      hotelsData={planResponse.hotels}
      focusedHotelName={focusedHotelName}
      onFocusHotel={setFocusedHotelName}
    />
  ) : (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
      No hotel data available for this trip mode.
    </div>
  );
};

export const TripAttractionsPage: React.FC = () => {
  const {
    planResponse,
    clarifySubmit,
    isLoading,
    focusedPlaceName,
    setFocusedPlaceName,
  } = useTrip();
  if (!planResponse) return <Navigate to="/" replace />;
  return planResponse.activities ? (
    <Attractions
      activities={planResponse.activities}
      onRefineQuery={clarifySubmit}
      isRefining={isLoading}
      focusedPlaceName={focusedPlaceName}
      onFocusPlace={(name) => setFocusedPlaceName(name)}
    />
  ) : (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
      No attractions found for this trip mode.
    </div>
  );
};

export const TripWeatherPage: React.FC = () => {
  const { planResponse } = useTrip();
  if (!planResponse) return <Navigate to="/" replace />;
  return planResponse.weather ? (
    <WeatherStrip weather={planResponse.weather} />
  ) : (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
      No weather forecast available for this trip mode.
    </div>
  );
};

export const TripBudgetPage: React.FC = () => {
  const { planResponse, replanPendingName } = useTrip();
  if (!planResponse) return <Navigate to="/" replace />;
  return planResponse.budget ? (
    <div className={replanPendingName ? 'opacity-40 pointer-events-none' : ''}>
      <BudgetBar budget={planResponse.budget} />
    </div>
  ) : (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
      No budget breakdown available for this trip mode.
    </div>
  );
};

export const TripItineraryPage: React.FC = () => {
  const { planResponse, replanPendingName } = useTrip();
  if (!planResponse) return <Navigate to="/" replace />;
  return planResponse.itinerary ? (
    <div className={replanPendingName ? 'opacity-40 pointer-events-none' : ''}>
      <Itinerary
        itinerary={planResponse.itinerary}
        weatherForecast={planResponse.weather?.forecast}
      />
    </div>
  ) : (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
      No day-by-day itinerary available for this trip mode.
    </div>
  );
};

export const TripPackingPage: React.FC = () => {
  const { planResponse } = useTrip();
  if (!planResponse) return <Navigate to="/" replace />;
  const dest = (planResponse.trip.destination || 'Trip').trim();
  const origin = (planResponse.trip.origin || '').trim();
  const tripKey = `${origin.toLowerCase()}_${dest.toLowerCase()}`.replace(/[^a-z0-9_]+/g, '-') || 'default';
  const tripLabel = origin ? `${origin} → ${dest}` : dest;
  return <PackingList tripKey={tripKey} tripLabel={tripLabel} />;
};

export const StandalonePackingPage: React.FC = () => {
  const { planResponse } = useTrip();
  const dest = (planResponse?.trip?.destination || '').trim();
  const origin = (planResponse?.trip?.origin || '').trim();
  const tripKey = dest
    ? `${origin.toLowerCase()}_${dest.toLowerCase()}`.replace(/[^a-z0-9_]+/g, '-')
    : 'my-default-trip';
  const tripLabel = dest ? (origin ? `${origin} → ${dest}` : dest) : 'My Travel Packing List';
  return (
    <div className="min-h-screen bg-[#FAF8FF] pt-24 pb-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto">
        <PackingList tripKey={tripKey} tripLabel={tripLabel} />
      </div>
    </div>
  );
};
