import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import {
  clearTripHistory,
  clearUserMemory,
  deleteTripHistoryItem,
  getAuthMe,
  updateUserMemory,
} from '../api';
import { PlanMode } from '../types';
import {
  ArrowRight,
  Bookmark,
  Brain,
  CheckCircle2,
  Clock,
  LogOut,
  MapPin,
  Plus,
  RotateCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';

type AccountTab = 'saved' | 'history' | 'memory';

function formatTimestamp(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const AccountPage: React.FC = () => {
  const { user, signOut } = useAuth();
  const {
    userMemory,
    setUserMemory,
    savedTrips,
    tripHistory,
    lastTripSearch,
    userDataLoading,
    refreshUserData,
    openSavedTrip,
    openHistoryTrip,
    openLoadedTrip,
    unsaveTrip,
    submitPlan,
    setQuery,
    showToast,
  } = useTrip();

  const [activeTab, setActiveTab] = useState<AccountTab>('saved');
  const [backendVerified, setBackendVerified] = useState<{
    id?: string;
    email?: string;
    role?: string;
  } | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Editable Travel Memory Form state
  const [homeCity, setHomeCity] = useState('');
  const [travelStyle, setTravelStyle] = useState('');
  const [typicalBudget, setTypicalBudget] = useState('');
  const [defaultTravelers, setDefaultTravelers] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [newInterest, setNewInterest] = useState('');
  const [notes, setNotes] = useState('');
  const [autoApply, setAutoApply] = useState(true);
  const [savingMemory, setSavingMemory] = useState(false);
  const [memoryStatus, setMemoryStatus] = useState<string | null>(null);

  useEffect(() => {
    getAuthMe()
      .then((res) => setBackendVerified(res.user))
      .catch((err) => setVerifyError(err?.message || 'Backend verification skipped'));
    refreshUserData();
  }, [refreshUserData]);

  // Sync memory form whenever backend memory loads
  useEffect(() => {
    if (!userMemory) return;
    setHomeCity(userMemory.home_city || '');
    setTravelStyle(userMemory.travel_style || '');
    setTypicalBudget(
      userMemory.typical_budget_inr ? String(userMemory.typical_budget_inr) : ''
    );
    setDefaultTravelers(
      userMemory.default_travelers ? String(userMemory.default_travelers) : ''
    );
    setInterests(userMemory.favorite_interests || []);
    setNotes(userMemory.notes || '');
    setAutoApply(userMemory.auto_apply ?? true);
  }, [userMemory]);

  const handleAddInterest = () => {
    const cleaned = newInterest.trim();
    if (!cleaned) return;
    if (!interests.some((i) => i.toLowerCase() === cleaned.toLowerCase())) {
      setInterests((prev) => [...prev, cleaned]);
    }
    setNewInterest('');
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMemory(true);
    setMemoryStatus(null);
    try {
      const updated = await updateUserMemory({
        home_city: homeCity.trim(),
        travel_style: travelStyle,
        typical_budget_inr: typicalBudget ? Number(typicalBudget) : null,
        default_travelers: defaultTravelers ? Number(defaultTravelers) : null,
        favorite_interests: interests,
        notes: notes.trim(),
        auto_apply: autoApply,
      });
      setUserMemory(updated);
      setMemoryStatus('Travel memory saved!');
      showToast('Travel memory updated for your account.', 'success');
    } catch (err: any) {
      setMemoryStatus(err?.message || 'Failed to save travel memory');
    } finally {
      setSavingMemory(false);
    }
  };

  const handleResetMemory = async () => {
    setSavingMemory(true);
    try {
      const cleared = await clearUserMemory();
      setUserMemory(cleared);
      setMemoryStatus('Travel memory cleared.');
      showToast('Travel memory reset.', 'info');
    } catch (err: any) {
      setMemoryStatus(err?.message || 'Failed to reset memory');
    } finally {
      setSavingMemory(false);
    }
  };

  const handleDeleteHistoryItem = async (id: string) => {
    try {
      await deleteTripHistoryItem(id);
      await refreshUserData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete history item', 'error');
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearTripHistory();
      await refreshUserData();
      showToast('Search history cleared.', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Failed to clear history', 'error');
    }
  };

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Traveler';

  return (
    <div className="min-h-screen bg-[#F8FBFF] text-[#0F172A] px-4 pt-24 pb-16">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Profile Header Card */}
        <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-card p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0284C7]">
                <UserIcon className="w-7 h-7" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl text-[#0F172A]">
                  {displayName}
                </h1>
                <p className="text-sm text-[#64748B]">{user?.email}</p>
                <div className="mt-1.5 flex items-center gap-2 text-xs">
                  {backendVerified ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Per-user vault verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#64748B]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0284C7]" />
                      {verifyError || 'Verifying session...'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                to="/"
                className="px-4 py-2 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs font-semibold transition-colors"
              >
                + Plan New Trip
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E2E8F0] hover:border-red-300 hover:bg-red-50 text-xs text-[#0F172A] hover:text-red-700 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {/* Quick Stats Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                activeTab === 'saved'
                  ? 'bg-[#EEF7FF] border-[#7DD3FC]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Saved Trips
                </span>
                <Bookmark className="w-4 h-4 text-[#0284C7]" />
              </div>
              <div className="mt-1 font-display font-bold text-2xl text-[#0F2747] tabular-nums">
                {savedTrips.length}
              </div>
              <p className="text-[11px] text-[#64748B]">Bookmarked itineraries</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-[#EEF7FF] border-[#7DD3FC]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Recent Searches
                </span>
                <Clock className="w-4 h-4 text-[#0284C7]" />
              </div>
              <div className="mt-1 font-display font-bold text-2xl text-[#0F2747] tabular-nums">
                {tripHistory.length}
              </div>
              <p className="text-[11px] text-[#64748B] truncate">
                {lastTripSearch
                  ? `Last: ${lastTripSearch.destination || lastTripSearch.query}`
                  : 'No searches yet'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('memory')}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                activeTab === 'memory'
                  ? 'bg-[#F5F3FF] border-[#C4B5FD]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Travel Memory
                </span>
                <Brain className="w-4 h-4 text-[#7C3AED]" />
              </div>
              <div className="mt-1 font-display font-bold text-lg text-[#0F2747] truncate">
                {userMemory?.home_city || (userMemory?.auto_apply ? 'Learning…' : 'Paused')}
              </div>
              <p className="text-[11px] text-[#64748B] truncate">
                {userMemory?.favorite_interests?.length
                  ? userMemory.favorite_interests.slice(0, 3).join(', ')
                  : 'Personalizes every search'}
              </p>
            </button>
          </div>
        </div>

        {/* TAB 1: SAVED TRIPS */}
        {activeTab === 'saved' && (
          <section className="rounded-3xl bg-white border border-[#E2E8F0] shadow-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F2747] flex items-center gap-2">
                  <Bookmark className="w-5 h-5 text-[#0284C7]" />
                  Saved Trips
                </h2>
                <p className="text-xs text-[#64748B]">
                  Trips you bookmarked — open any trip to view its full itinerary, hotels, transport, budget, and map instantly.
                </p>
              </div>
            </div>

            {userDataLoading && savedTrips.length === 0 ? (
              <p className="text-sm text-[#64748B] py-8 text-center">Loading your saved trips…</p>
            ) : savedTrips.length === 0 ? (
              <div className="py-12 text-center space-y-3 border border-dashed border-[#CBD5E1] rounded-2xl bg-[#F8FBFF]">
                <Bookmark className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <p className="text-sm font-semibold text-[#0F2747]">No saved trips yet</p>
                <p className="text-xs text-[#64748B] max-w-sm mx-auto">
                  Generate any trip plan and click <strong>Save Trip</strong> in the top header to keep it permanently in your account.
                </p>
                <Link
                  to="/"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs font-semibold transition-colors"
                >
                  Plan your first trip <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedTrips.map((trip) => (
                  <div
                    key={trip.id}
                    className="p-5 rounded-2xl bg-[#F8FBFF] border border-[#D5E3F0] hover:border-[#0284C7] transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display font-bold text-base text-[#0F2747]">
                          {trip.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => unsaveTrip(trip.id)}
                          title="Remove saved trip"
                          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {trip.query && (
                        <p className="text-xs text-[#64748B] line-clamp-2">&ldquo;{trip.query}&rdquo;</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium text-[#475569]">
                        {trip.days && (
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0]">
                            {trip.days} days
                          </span>
                        )}
                        {trip.budget_inr && (
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0]">
                            ₹{trip.budget_inr.toLocaleString()}
                          </span>
                        )}
                        {trip.travel_style && (
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] capitalize">
                            {trip.travel_style}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                      <span className="text-[11px] text-[#64748B]">
                        Saved {formatTimestamp(trip.saved_at)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openSavedTrip(trip.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span>Open Trip</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: LAST TRIP SEARCH & RECENT HISTORY */}
        {activeTab === 'history' && (
          <section className="rounded-3xl bg-white border border-[#E2E8F0] shadow-card p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F2747] flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#0284C7]" />
                  Last Trip Search &amp; History
                </h2>
                <p className="text-xs text-[#64748B]">
                  Every search while signed in is automatically saved to your personal timeline so you can resume instantly.
                </p>
              </div>
              {tripHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E2E8F0] hover:border-red-300 hover:bg-red-50 text-xs text-[#64748B] hover:text-red-700 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {/* Highlighted Last Trip Search */}
            {lastTripSearch && (
              <div className="p-5 rounded-2xl bg-[#EEF7FF] border border-[#7DD3FC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0284C7] text-white text-[10px] font-bold uppercase tracking-wider">
                    Last Trip Search
                  </span>
                  <h3 className="font-display font-bold text-lg text-[#0F2747]">
                    {lastTripSearch.origin && lastTripSearch.destination
                      ? `${lastTripSearch.origin} → ${lastTripSearch.destination}${lastTripSearch.days ? ` (${lastTripSearch.days} days)` : ''}`
                      : lastTripSearch.destination || lastTripSearch.query}
                  </h3>
                  <p className="text-xs text-[#475569]">
                    &ldquo;{lastTripSearch.query}&rdquo; · {formatTimestamp(lastTripSearch.searched_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(lastTripSearch.query);
                      submitPlan(
                        undefined,
                        lastTripSearch.query,
                        (lastTripSearch.mode as PlanMode) || 'full_trip'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#BAE6FD] hover:border-[#0284C7] text-xs font-semibold text-[#0F2747] cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#0284C7]" />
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                  >
                    <span>Resume Instantly</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Full History List */}
            {tripHistory.length === 0 ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-[#CBD5E1] rounded-2xl bg-[#F8FBFF]">
                <Clock className="w-8 h-8 text-[#94A3B8] mx-auto" />
                <p className="text-sm font-semibold text-[#0F2747]">No trip searches yet</p>
                <p className="text-xs text-[#64748B]">
                  Search for any destination on the home page and it will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-2xl overflow-hidden">
                {tripHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 bg-white hover:bg-[#F8FBFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                        <span className="text-sm font-semibold text-[#0F2747]">
                          {item.origin && item.destination
                            ? `${item.origin} → ${item.destination}`
                            : item.destination || item.query}
                        </span>
                        {item.days && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569]">
                            {item.days}d
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            item.outcome === 'ok' || item.outcome === 'replan'
                              ? 'bg-[#E3F1E8] text-[#2F6B4F]'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.outcome}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] truncate">
                        &ldquo;{item.query}&rdquo; · {formatTimestamp(item.searched_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openHistoryTrip(item.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EEF7FF] hover:bg-[#0284C7] text-[#0284C7] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQuery(item.query);
                          submitPlan(undefined, item.query, (item.mode as PlanMode) || 'full_trip');
                        }}
                        title="Re-run fresh search"
                        className="p-1.5 rounded-full border border-[#E2E8F0] hover:border-[#0284C7] text-[#64748B] hover:text-[#0284C7] cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistoryItem(item.id)}
                        title="Remove from history"
                        className="p-1.5 rounded-full text-[#94A3B8] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: PER-USER TRAVEL MEMORY */}
        {activeTab === 'memory' && (
          <section className="rounded-3xl bg-white border border-[#E2E8F0] shadow-card p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F2747] flex items-center gap-2">
                  <Brain className="w-5 h-5 text-[#7C3AED]" />
                  Personal Travel Memory
                </h2>
                <p className="text-xs text-[#64748B] max-w-xl">
                  Otter automatically learns from your trips and uses this memory whenever you skip details in a prompt (for example, typing &ldquo;3 days in Goa&rdquo; will automatically use your Home City, Style, and Favorite Interests).
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetMemory}
                disabled={savingMemory}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E2E8F0] hover:border-red-300 hover:bg-red-50 text-xs text-[#64748B] hover:text-red-700 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Memory</span>
              </button>
            </div>

            <form onSubmit={handleSaveMemory} className="space-y-5">
              {/* Auto-apply toggle */}
              <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] cursor-pointer">
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-[#7C3AED] shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#0F2747]">
                      Auto-apply Travel Memory to new trip searches
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Automatically fills missing origin, travel style, budget, and interests from your profile.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoApply}
                  onChange={(e) => setAutoApply(e.target.checked)}
                  className="w-5 h-5 accent-[#7C3AED] cursor-pointer"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                    Home City (Default Origin)
                  </label>
                  <input
                    type="text"
                    value={homeCity}
                    onChange={(e) => setHomeCity(e.target.value)}
                    placeholder="e.g. Delhi, Mumbai, Bengaluru"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] focus:border-[#0284C7] focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                    Preferred Travel Style
                  </label>
                  <select
                    value={travelStyle}
                    onChange={(e) => setTravelStyle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] focus:border-[#0284C7] focus:outline-none text-sm bg-white"
                  >
                    <option value="">No default (decide per trip)</option>
                    <option value="budget">Budget</option>
                    <option value="mid">Mid-range</option>
                    <option value="luxury">Luxury</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                    Typical Trip Budget (₹ INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={typicalBudget}
                    onChange={(e) => setTypicalBudget(e.target.value)}
                    placeholder="e.g. 25000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] focus:border-[#0284C7] focus:outline-none text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                    Default Travelers
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={defaultTravelers}
                    onChange={(e) => setDefaultTravelers(e.target.value)}
                    placeholder="e.g. 2"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] focus:border-[#0284C7] focus:outline-none text-sm"
                  />
                </div>
              </div>

              {/* Favorite Interests Chips */}
              <div>
                <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                  Favorite Interests
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {interests.length === 0 ? (
                    <span className="text-xs text-[#94A3B8]">
                      No saved interests yet — add some below or let Otter learn from your trips.
                    </span>
                  ) : (
                    interests.map((interest) => (
                      <span
                        key={interest}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF7FF] border border-[#BAE6FD] text-xs font-medium text-[#0F2747]"
                      >
                        <span>{interest}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setInterests((prev) => prev.filter((i) => i !== interest))
                          }
                          className="text-[#64748B] hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newInterest}
                    onChange={(e) => setNewInterest(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddInterest();
                      }
                    }}
                    placeholder="Add interest (e.g. beaches, heritage, cafes, trekking)"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-[#CBD5E1] focus:border-[#0284C7] focus:outline-none text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddInterest}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#EEF7FF] hover:bg-[#0284C7] text-[#0284C7] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Personal Travel Notes */}
              <div>
                <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-1.5">
                  Personal Travel Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Prefer AC trains over overnight buses, vegetarian food, relaxed pace"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] focus:border-[#0284C7] focus:outline-none text-sm"
                />
              </div>

              {/* Auto-learned Recent Destinations */}
              {userMemory?.recent_destinations && userMemory.recent_destinations.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#E2E8F0]">
                  <p className="text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2">
                    Recently Explored Destinations (Auto-Learned)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {userMemory.recent_destinations.map((dest) => (
                      <span
                        key={dest}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#D5E3F0] text-xs font-medium text-[#0F2747]"
                      >
                        <MapPin className="w-3 h-3 text-[#0284C7]" />
                        {dest}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="text-xs text-[#2F6B4F] font-medium">
                  {memoryStatus ||
                    (userMemory?.updated_at
                      ? `Last updated ${formatTimestamp(userMemory.updated_at)}`
                      : '')}
                </span>
                <button
                  type="submit"
                  disabled={savingMemory}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingMemory ? 'Saving…' : 'Save Travel Memory'}</span>
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
};
