import React, { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HealthResponse, PlanMode, PlanResponse } from '../types';
import { getHealth, postPlan, postReplan } from '../api';

interface SubmittedPlan {
  mode: PlanMode;
  query: string;
}

interface TripContextValue {
  health: HealthResponse | null;
  mode: PlanMode;
  setMode: (mode: PlanMode) => void;
  query: string;
  setQuery: (q: string) => void;
  isLoading: boolean;
  planResponse: PlanResponse | null;
  submittedPlan: SubmittedPlan | null;
  replanPendingName: string | null;
  toastMessage: string | null;
  toastType: 'error' | 'success' | 'info';
  clearToast: () => void;
  focusedPlaceName: string | null;
  setFocusedPlaceName: (name: string | null) => void;
  focusedHotelName: string | null;
  setFocusedHotelName: (name: string | null) => void;
  submitPlan: (e?: React.FormEvent, customQuery?: string, submittedMode?: PlanMode) => Promise<void>;
  clarifySubmit: (answer: string) => void;
  selectTransport: (transportName: string) => Promise<void>;
  resetTrip: () => void;
  getDefaultRouteForPlan: (mode: PlanMode, resp: PlanResponse) => string;
}

const STORAGE_KEY = 'otter_trip_state_v1';

const TripContext = createContext<TripContextValue | null>(null);

export function getDefaultRouteForPlan(mode: PlanMode, resp: PlanResponse): string {
  if (mode === 'hotels' || (!resp.transport && resp.hotels && mode !== 'activities')) {
    return '/trip/hotels';
  }
  if (mode === 'activities' || (!resp.transport && resp.activities)) {
    return '/trip/attractions';
  }
  if (mode === 'weather' || (!resp.transport && resp.weather)) {
    return '/trip/weather';
  }
  if (mode === 'budget' || (!resp.transport && resp.budget)) {
    return '/trip/budget';
  }
  return '/trip/transport';
}

export const TripProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [mode, setMode] = useState<PlanMode>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).mode || 'full_trip';
    } catch {}
    return 'full_trip';
  });
  const [query, setQuery] = useState<string>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).query || '';
    } catch {}
    return '';
  });
  const [planResponse, setPlanResponse] = useState<PlanResponse | null>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).planResponse || null;
    } catch {}
    return null;
  });
  const [submittedPlan, setSubmittedPlan] = useState<SubmittedPlan | null>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved).submittedPlan || null;
    } catch {}
    return null;
  });

  const [isLoading, setIsLoading] = useState(false);
  const [replanPendingName, setReplanPendingName] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'error' | 'success' | 'info'>('error');
  const [focusedPlaceName, setFocusedPlaceName] = useState<string | null>(null);
  const [focusedHotelName, setFocusedHotelName] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ mode, query, planResponse, submittedPlan })
      );
    } catch {}
  }, [mode, query, planResponse, submittedPlan]);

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
      } catch {
        if (mounted) {
          setHealth({
            status: 'offline',
            redis: false,
            plan_storage: 'Local Fallback',
            model: 'openai/gpt-oss-20b',
          });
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

  const submitPlan = async (
    e?: React.FormEvent,
    customQuery?: string,
    targetMode: PlanMode = mode
  ) => {
    if (e) e.preventDefault();
    const queryToSend = customQuery ?? query;
    if (!queryToSend.trim() || isLoading) return;

    setIsLoading(true);
    setToastMessage(null);

    try {
      // Always evaluate full_trip so every navigation section (Transport, Hotels, Attractions, Weather, Budget, Itinerary) is populated
      const response = await postPlan({ mode: 'full_trip', query: queryToSend });
      setSubmittedPlan({ mode: 'full_trip', query: queryToSend });
      setPlanResponse(response);
      setFocusedPlaceName(null);
      setFocusedHotelName(null);

      if (!response.needs_clarification) {
        navigate(getDefaultRouteForPlan(targetMode, response));
      } else {
        navigate('/');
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

  const clarifySubmit = (answer: string) => {
    if (!submittedPlan) return;
    const enrichedQuery = `${submittedPlan.query}. ${answer}`;
    setMode(submittedPlan.mode);
    setQuery(enrichedQuery);
    submitPlan(undefined, enrichedQuery, submittedPlan.mode);
  };

  const selectTransport = async (transportName: string) => {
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

  const resetTrip = () => {
    setFocusedPlaceName(null);
    setFocusedHotelName(null);
    navigate('/');
  };

  return (
    <TripContext.Provider
      value={{
        health,
        mode,
        setMode,
        query,
        setQuery,
        isLoading,
        planResponse,
        submittedPlan,
        replanPendingName,
        toastMessage,
        toastType,
        clearToast: () => setToastMessage(null),
        focusedPlaceName,
        setFocusedPlaceName,
        focusedHotelName,
        setFocusedHotelName,
        submitPlan,
        clarifySubmit,
        selectTransport,
        resetTrip,
        getDefaultRouteForPlan,
      }}
    >
      {children}
    </TripContext.Provider>
  );
};

export function useTrip() {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip must be used within TripProvider');
  return ctx;
}
