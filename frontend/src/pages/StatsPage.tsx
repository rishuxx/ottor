/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { StatsResponse, HealthResponse } from '../types';
import { getStats, getHealth } from '../api';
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
} from 'lucide-react';

export const StatsPage: React.FC = () => {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [statsUnavailable, setStatsUnavailable] = useState(false);

  const fetchData = async (manual = false) => {
    if (manual) setIsRefreshing(true);
    try {
      const [statsResult, healthResult] = await Promise.allSettled([getStats(), getHealth()]);
      setHealth(healthResult.status === 'fulfilled' ? healthResult.value : null);
      setStatsUnavailable(statsResult.status === 'rejected');
      if (statsResult.status === 'fulfilled') {
        setStats(statsResult.value);
        setLastUpdated(new Date());
      }
    } finally {
      if (manual) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    const timer = setInterval(() => fetchData(false), 10000);
    return () => clearInterval(timer);
  }, []);

  // Compute max latency for bar chart scaling
  const agentsList = stats?.agents
    ? Object.entries(stats.agents).map(([name, data]) => ({
        name,
        avg: data.avg_ms,
        p95: data.p95_ms,
        count: data.count,
      }))
    : [];

  const maxLatency = Math.max(
    1000,
    ...agentsList.map((a) => Math.max(a.avg, a.p95))
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
      {/* Clean White Header Zone */}
      <section className="w-full pt-24 pb-8 px-4 sm:px-8 lg:px-12 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1831px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="font-serif italic text-[#0284C7] text-2xl sm:text-3xl select-none">
                Live
              </span>
              <h1 className="font-display text-2xl sm:text-4xl md:text-5xl tracking-tight text-[#0F172A]">
                System Monitoring
              </h1>
            </div>
            <p className="text-sm sm:text-base text-[#64748B] max-w-xl">
              Telemetry, latency percentiles, and multi-agent health for Otter's real-time orchestration engine.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569]">
              <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>
                {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Awaiting telemetry'}
              </span>
            </div>

            <button
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F172A] hover:bg-[#0284C7] text-white font-sans text-xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing…' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Light Paper Monitoring Data Dashboard */}
      <main className="flex-1 w-full max-w-[1831px] mx-auto px-4 sm:px-8 lg:px-12 py-10 space-y-10">
        {statsUnavailable && (
          <p role="status" className="text-sm font-medium text-amber-800">
            {stats ? 'Telemetry unavailable. Showing the last successful update.' : 'Telemetry unavailable.'}
          </p>
        )}
        {/* 1. 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Uptime */}
          <div className="p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider block mb-1">
                System Uptime
              </span>
              <div className="font-display font-bold text-2xl sm:text-3xl text-[#0F2747] tabular-nums">
                {stats ? formatUptime(stats.uptime_seconds) : '—'}
              </div>
              <span className="text-[11px] text-[#2F6B4F] font-semibold mt-1 flex items-center gap-1">
                {health?.status === 'ok' ? (
                  <><CheckCircle className="w-3 h-3" /> Process healthy</>
                ) : health || statsUnavailable ? 'Backend health unavailable' : 'Checking backend health'}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          {/* Total Requests */}
          <div className="p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider block mb-1">
                Total Requests
              </span>
              <div className="font-display font-bold text-2xl sm:text-3xl text-[#0F2747] tabular-nums">
                {stats ? stats.requests.toLocaleString() : '—'}
              </div>
              <span className="text-[11px] text-[#64748B] mt-1 block">
                Across all active routes
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
              <Send className="w-6 h-6" />
            </div>
          </div>

          {/* Error Count */}
          <div className="p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider block mb-1">
                Error Count
              </span>
              <div
                className={`font-display font-bold text-2xl sm:text-3xl tabular-nums ${
                  stats && stats.errors > 0 ? 'text-[#C2412D]' : 'text-[#0F2747]'
                }`}
              >
                {stats ? stats.errors.toLocaleString() : '—'}
              </div>
              <span
                className={`text-[11px] font-semibold mt-1 flex items-center gap-1 ${
                  stats && stats.errors > 0 ? 'text-[#C2412D]' : 'text-[#2F6B4F]'
                }`}
              >
                {stats && stats.errors > 0 ? 'Review log exceptions' : 'Zero unhandled errors'}
              </span>
            </div>
            <div
              className={`p-3.5 rounded-xl ${
                stats && stats.errors > 0
                  ? 'bg-[#FBE8E4] text-[#C2412D]'
                  : 'bg-[#E3F1E8] text-[#2F6B4F]'
              }`}
            >
              <AlertOctagon className="w-6 h-6" />
            </div>
          </div>

          {/* LLM Fallbacks */}
          <div className="p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider block mb-1">
                LLM Fallbacks
              </span>
              <div className="font-display font-bold text-2xl sm:text-3xl text-[#0284C7] tabular-nums">
                {stats ? stats.llm_fallbacks.toLocaleString() : '—'}
              </div>
              <span className="text-[11px] text-[#64748B] mt-1 block">
                Model: {stats?.model || 'gpt-oss-20b'}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-[#DCEFFC] text-[#0284C7]">
              <Cpu className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* 2. Latency Section (Hand-Built Bar Chart & Compact Table) */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
              <BarChart2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-xl tracking-tight text-[#0F2747]">
                Agent Execution Latencies (Avg vs P95)
              </h2>
              <p className="text-xs text-[#64748B]">
                Breakdown in milliseconds for the 7 specialized travel planner agents
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Hand-built Bar Chart */}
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

              <div className="space-y-4">
                {agentsList.map((agent) => {
                  const avgWidth = Math.max(2, Math.round((agent.avg / maxLatency) * 100));
                  const p95Width = Math.max(2, Math.round((agent.p95 / maxLatency) * 100));

                  return (
                    <div key={agent.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#0F2747]">
                        <span className="capitalize">{agent.name} agent</span>
                        <span className="text-[#64748B] tabular-nums font-display font-semibold text-[11px]">
                          avg: {agent.avg.toLocaleString()}ms · p95: {agent.p95.toLocaleString()}ms
                        </span>
                      </div>

                      {/* Bar tracks */}
                      <div className="space-y-1">
                        {/* Avg bar */}
                        <div className="w-full h-2.5 bg-[#EEF7FF] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0284C7] rounded-full transition-all duration-500"
                            style={{ width: `${avgWidth}%` }}
                            title={`Avg: ${agent.avg}ms`}
                          />
                        </div>
                        {/* P95 bar */}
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
            </div>

            {/* Compact Latency Table */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between overflow-x-auto">
              <div>
                <h3 className="font-bold text-sm text-[#0F2747] uppercase tracking-wider mb-3">
                  Telemetry Metrics Table
                </h3>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#D5E3F0] text-[#64748B]">
                      <th className="py-2.5 pr-2 font-semibold">Agent</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Runs</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Avg</th>
                      <th className="py-2.5 pl-2 font-semibold text-right">P95</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D5E3F0]/60">
                    {agentsList.map((agent) => (
                      <tr key={agent.name} className="hover:bg-[#EEF7FF]/50 transition-colors">
                        <td className="py-2.5 pr-2 font-medium capitalize text-[#0F2747]">
                          {agent.name}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-[#64748B]">
                          {agent.count}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums font-display font-semibold font-medium text-[#0284C7]">
                          {agent.avg}ms
                        </td>
                        <td className="py-2.5 pl-2 text-right tabular-nums font-display font-semibold font-medium text-[#0F2747]">
                          {agent.p95}ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Cache Hit Ratio & Endpoints */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Cache Donut Card */}
          <div className="md:col-span-5 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-sans font-bold text-lg tracking-tight text-[#0F2747]">
                  Redis Cache Ratio
                </h3>
                <p className="text-xs text-[#64748B]">Memory key-value cache layer</p>
              </div>
            </div>

            {health?.redis && stats?.cache && stats.cache.hit_ratio !== null ? (
              <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-4">
                {/* SVG Donut */}
                <div className="relative w-32 h-32">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-[#DCEFFC]"
                      strokeWidth="3.8"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-[#0284C7]"
                      strokeDasharray={`${(stats.cache.hit_ratio || 0) * 100}, 100`}
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-display font-bold text-xl text-[#0F2747]">
                      {Math.round((stats.cache.hit_ratio || 0) * 100)}%
                    </span>
                    <span className="text-[10px] text-[#64748B] uppercase">Hit Ratio</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                    <span className="text-[#64748B]">Hits:</span>
                    <strong className="text-[#0F2747] tabular-nums font-display font-semibold">{stats.cache.hits}</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#DCEFFC]" />
                    <span className="text-[#64748B]">Misses:</span>
                    <strong className="text-[#0F2747] tabular-nums font-display font-semibold">{stats.cache.misses}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center flex flex-col items-center justify-center space-y-2">
                <div className="p-3 rounded-full bg-[#EEF7FF] text-[#64748B]">
                  <Database className="w-6 h-6" />
                </div>
                {health?.status === 'ok' ? (
                  <>
                    <p className="font-semibold text-sm text-[#0F2747]">
                      {health.redis ? 'Cache statistics unavailable' : 'Redis disabled'}
                    </p>
                    <p className="text-xs text-[#64748B] max-w-xs">Plan storage uses {health.plan_storage}.</p>
                  </>
                ) : (
                  <p className="font-semibold text-sm text-[#0F2747]">Cache status unavailable</p>
                )}
              </div>
            )}
          </div>

          {/* Endpoints Table */}
          <div className="md:col-span-7 p-6 rounded-2xl bg-white border border-[#D5E3F0] shadow-card">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-sans font-bold text-lg tracking-tight text-[#0F2747]">
                  HTTP Endpoints Throughput
                </h3>
                <p className="text-xs text-[#64748B]">Latency metrics across public API handlers</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#D5E3F0] text-[#64748B]">
                    <th className="py-2.5 pr-2 font-semibold">Endpoint</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Invocations</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Avg Latency</th>
                    <th className="py-2.5 pl-2 font-semibold text-right">P95 Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5E3F0]/60">
                  {stats?.endpoints &&
                    Object.entries(stats.endpoints).map(([endpoint, data]) => (
                      <tr key={endpoint} className="hover:bg-[#EEF7FF]/50 transition-colors">
                        <td className="py-2.5 pr-2 font-display font-semibold font-semibold text-[#0284C7]">
                          {endpoint}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums text-[#0F2747]">
                          {data.count}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums font-display font-semibold text-[#0F2747]">
                          {data.avg_ms.toLocaleString()} ms
                        </td>
                        <td className="py-2.5 pl-2 text-right tabular-nums font-display font-semibold text-[#64748B]">
                          {data.p95_ms.toLocaleString()} ms
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};


