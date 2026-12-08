import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HealthResponse,
  PlanMode,
  PlanResponse,
  SavedTripSummary,
  TripHistoryDetail,
  TripHistorySummary,
  UserMemory,
} from '../types';
import {
  deleteSavedTrip,
  getHealth,
  getSavedTrip,
  getTripHistoryItem,
  getUserMemory,
  listSavedTrips,
  listTripHistory,
  postPlan,
  postReplan,
  saveUserTrip,
} from '../api';
import { useAuth } from './AuthContext';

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
  showToast: (message: string, type?: 'error' | 'success' | 'info') => void;
  focusedPlaceName: string | null;
  setFocusedPlaceName: (name: string | null) => void;
  focusedHotelName: string | null;
  setFocusedHotelName: (name: string | null) => void;
  submitPlan: (e?: React.FormEvent, customQuery?: string, submittedMode?: PlanMode) => Promise<void>;
  clarifySubmit: (answer: string) => void;
  selectTransport: (transportName: string) => Promise<void>;
  resetTrip: () => void;
  getDefaultRouteForPlan: (mode: PlanMode, resp: PlanResponse) => string;

  // Per-user Memory, Saved Trips & Last Trip Search
  userMemory: UserMemory | null;
  setUserMemory: React.Dispatch<React.SetStateAction<UserMemory | null>>;
  savedTrips: SavedTripSummary[];
  tripHistory: TripHistorySummary[];
  lastTripSearch: TripHistoryDetail | null;
  userDataLoading: boolean;
  isCurrentTripSaved: boolean;
  savingTrip: boolean;
  refreshUserData: () => Promise<void>;
  toggleSaveCurrentTrip: () => Promise<void>;
  unsaveTrip: (tripIdOrThreadId: string) => Promise<void>;
  openSavedTrip: (tripId: string) => Promise<void>;
  openHistoryTrip: (historyId: string) => Promise<void>;
  openLoadedTrip: (plan: PlanResponse, q: string, m?: PlanMode) => void;
}

