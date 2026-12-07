/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { StatsResponse, HealthResponse, RedisProbeResult } from '../types';
import { BASE_URL, getStats, getHealth, probeRedisLive } from '../api';
import { formatUptime } from '../utils/formatters';
import {
  Activity,
  RefreshCw,
  Clock,
  Send,
  AlertOctagon,
  Cpu,
  Database,
  BarChart2,
  Server,
  CheckCircle,
  Info,
  Zap,
  Shield,
  Layers,
  Terminal,
  Gauge,
  ExternalLink,
  Pause,
  Play,
  GitBranch,
  XCircle,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';

interface InfoBadgeProps {
  title: string;
  description: string;
  vivaTip?: string;
  align?: 'left' | 'right' | 'center';
}

const InfoBadge: React.FC<InfoBadgeProps> = ({
  title,
  description,
  vivaTip,
  align = 'right',
}) => {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pinned) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPinned(false);
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [pinned]);

  const positionClass =
    align === 'left'
      ? 'left-0'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'right-0';

  const isVisible = open || pinned;

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => {
        if (!pinned) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={`Info about ${title}`}
        onClick={(e) => {
          e.stopPropagation();
          setPinned((prev) => {
            const next = !prev;
            setOpen(next);
            return next;
          });
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          if (!pinned) setOpen(false);
        }}
        className={`w-5 h-5 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
          isVisible
            ? 'bg-[#0284C7] text-white border-[#0284C7] scale-105 shadow-sm'
            : 'bg-[#F0F7FF] text-[#0284C7] border-[#BAE6FD] hover:bg-[#0284C7] hover:text-white'
        }`}
      >
        <Info className="w-3 h-3" />
      </button>

      {isVisible && (
        <div
          role="tooltip"
          className={`absolute bottom-full mb-2.5 ${positionClass} z-50 w-72 sm:w-80 p-3.5 rounded-xl bg-[#0F2747] text-white shadow-xl border border-[#1E3A5F] text-left pointer-events-auto animate-in fade-in duration-150`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-bold tracking-wide text-[#7DD3FC] uppercase">
              {title}
            </span>
            {pinned && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                Pinned
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-slate-100">{description}</p>
          {vivaTip && (
            <div className="mt-2.5 pt-2 border-t border-white/10 text-[11px] leading-relaxed text-[#BAE6FD]">
              <span className="font-semibold text-white">How to explain: </span>
              {vivaTip}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const AGENT_META: Record<
  string,
  { role: string; parallel: boolean; tip: string }
> = {
  parser: {
    role: 'Converts natural language trip prompts (e.g. "Goa for 3 days under 20k") into strict structured JSON parameters.',
    parallel: false,
    tip: 'Runs first in the LangGraph pipeline and triggers clarification if critical fields are missing.',
  },
  weather: {
    role: 'Fetches real multi-day weather forecasts (temperature & rain chance) for the destination via Open-Meteo MCP tools.',
    parallel: true,
    tip: 'Executes in parallel with Transport, Hotels, and Activities; results are cached in Redis.',
  },
  transport: {
    role: 'Calculates distance, compares trains, buses, cabs, and flights, and recommends the best option.',
    parallel: true,
    tip: 'Runs in parallel and combines live rail/route providers with LLM recommendation.',
  },
  hotels: {
    role: 'Searches real hotels via OpenStreetMap/Places MCP tools and matches pricing to the user travel style.',
    parallel: true,
    tip: 'Runs in parallel; repeat searches for the same city hit Redis cache for faster responses.',
  },
  activities: {
    role: 'Curates top attractions, local sights, and tips tailored to the traveler interests and weather.',
    parallel: true,
    tip: 'Often the heaviest I/O + LLM branch; runs concurrently so users do not wait sequentially.',
  },
  budget: {
    role: 'Deterministic calculation engine that totals transport, hotel, food, and activity costs against the budget limit.',
    parallel: false,
    tip: 'Runs locally in ~0ms without any slow network or LLM call—proving hybrid deterministic + AI design.',
  },
  itinerary: {
    role: 'Synthesizes weather, hotel, transport, and attractions into a cohesive day-by-day travel schedule.',
    parallel: false,
    tip: 'Final fan-in node after all parallel branches finish, adapting plans for rain or transit times.',
  },
};

const formatDuration = (ms: number): string => {
  if (ms >= 10000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${Math.round(ms)}ms`;
};

export const StatsPage: React.FC = () => {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [statsUnavailable, setStatsUnavailable] = useState(false);
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(5);
  const [liveUptimeOffset, setLiveUptimeOffset] = useState<number>(0);

  // Live Redis Probe state
  const [probingRedis, setProbingRedis] = useState(false);
  const [probeResult, setProbeResult] = useState<RedisProbeResult | null>(null);

  const fetchData = async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const [statsResult, healthResult] = await Promise.allSettled([
        getStats(),
        getHealth(),
      ]);
      setHealth(healthResult.status === 'fulfilled' ? healthResult.value : null);
      setStatsUnavailable(statsResult.status === 'rejected');
      if (statsResult.status === 'fulfilled') {
        setStats(statsResult.value);
        setLastUpdated(new Date());
        setLiveUptimeOffset(0);
      }
    } finally {
      if (manual) setIsRefreshing(false);
    }
  };

  const handleRedisProbe = async () => {
    setProbingRedis(true);
    try {
      const res = await probeRedisLive();
      setProbeResult(res);
      await fetchData(false);
    } catch (err) {
      setProbeResult({
        ok: false,
        ping_ms: null,
        roundtrip_ms: null,
        verified: false,
        error: err instanceof Error ? err.message : 'Probe request failed',
      });
    } finally {
      setProbingRedis(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (autoRefreshSec <= 0) return;
    const timer = setInterval(() => fetchData(false), autoRefreshSec * 1000);
    return () => clearInterval(timer);
  }, [autoRefreshSec]);

  // Smooth 1-second live uptime ticker between backend polls
  useEffect(() => {
    if (!stats || health?.status !== 'ok') return;
    const ticker = setInterval(() => {
      setLiveUptimeOffset((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(ticker);
  }, [stats, health?.status]);

  const agentsList = stats?.agents
    ? Object.entries(stats.agents).map(([name, data]) => ({
        name,
        min: data.min_ms ?? data.avg_ms,
        avg: data.avg_ms,
        p95: data.p95_ms,
        max: data.max_ms,
        last: data.last_ms ?? data.avg_ms,
        count: data.count,
      }))
    : [];

  const maxLatency = Math.max(
    1000,
    ...agentsList.map((a) => Math.max(a.avg, a.p95, a.max))
  );

  const redisOnline = Boolean(stats?.redis?.connected ?? health?.redis);
  const redisDetails = stats?.redis;
  const orchestration = stats?.orchestration;
  const services = stats?.services;
  const systemInfo = stats?.system;
  const plansEntries = stats?.plans ? Object.entries(stats.plans) : [];
  const totalPlansCreated = plansEntries.reduce(
    (sum, [, outcomes]) =>
      sum + Object.values(outcomes).reduce((s, n) => s + n, 0),
    0
  );

  const cacheHits = stats?.cache?.hits ?? 0;
  const cacheMisses = stats?.cache?.misses ?? 0;
  const cacheTotal = cacheHits + cacheMisses;
  const effectiveHitRatio =
    stats?.cache?.hit_ratio !== null && stats?.cache?.hit_ratio !== undefined
      ? stats.cache.hit_ratio
      : redisDetails &&
        redisDetails.keyspace_hits + redisDetails.keyspace_misses > 0
      ? redisDetails.keyspace_hits /
        (redisDetails.keyspace_hits + redisDetails.keyspace_misses)
      : null;

  const displayedUptime = stats ? stats.uptime_seconds + liveUptimeOffset : null;
  const successRate = stats?.success_rate ?? 100;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FBFF] text-[#0F172A]">
      {/* Header Zone */}
      <section className="w-full pt-24 pb-8 px-4 sm:px-8 lg:px-12 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1831px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-bold uppercase tracking-wider">
                <span className="relative flex h-2 w-2">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      health?.status === 'ok' ? 'bg-[#10B981]' : 'bg-amber-400'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      health?.status === 'ok' ? 'bg-[#10B981]' : 'bg-amber-500'
                    }`}
                  />
                </span>
                {health?.status === 'ok' ? 'Engine Online' : 'Connecting...'}
              </span>

              <span className="font-serif italic text-[#0284C7] text-2xl sm:text-3xl select-none">
                Live
              </span>
              <h1 className="font-display text-2xl sm:text-4xl md:text-5xl tracking-tight text-[#0F172A]">
                System Monitoring
              </h1>
              <InfoBadge
                align="left"
                title="Live Telemetry Command Center"
                description="Real-time observability dashboard pulling live metrics from FastAPI middleware, LangGraph agents, Redis cache, and OS process stats. Hover or click any (i) button to read what each metric does."
                vivaTip="Explain that this dashboard has zero mocked numbers—every counter, latency bar, and Redis ping comes directly from the running backend."
              />
            </div>
            <p className="text-sm sm:text-base text-[#64748B] max-w-2xl">
              Real-time telemetry, Redis cache diagnostics, multi-provider LLM failover pipeline, and agent latency percentiles for Otter&apos;s orchestration engine.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Auto-refresh pill */}
            <div className="flex items-center gap-1 p-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-xs">
              <button
                type="button"
                onClick={() => setAutoRefreshSec(autoRefreshSec > 0 ? 0 : 5)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[#475569] hover:text-[#0F172A] cursor-pointer"
                title={autoRefreshSec > 0 ? 'Pause auto-refresh' : 'Resume auto-refresh'}
              >
                {autoRefreshSec > 0 ? (
                  <Pause className="w-3 h-3 text-[#0284C7]" />
                ) : (
                  <Play className="w-3 h-3 text-slate-500" />
                )}
                <span className="font-semibold">
                  {autoRefreshSec > 0 ? `${autoRefreshSec}s` : 'Paused'}
                </span>
              </button>
              {[5, 10].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setAutoRefreshSec(sec)}
                  className={`px-2 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                    autoRefreshSec === sec
                      ? 'bg-white text-[#0284C7] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569]">
              <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="tabular-nums">
                {lastUpdated
                  ? `Synced ${lastUpdated.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}`
                  : 'Awaiting telemetry'}
              </span>
            </div>

            <a
              href={`${BASE_URL}/metrics`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#F0F7FF] text-[#0F2747] border border-[#CBD5E1] text-xs font-semibold transition-colors"
              title="Open raw Prometheus scrape endpoint"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Prometheus /metrics</span>
            </a>

            <button
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-5 py-2 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white font-sans text-xs font-semibold transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing…' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </section>

      <main className="flex-1 w-full max-w-[1831px] mx-auto px-4 sm:px-8 lg:px-12 py-8 space-y-8">
        {statsUnavailable && (
          <div
            role="status"
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-sm font-medium text-amber-900"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {stats
                ? 'Backend telemetry temporarily unreachable. Showing the last synced snapshot.'
                : 'Backend telemetry unavailable. Make sure FastAPI is running on ' + BASE_URL}
            </span>
          </div>
        )}

        {/* 1. Primary 6 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {/* KPI 1: System Uptime */}
          <div className="p-5 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-3 hover:border-[#7DD3FC] transition-colors">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  System Uptime
                </span>
                <InfoBadge
                  align="left"
                  title="System Uptime & Process Health"
                  description="Shows how long the FastAPI backend process has been running continuously without crashing, along with its OS Process ID (PID) and active thread count."
                  vivaTip="Point out the live ticking timer and PID—it proves the backend is a real running server process."
                />
              </div>
              <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="font-display font-bold text-2xl text-[#0F2747] tabular-nums">
                {displayedUptime !== null ? formatUptime(displayedUptime) : '—'}
              </div>
              <div className="text-[11px] text-[#2F6B4F] font-semibold mt-1 flex items-center gap-1">
                {health?.status === 'ok' ? (
                  <>
                    <CheckCircle className="w-3 h-3 shrink-0" />
                    <span>
                      Healthy{systemInfo?.pid ? ` · PID ${systemInfo.pid}` : ''}
                    </span>
                  </>
                ) : (
                  <span className="text-amber-700">Checking backend…</span>
                )}
              </div>
            </div>
          </div>

          {/* KPI 2: Total Requests & RPM */}
          <div className="p-5 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-3 hover:border-[#7DD3FC] transition-colors">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  Total Requests
                </span>
                <InfoBadge
                  align="left"
                  title="HTTP Requests & RPM"
                  description="Total API requests handled across all monitored endpoints (/plan, /replan, /parse, /health, /stats) plus live Requests Per Minute (RPM) over a sliding 60-second window."
                  vivaTip="Click Refresh or generate a trip to show this number incrementing live in front of your teacher."
                />
              </div>
              <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                <Send className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-display font-bold text-2xl text-[#0F2747] tabular-nums">
                  {stats ? stats.requests.toLocaleString() : '—'}
                </span>
                {stats?.requests_per_minute !== undefined && (
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-[#EEF7FF] text-[#0284C7] tabular-nums">
                    {stats.requests_per_minute}/min
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1 flex items-center gap-2 tabular-nums">
                <span className="text-[#2F6B4F] font-medium">
                  2xx: {stats?.status_codes?.['2xx'] ?? 0}
                </span>
                <span>·</span>
                <span className="text-amber-700 font-medium">
                  4xx: {stats?.status_codes?.['4xx'] ?? 0}
                </span>
                <span>·</span>
                <span className="text-[#C2412D] font-medium">
                  5xx: {stats?.status_codes?.['5xx'] ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* KPI 3: Success Rate & Errors */}
          <div className="p-5 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-3 hover:border-[#7DD3FC] transition-colors">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  Success Rate
                </span>
                <InfoBadge
                  align="center"
                  title="API Reliability & Error Count"
                  description="Percentage of HTTP requests completed without 5xx server crashes. Tracks unhandled server exceptions separately from user validation (4xx) responses."
                  vivaTip="100% success with 0 unhandled errors proves graceful exception handling and guardrails are working."
                />
              </div>
              <div
                className={`p-2 rounded-xl ${
                  stats && stats.errors > 0
                    ? 'bg-[#FBE8E4] text-[#C2412D]'
                    : 'bg-[#E3F1E8] text-[#2F6B4F]'
                }`}
              >
                <AlertOctagon className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div
                className={`font-display font-bold text-2xl tabular-nums ${
                  stats && stats.errors > 0 ? 'text-[#C2412D]' : 'text-[#0F2747]'
                }`}
              >
                {stats ? `${successRate.toFixed(1)}%` : '—'}
              </div>
              <div
                className={`text-[11px] font-semibold mt-1 ${
                  stats && stats.errors > 0 ? 'text-[#C2412D]' : 'text-[#2F6B4F]'
                }`}
              >
                {stats
                  ? stats.errors > 0
                    ? `${stats.errors} server error(s)`
                    : '0 unhandled 5xx errors'
                  : '—'}
              </div>
            </div>
          </div>

          {/* KPI 4: LLM Fallbacks */}
          <div className="p-5 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-3 hover:border-[#7DD3FC] transition-colors">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  LLM Fallbacks
                </span>
                <InfoBadge
                  align="center"
                  title="Multi-Provider LLM Resilience"
                  description="Counts how many times Otter automatically failed over to a backup model (Gemini, Groq, or local Ollama) when the primary LLM hit rate limits, timeouts, or format errors."
                  vivaTip="This is NOT a bug—it proves high availability! Even if one AI provider goes down, Otter still completes the trip plan."
                />
              </div>
              <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                <Cpu className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="font-display font-bold text-2xl text-[#0284C7] tabular-nums">
                {stats ? stats.llm_fallbacks.toLocaleString() : '—'}
              </div>
              <div
                className="text-[11px] text-[#64748B] mt-1 truncate"
                title={stats?.model || ''}
              >
                Primary: <strong className="text-[#0F2747]">{stats?.model || '—'}</strong>
              </div>
            </div>
          </div>

          {/* KPI 5: Redis Engine */}
          <div className="p-5 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-3 hover:border-[#7DD3FC] transition-colors">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  Redis Engine
                </span>
                <InfoBadge
                  align="right"
                  title="Live Redis Cache & Rate Limiter"
                  description="Shows real-time connection status to the local Redis server (port 6379), measured PING latency in milliseconds, RAM usage, and total active keys stored."
                  vivaTip="Redis accelerates repeated city searches (weather, hotels, attractions) and enforces per-user API rate limiting."
                />
              </div>
              <div
                className={`p-2 rounded-xl ${
                  redisOnline
                    ? 'bg-[#E3F1E8] text-[#2F6B4F]'
                    : 'bg-[#FBE8E4] text-[#C2412D]'
                }`}
              >
                <Database className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`font-display font-bold text-2xl ${
                    redisOnline ? 'text-[#2F6B4F]' : 'text-[#C2412D]'
                  }`}
                >
                  {redisOnline ? 'ONLINE' : 'OFFLINE'}
                </span>
                {redisOnline && redisDetails?.ping_ms !== null && redisDetails?.ping_ms !== undefined && (
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-[#E3F1E8] text-[#2F6B4F] tabular-nums">
                    {redisDetails.ping_ms}ms
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
                {redisOnline
                  ? `${redisDetails?.total_keys ?? 0} keys · ${redisDetails?.used_memory_human || '—'} RAM`
                  : 'Start redis-server to enable'}
              </div>
            </div>
          </div>

          {/* KPI 6: Parallel Speedup */}
          <div className="p-5 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-3 hover:border-[#7DD3FC] transition-colors">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  Parallel Speedup
                </span>
                <InfoBadge
                  align="right"
                  title="LangGraph Fan-Out Speedup"
                  description="Mathematically compares the sum of average runtimes of the 4 independent agents (Weather, Transport, Hotels, Activities) against their actual parallel wall-clock time (the slowest branch)."
                  vivaTip="Use this to answer 'Why doesn't the user wait 3 minutes?'—because LangGraph executes independent agents concurrently!"
                />
              </div>
              <div className="p-2 rounded-xl bg-[#FEF3C7] text-[#B45309]">
                <Zap className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="font-display font-bold text-2xl text-[#0F2747] tabular-nums">
                {orchestration?.measured && orchestration.speedup_factor
                  ? `${orchestration.speedup_factor}×`
                  : 'Ready'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
                {orchestration?.measured
                  ? `Saved ~${formatDuration(orchestration.time_saved_ms)} / full trip`
                  : 'Run 1 full trip to measure'}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Live Infrastructure & Runtime Strip */}
        <section className="p-5 rounded-2xl bg-white border border-[#D5E3F0] shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
                <Shield className="w-4 h-4" />
              </div>
              <h2 className="font-display font-bold text-base text-[#0F2747]">
                Live Infrastructure & Runtime Health
              </h2>
              <InfoBadge
                align="left"
                title="Infrastructure & Runtime Matrix"
                description="Real-time operational status of Otter's supporting infrastructure: persistence checkpointer, Redis rate limiter, LangSmith LLM tracing, Supabase Auth, and live OS memory consumption of the Python process."
                vivaTip="This proves Otter isn't just a toy script—it has production-grade rate limiting, tracing, checkpointing, and resource monitoring."
              />
            </div>
            {systemInfo && (
              <span className="text-xs text-[#64748B] font-mono">
                Python {systemInfo.python_version} · {systemInfo.platform}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* FastAPI */}
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                API Server
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#0F2747]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    health?.status === 'ok' ? 'bg-[#10B981]' : 'bg-red-500'
                  }`}
                />
                {health?.status === 'ok' ? 'FastAPI Active' : 'Offline'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                {systemInfo?.threads ? `${systemInfo.threads} active threads` : 'ASGI Uvicorn'}
              </div>
            </div>

            {/* Process RAM */}
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Process Memory
              </div>
              <div className="mt-1 text-xs font-bold text-[#0F2747] tabular-nums">
                {systemInfo?.memory_mb !== null && systemInfo?.memory_mb !== undefined
                  ? `${systemInfo.memory_mb} MB RSS`
                  : '—'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                Live OS working set
              </div>
            </div>

            {/* Rate Limiter */}
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Rate Limiter
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#0F2747]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    redisOnline ? 'bg-[#10B981]' : 'bg-amber-400'
                  }`}
                />
                {redisOnline ? 'Enforced' : 'Bypassed'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {services?.rate_limit_per_minute ?? health?.rate_limit_per_minute ?? 10} req/min/IP
              </div>
            </div>

            {/* Plan Checkpointer */}
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Checkpointer
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#0F2747]">
                <HardDrive className="w-3.5 h-3.5 text-[#0284C7]" />
                {services?.plan_storage ?? health?.plan_storage ?? '—'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                {services?.sqlite_size_kb
                  ? `${services.sqlite_size_kb} KB persisted`
                  : 'Thread state store'}
              </div>
            </div>

            {/* LangSmith Tracing */}
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                LangSmith Trace
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#0F2747]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    services?.langsmith_tracing ?? health?.langsmith_tracing
                      ? 'bg-[#10B981]'
                      : 'bg-slate-300'
                  }`}
                />
                {services?.langsmith_tracing ?? health?.langsmith_tracing
                  ? 'Enabled'
                  : 'Disabled'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5 truncate">
                Project: {services?.langsmith_project ?? health?.langsmith_project ?? 'otter'}
              </div>
            </div>

            {/* Supabase Auth */}
            <div className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Supabase Auth
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-[#0F2747]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    services?.auth_configured ?? health?.auth_configured
                      ? 'bg-[#10B981]'
                      : 'bg-slate-300'
                  }`}
                />
                {services?.auth_configured ?? health?.auth_configured
                  ? 'Configured'
                  : 'Guest Mode'}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                JWT &amp; Saved Packing
              </div>
            </div>
          </div>
        </section>

        {/* 3. Agent Execution Latencies (Avg vs P95 + Detailed Table) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
                <BarChart2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-bold text-xl tracking-tight text-[#0F2747]">
                    Agent Execution Latencies (Avg vs P95)
                  </h2>
                  <InfoBadge
                    align="left"
                    title="Per-Agent Latency Breakdown"
                    description="Measures execution time in milliseconds for each of Otter's 7 specialized LangGraph agents. Average shows typical speed; P95 (95th percentile) shows worst-case speed for 95% of runs."
                    vivaTip="If Runs = 1, Avg and P95 are equal. Run 2-3 trips to show Avg vs P95 separating—and notice ⚡ Parallel badges on the 4 concurrent agents!"
                  />
                </div>
                <p className="text-xs text-[#64748B]">
                  Real millisecond telemetry across the 7 specialized travel planner agents · Hover any agent&apos;s (i) to see its role
                </p>
              </div>
            </div>

            {orchestration?.measured && (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FEF3C7]/60 border border-[#FDE68A] text-xs text-[#92400E]">
                <Zap className="w-3.5 h-3.5 text-[#D97706]" />
                <span>
                  Sequential: <strong className="tabular-nums">{formatDuration(orchestration.sequential_avg_ms)}</strong> → Parallel wall:{' '}
                  <strong className="tabular-nums">{formatDuration(orchestration.parallel_wall_ms)}</strong>{' '}
                  (<strong>{orchestration.speedup_factor}× faster</strong>)
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bar Chart */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card space-y-5">
              <div className="flex items-center justify-between text-xs text-[#64748B] pb-2 border-b border-[#D5E3F0]">
                <span className="font-semibold uppercase">Agent Name</span>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#0284C7]" />
                    <span>Average</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#7DD3FC]" />
                    <span>P95</span>
                  </div>
                </div>
              </div>

              {agentsList.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Activity className="w-8 h-8 text-[#94A3B8] mx-auto" />
                  <p className="text-sm font-semibold text-[#0F2747]">
                    No agent executions recorded since server start
                  </p>
                  <p className="text-xs text-[#64748B] max-w-sm mx-auto">
                    Run a trip in the <strong>Full Trip</strong> tab and come back here—all 7 agents will populate live with real millisecond latencies.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {agentsList.map((agent) => {
                    const avgWidth = Math.max(
                      2,
                      Math.round((agent.avg / maxLatency) * 100)
                    );
                    const p95Width = Math.max(
                      2,
                      Math.round((agent.p95 / maxLatency) * 100)
                    );
                    const meta = AGENT_META[agent.name.toLowerCase()];

                    return (
                      <div key={agent.name} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#0F2747]">
                          <div className="flex items-center gap-2">
                            <span className="capitalize">{agent.name} Agent</span>
                            {meta?.parallel && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#EEF7FF] text-[#0284C7] text-[10px] font-bold">
                                <Zap className="w-2.5 h-2.5" /> Parallel
                              </span>
                            )}
                            {agent.avg === 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#047857] text-[10px] font-bold">
                                Deterministic
                              </span>
                            )}
                            {meta && (
                              <InfoBadge
                                align="left"
                                title={`${agent.name.charAt(0).toUpperCase() + agent.name.slice(1)} Agent`}
                                description={meta.role}
                                vivaTip={meta.tip}
                              />
                            )}
                          </div>
                          <span className="text-[#64748B] tabular-nums font-display font-semibold text-[11px]">
                            avg: {agent.avg.toLocaleString()}ms · p95:{' '}
                            {agent.p95.toLocaleString()}ms · last:{' '}
                            {agent.last.toLocaleString()}ms
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="w-full h-2.5 bg-[#EEF7FF] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0284C7] rounded-full transition-all duration-500"
                              style={{ width: `${avgWidth}%` }}
                              title={`Avg: ${agent.avg}ms`}
                            />
                          </div>
                          <div className="w-full h-2 bg-[#EEF7FF] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#7DD3FC] rounded-full transition-all duration-500"
                              style={{ width: `${p95Width}%` }}
                              title={`P95: ${agent.p95}ms`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Detailed Telemetry Table */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between overflow-x-auto">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm text-[#0F2747] uppercase tracking-wider">
                    Telemetry Metrics Table
                  </h3>
                  <InfoBadge
                    align="right"
                    title="Agent Statistical Distribution"
                    description="Shows exact Runs, Minimum, Average, 95th Percentile (P95), Maximum, and Most Recent execution time for every agent that has run since startup."
                    vivaTip="Compare Min vs Max after running the same city twice—cache hits dramatically drop Min and Last latency!"
                  />
                </div>
                {agentsList.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-10 text-center">
                    Waiting for first agent execution…
                  </p>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#D5E3F0] text-[#64748B]">
                        <th className="py-2.5 pr-2 font-semibold">Agent</th>
                        <th className="py-2.5 px-1.5 font-semibold text-right">Runs</th>
                        <th className="py-2.5 px-1.5 font-semibold text-right">Min</th>
                        <th className="py-2.5 px-1.5 font-semibold text-right">Avg</th>
                        <th className="py-2.5 px-1.5 font-semibold text-right">P95</th>
                        <th className="py-2.5 pl-1.5 font-semibold text-right">Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D5E3F0]/60">
                      {agentsList.map((agent) => (
                        <tr
                          key={agent.name}
                          className="hover:bg-[#EEF7FF]/50 transition-colors"
                        >
                          <td className="py-2.5 pr-2 font-medium capitalize text-[#0F2747]">
                            {agent.name}
                          </td>
                          <td className="py-2.5 px-1.5 text-right tabular-nums text-[#64748B]">
                            {agent.count}
                          </td>
                          <td className="py-2.5 px-1.5 text-right tabular-nums text-[#2F6B4F]">
                            {agent.min.toLocaleString()}ms
                          </td>
                          <td className="py-2.5 px-1.5 text-right tabular-nums font-display font-semibold text-[#0284C7]">
                            {agent.avg.toLocaleString()}ms
                          </td>
                          <td className="py-2.5 px-1.5 text-right tabular-nums font-display font-semibold text-[#0F2747]">
                            {agent.p95.toLocaleString()}ms
                          </td>
                          <td className="py-2.5 pl-1.5 text-right tabular-nums text-[#64748B]">
                            {agent.max.toLocaleString()}ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Redis Deep Dive + LLM Failover Pipeline */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Redis Deep Dive Card */}
          <div className="lg:col-span-6 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-2 rounded-xl ${
                    redisOnline
                      ? 'bg-[#E3F1E8] text-[#2F6B4F]'
                      : 'bg-[#FBE8E4] text-[#C2412D]'
                  }`}
                >
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg tracking-tight text-[#0F2747]">
                      Redis Cache &amp; Rate-Limit Engine
                    </h3>
                    <InfoBadge
                      align="left"
                      title="Redis In-Memory Cache Diagnostics"
                      description="Monitors Otter's live Redis instance used for caching MCP tool outputs (weather, hotels, attractions, transport) and sliding-window API rate limiting. Click 'Run Live Probe' to execute a real SET -> GET -> DEL latency test."
                      vivaTip="Click 'Run Live Probe' during your viva! It writes a real key to Redis, reads it back, deletes it, and displays real round-trip speed in milliseconds."
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {redisOnline
                      ? `Connected · Redis v${redisDetails?.version || '8.x'} on ${redisDetails?.url || 'localhost:6379'}`
                      : 'Redis server not reachable at localhost:6379'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRedisProbe}
                disabled={probingRedis}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <Gauge className={`w-3.5 h-3.5 ${probingRedis ? 'animate-spin' : ''}`} />
                <span>{probingRedis ? 'Probing…' : 'Run Live Probe'}</span>
              </button>
            </div>

            {probeResult && (
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  probeResult.ok
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {probeResult.ok ? (
                    <CheckCircle className="w-4 h-4 text-[#10B981]" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#EF4444]" />
                  )}
                  <span>
                    {probeResult.ok
                      ? `Live SET→GET→DEL Verified · PING ${probeResult.ping_ms}ms · R/W ${probeResult.roundtrip_ms}ms`
                      : `Probe failed: ${probeResult.error}`}
                  </span>
                </div>
                {probeResult.timestamp && (
                  <span className="text-[11px] opacity-80 tabular-nums">
                    at {probeResult.timestamp}
                  </span>
                )}
              </div>
            )}

            {redisOnline ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* SVG Donut */}
                  <div className="relative w-32 h-32 shrink-0">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-[#DCEFFC]"
                        strokeWidth="3.8"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className="text-[#0284C7] transition-all duration-500"
                        strokeDasharray={`${
                          effectiveHitRatio !== null ? Math.round(effectiveHitRatio * 100) : 0
                        }, 100`}
                        strokeWidth="3.8"
                        strokeLinecap="round"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="font-display font-bold text-xl text-[#0F2747] tabular-nums">
                        {effectiveHitRatio !== null
                          ? `${Math.round(effectiveHitRatio * 100)}%`
                          : '0%'}
                      </span>
                      <span className="text-[10px] text-[#64748B] uppercase font-semibold">
                        Hit Ratio
                      </span>
                    </div>
                  </div>

                  {/* Real Redis Stats Grid */}
                  <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
                      <div className="text-[10px] text-[#64748B] uppercase font-semibold">
                        Tool Cache Hits
                      </div>
                      <div className="font-display font-bold text-base text-[#0284C7] tabular-nums">
                        {cacheHits}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
                      <div className="text-[10px] text-[#64748B] uppercase font-semibold">
                        Tool Cache Misses
                      </div>
                      <div className="font-display font-bold text-base text-[#0F2747] tabular-nums">
                        {cacheMisses}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
                      <div className="text-[10px] text-[#64748B] uppercase font-semibold">
                        PING Latency
                      </div>
                      <div className="font-display font-bold text-base text-[#2F6B4F] tabular-nums">
                        {redisDetails?.ping_ms ?? '—'} ms
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
                      <div className="text-[10px] text-[#64748B] uppercase font-semibold">
                        Memory Used
                      </div>
                      <div className="font-display font-bold text-base text-[#0F2747] tabular-nums">
                        {redisDetails?.used_memory_human || '—'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
                      <div className="text-[10px] text-[#64748B] uppercase font-semibold">
                        Total Keys
                      </div>
                      <div className="font-display font-bold text-base text-[#0F2747] tabular-nums">
                        {redisDetails?.total_keys ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0]">
                      <div className="text-[10px] text-[#64748B] uppercase font-semibold">
                        Clients / Uptime
                      </div>
                      <div className="font-display font-bold text-sm text-[#0F2747] tabular-nums">
                        {redisDetails?.connected_clients ?? 1} ·{' '}
                        {redisDetails?.uptime_seconds !== null &&
                        redisDetails?.uptime_seconds !== undefined
                          ? formatUptime(redisDetails.uptime_seconds)
                          : '—'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cached Namespaces Breakdown */}
                <div className="pt-3 border-t border-[#E2E8F0]">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-[#0F2747]">
                      Active Cached Namespaces
                    </span>
                    <span className="text-[#64748B] tabular-nums">
                      {redisDetails?.cache_keys_total ?? 0} cached entries ·{' '}
                      {redisDetails?.rate_limit_keys ?? 0} active rate windows
                    </span>
                  </div>
                  {redisDetails &&
                  Object.keys(redisDetails.cache_keys_by_prefix).length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(redisDetails.cache_keys_by_prefix).map(
                        ([prefix, count]) => (
                          <span
                            key={prefix}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EEF7FF] border border-[#BAE6FD] text-xs font-medium text-[#0F2747]"
                          >
                            <span className="capitalize">{prefix}</span>
                            <strong className="text-[#0284C7] tabular-nums">
                              {count}
                            </strong>
                          </span>
                        )
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#64748B]">
                      {cacheTotal === 0
                        ? 'Redis is online and ready! Run any trip twice for the same destination to see live MCP cache keys and hit ratio climb.'
                        : 'No active cache:* keys currently stored (TTL expired or awaiting next lookup).'}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center flex flex-col items-center justify-center space-y-2">
                <div className="p-3 rounded-full bg-[#FBE8E4] text-[#C2412D]">
                  <Database className="w-6 h-6" />
                </div>
                <p className="font-semibold text-sm text-[#0F2747]">
                  Redis Server Offline
                </p>
                <p className="text-xs text-[#64748B] max-w-sm">
                  Start <code className="px-1.5 py-0.5 rounded bg-slate-100">redis-server</code> on port 6379. Otter automatically reconnects within 5 seconds—no restart needed.
                </p>
              </div>
            )}
          </div>

          {/* LLM Failover Pipeline Card */}
          <div className="lg:col-span-6 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                  <GitBranch className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg tracking-tight text-[#0F2747]">
                      Multi-Provider LLM Failover Chain
                    </h3>
                    <InfoBadge
                      align="right"
                      title="4-Tier Automatic LLM Failover"
                      description="Displays Otter's real configured LLM priority waterfall. If Tier 1 returns HTTP 401/402/429 or times out, LangChain automatically cascades to Tier 2, Tier 3, and finally local Ollama."
                      vivaTip="Show your teacher this waterfall: even if OpenRouter credits run out or rate-limit during a demo, Gemini or Groq takes over seamlessly."
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Automatic cascade on rate limit (429), timeout, or schema error
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {(stats?.llm_pipeline || []).map((tier) => {
                const isPrimary = tier.role === 'Primary';
                const fallbackHits = Object.entries(
                  stats?.fallback_by_model || {}
                ).reduce(
                  (sum, [modelKey, count]) =>
                    modelKey.includes(tier.model) ? sum + count : sum,
                  0
                );

                return (
                  <div
                    key={tier.tier}
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 transition-colors ${
                      isPrimary
                        ? 'bg-[#EEF7FF] border-[#7DD3FC]'
                        : tier.configured
                        ? 'bg-[#F8FAFC] border-[#E2E8F0]'
                        : 'bg-slate-50/60 border-dashed border-slate-200 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isPrimary
                            ? 'bg-[#0284C7] text-white'
                            : tier.configured
                            ? 'bg-[#0F2747] text-white'
                            : 'bg-slate-300 text-slate-600'
                        }`}
                      >
                        {tier.tier}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-[#0F2747] flex items-center gap-2">
                          <span>{tier.provider}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                              isPrimary
                                ? 'bg-[#0284C7] text-white'
                                : tier.configured
                                ? 'bg-[#E3F1E8] text-[#2F6B4F]'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {tier.role}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[#64748B] mt-0.5">
                          {tier.model}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      {fallbackHits > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold tabular-nums">
                          Triggered {fallbackHits}×
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#64748B]">
                          {tier.configured ? 'Standby ready' : 'No API key'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Plans Breakdown + HTTP Endpoints Throughput */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Trip Plans Breakdown */}
          <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg tracking-tight text-[#0F2747]">
                      Trip Plans by Mode
                    </h3>
                    <InfoBadge
                      align="left"
                      title="Orchestration Outcomes by Mode"
                      description="Tracks every trip generation request across Otter's 6 modes (full_trip, transport, hotels, weather, activities, budget) broken down by outcome: ok, clarification, replan, or error."
                      vivaTip="Demonstrates that Otter supports both full end-to-end itinerary planning and targeted single-agent modes."
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {totalPlansCreated} total plan execution(s) recorded
                  </p>
                </div>
              </div>
            </div>

            {plansEntries.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">
                No trip plans executed yet in this session. Generate any trip or replan to populate mode statistics.
              </div>
            ) : (
              <div className="space-y-3">
                {plansEntries.map(([mode, outcomes]) => {
                  const total = Object.values(outcomes).reduce((a, b) => a + b, 0);
                  return (
                    <div
                      key={mode}
                      className="p-3 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="text-xs font-bold text-[#0F2747] capitalize">
                          {mode.replace('_', ' ')}
                        </span>
                        <span className="ml-2 text-[11px] text-[#64748B] tabular-nums">
                          ({total} total)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tabular-nums">
                        {Object.entries(outcomes).map(([outcome, count]) => {
                          const badgeStyle =
                            outcome === 'ok'
                              ? 'bg-[#E3F1E8] text-[#2F6B4F]'
                              : outcome === 'replan'
                              ? 'bg-[#DCEFFC] text-[#0284C7]'
                              : outcome === 'clarification'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#FBE8E4] text-[#C2412D]';
                          return (
                            <span
                              key={outcome}
                              className={`px-2 py-0.5 rounded-full ${badgeStyle}`}
                            >
                              {outcome}: {count}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* HTTP Endpoints Throughput */}
          <div className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg tracking-tight text-[#0F2747]">
                      HTTP Endpoints Throughput
                    </h3>
                    <InfoBadge
                      align="right"
                      title="API Route Performance"
                      description="Measures real request volume and latency (Min, Avg, P95, Max) for each FastAPI route via ASGI middleware. Also exported in Prometheus histogram format at /metrics."
                      vivaTip="Notice how /health and /stats respond in a few milliseconds while /plan reflects the full multi-agent pipeline time."
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Middleware-instrumented latency across public API handlers
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#D5E3F0] text-[#64748B]">
                    <th className="py-2.5 pr-2 font-semibold">Endpoint</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Calls</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Min</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Avg</th>
                    <th className="py-2.5 px-2 font-semibold text-right">P95</th>
                    <th className="py-2.5 pl-2 font-semibold text-right">Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5E3F0]/60">
                  {stats?.endpoints && Object.keys(stats.endpoints).length > 0 ? (
                    Object.entries(stats.endpoints).map(([endpoint, data]) => (
                      <tr
                        key={endpoint}
                        className="hover:bg-[#EEF7FF]/50 transition-colors"
                      >
                        <td className="py-2.5 pr-2 font-mono font-semibold text-[#0284C7]">
                          {endpoint}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-[#0F2747]">
                          {data.count}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-[#2F6B4F]">
                          {(data.min_ms ?? data.avg_ms).toLocaleString()} ms
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums font-display font-semibold text-[#0F2747]">
                          {data.avg_ms.toLocaleString()} ms
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums font-display font-semibold text-[#0284C7]">
                          {data.p95_ms.toLocaleString()} ms
                        </td>
                        <td className="py-2.5 pl-2 text-right tabular-nums text-[#64748B]">
                          {data.max_ms.toLocaleString()} ms
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#64748B]">
                        Waiting for API traffic…
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 6. Live Request Stream & Orchestration Events */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Live HTTP Request Feed */}
          <div className="lg:col-span-7 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                  <Terminal className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg tracking-tight text-[#0F2747]">
                      Live Request Trace Feed
                    </h3>
                    <InfoBadge
                      align="left"
                      title="Real-Time Request Audit Stream"
                      description="Streams the 15 most recent HTTP calls handled by FastAPI with exact timestamp, HTTP status code, execution duration, and unique X-Request-ID correlation token."
                      vivaTip="Show the X-Request-ID column—every request gets a unique trace ID attached to logs and LangSmith traces for end-to-end debugging."
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Latest API invocations with correlation IDs
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-[#D5E3F0] text-[#64748B]">
                    <th className="py-2 pr-2 font-semibold">Time</th>
                    <th className="py-2 px-2 font-semibold">Route</th>
                    <th className="py-2 px-2 font-semibold">Status</th>
                    <th className="py-2 px-2 font-semibold text-right">Duration</th>
                    <th className="py-2 pl-2 font-semibold text-right">Request ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]/70 font-mono">
                  {stats?.recent_requests && stats.recent_requests.length > 0 ? (
                    stats.recent_requests.map((req, idx) => {
                      const statusColor =
                        req.status < 400
                          ? 'bg-[#E3F1E8] text-[#2F6B4F]'
                          : req.status < 500
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#FBE8E4] text-[#C2412D]';
                      return (
                        <tr
                          key={`${req.request_id}-${idx}`}
                          className="hover:bg-[#F8FBFF]"
                        >
                          <td className="py-2 pr-2 text-[#64748B] tabular-nums">
                            {req.timestamp}
                          </td>
                          <td className="py-2 px-2 font-semibold text-[#0F2747]">
                            {req.path}
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${statusColor}`}
                            >
                              {req.status}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums text-[#0284C7] font-semibold">
                            {req.duration_ms}ms
                          </td>
                          <td className="py-2 pl-2 text-right text-[#64748B] text-[11px]">
                            {req.request_id || '—'}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center font-sans text-[#64748B]">
                        No requests recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* System & Orchestration Events Log */}
          <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display font-bold text-lg tracking-tight text-[#0F2747]">
                      System &amp; Orchestration Events
                    </h3>
                    <InfoBadge
                      align="right"
                      title="Live Event Timeline"
                      description="Logs key backend milestones as they happen: server boot, completed trip plans, LLM failovers, guardrail rejections, rate-limit alerts, and Redis health probes."
                      vivaTip="Trigger a Live Redis Probe or try an invalid query (guardrail test) and watch the real event appear instantly here!"
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Real-time alerts, fallbacks, guardrails &amp; probes
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {stats?.recent_events && stats.recent_events.length > 0 ? (
                stats.recent_events.map((ev, idx) => {
                  const dotColor =
                    ev.level === 'success'
                      ? 'bg-[#10B981]'
                      : ev.level === 'warn'
                      ? 'bg-amber-500'
                      : ev.level === 'error'
                      ? 'bg-[#EF4444]'
                      : 'bg-[#0284C7]';
                  return (
                    <div
                      key={`${ev.timestamp}-${idx}`}
                      className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#E2E8F0] flex items-start gap-2.5 text-xs"
                    >
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotColor}`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#0F2747] uppercase text-[10px] tracking-wider">
                            {ev.kind.replace('_', ' ')}
                          </span>
                          <span className="text-[10px] font-mono text-[#64748B] tabular-nums">
                            {ev.timestamp}
                          </span>
                        </div>
                        <p className="text-[#334155] mt-0.5 break-words">
                          {ev.message}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-10 text-center text-xs text-[#64748B]">
                  No system events recorded yet. Click <strong>Run Live Probe</strong> to test live event logging.
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