const STORAGE_KEY_PREFIX = 'otter_trip_state_v2_';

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
  const { user } = useAuth();
  const storageKey = `${STORAGE_KEY_PREFIX}${user?.id || 'guest'}`;

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [mode, setMode] = useState<PlanMode>('full_trip');
  const [query, setQuery] = useState<string>('');
  const [planResponse, setPlanResponse] = useState<PlanResponse | null>(null);
  const [submittedPlan, setSubmittedPlan] = useState<SubmittedPlan | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [replanPendingName, setReplanPendingName] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'error' | 'success' | 'info'>('error');
  const [focusedPlaceName, setFocusedPlaceName] = useState<string | null>(null);
  const [focusedHotelName, setFocusedHotelName] = useState<string | null>(null);

  // Per-user persistent state
  const [userMemory, setUserMemory] = useState<UserMemory | null>(null);
  const [savedTrips, setSavedTrips] = useState<SavedTripSummary[]>([]);
  const [tripHistory, setTripHistory] = useState<TripHistorySummary[]>([]);
  const [lastTripSearch, setLastTripSearch] = useState<TripHistoryDetail | null>(null);
  const [userDataLoading, setUserDataLoading] = useState(false);
  const [savingTrip, setSavingTrip] = useState(false);

  const showToast = useCallback(
    (message: string, type: 'error' | 'success' | 'info' = 'info') => {
      setToastType(type);
      setToastMessage(message);
    },
    []
  );

  // Restore session state scoped to the active user (or guest)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setMode(parsed.mode || 'full_trip');
        setQuery(parsed.query || '');
        setPlanResponse(parsed.planResponse || null);
        setSubmittedPlan(parsed.submittedPlan || null);
        return;
      }
    } catch {}
    setMode('full_trip');
    setQuery('');
    setPlanResponse(null);
    setSubmittedPlan(null);
  }, [storageKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ mode, query, planResponse, submittedPlan })
      );
    } catch {}
  }, [storageKey, mode, query, planResponse, submittedPlan]);

  // Fetch per-user Memory, Saved Trips & Last Trip Search on sign-in
  const refreshUserData = useCallback(async () => {
    if (!user) {
      setUserMemory(null);
      setSavedTrips([]);
      setTripHistory([]);
      setLastTripSearch(null);
      return;
    }
    setUserDataLoading(true);
    try {
      const [mem, saved, hist] = await Promise.all([
        getUserMemory(),
        listSavedTrips(),
        listTripHistory(15),
      ]);
      setUserMemory(mem);
      setSavedTrips(saved);
      setTripHistory(hist.history);
      setLastTripSearch(hist.last_trip);
    } catch {
      // Non-blocking: user can still plan trips
    } finally {
      setUserDataLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshUserData();
  }, [refreshUserData]);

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

  const openLoadedTrip = useCallback(
    (plan: PlanResponse, q: string, m: PlanMode = 'full_trip') => {
      setQuery(q);
      setMode(m);
      setSubmittedPlan({ mode: m, query: q });
      setPlanResponse(plan);
      setFocusedPlaceName(null);
      setFocusedHotelName(null);
      navigate(getDefaultRouteForPlan(m, plan));
    },
    [navigate]
  );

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
      const response = await postPlan({ mode: 'full_trip', query: queryToSend });
      setSubmittedPlan({ mode: 'full_trip', query: queryToSend });
      setPlanResponse(response);
      setFocusedPlaceName(null);
      setFocusedHotelName(null);

      if (user) {
        // Refresh per-user search history & learned memory in background
        refreshUserData();
      }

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

      if (user) {
        refreshUserData();
      }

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

  const isCurrentTripSaved = Boolean(
    planResponse?.thread_id &&
      savedTrips.some((t) => t.thread_id === planResponse.thread_id)
  );

  const toggleSaveCurrentTrip = async () => {
    if (!user) {
      showToast('Sign in to save trips to your account.', 'info');
      navigate('/login');
      return;
    }
    if (!planResponse || !submittedPlan || savingTrip) return;

    setSavingTrip(true);
    try {
      const existing = savedTrips.find((t) => t.thread_id === planResponse.thread_id);
      if (existing) {
        await deleteSavedTrip(existing.id);
        setSavedTrips((prev) => prev.filter((t) => t.id !== existing.id));
        showToast('Removed from Saved Trips', 'info');
      } else {
        const saved = await saveUserTrip({
          thread_id: planResponse.thread_id,
          query: submittedPlan.query,
          mode: submittedPlan.mode,
          plan: planResponse,
        });
        setSavedTrips((prev) => [
          saved,
          ...prev.filter((t) => t.id !== saved.id && t.thread_id !== saved.thread_id),
        ]);
        showToast('Trip saved to your account!', 'success');
      }
    } catch (err: any) {
      showToast(err?.message || 'Could not update saved trip.', 'error');
    } finally {
      setSavingTrip(false);
    }
  };

  const unsaveTrip = async (tripIdOrThreadId: string) => {
    try {
      await deleteSavedTrip(tripIdOrThreadId);
      setSavedTrips((prev) =>
        prev.filter((t) => t.id !== tripIdOrThreadId && t.thread_id !== tripIdOrThreadId)
      );
      showToast('Removed saved trip', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Could not remove saved trip.', 'error');
    }
  };

  const openSavedTrip = async (tripId: string) => {
    try {
      const detail = await getSavedTrip(tripId);
      openLoadedTrip(detail.plan, detail.query || detail.title, (detail.mode as PlanMode) || 'full_trip');
    } catch (err: any) {
      showToast(err?.message || 'Failed to open saved trip.', 'error');
    }
  };

  const openHistoryTrip = async (historyId: string) => {
    try {
      const detail = await getTripHistoryItem(historyId);
      openLoadedTrip(detail.plan, detail.query, (detail.mode as PlanMode) || 'full_trip');
    } catch (err: any) {
      showToast(err?.message || 'Failed to open trip from history.', 'error');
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
        showToast,
        focusedPlaceName,
        setFocusedPlaceName,
        focusedHotelName,
        setFocusedHotelName,
        submitPlan,
        clarifySubmit,
        selectTransport,
        resetTrip,
        getDefaultRouteForPlan,
        userMemory,
        setUserMemory,
        savedTrips,
        tripHistory,
        lastTripSearch,
        userDataLoading,
        isCurrentTripSaved,
        savingTrip,
        refreshUserData,
        toggleSaveCurrentTrip,
        unsaveTrip,
        openSavedTrip,
        openHistoryTrip,
        openLoadedTrip,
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
