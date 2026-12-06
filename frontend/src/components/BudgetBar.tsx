/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BudgetData } from '../types';
import { formatINR } from '../utils/formatters';
import {
  Wallet,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Train,
  Hotel,
  Utensils,
  Camera,
} from 'lucide-react';

interface BudgetBarProps {
  budget: BudgetData;
}

export const BudgetBar: React.FC<BudgetBarProps> = ({ budget }) => {
  if (!budget) return null;

  const totalSpent = budget.total || 1;
  const transportPct = Math.round((budget.transport / totalSpent) * 100);
  const hotelPct = Math.round((budget.hotel / totalSpent) * 100);
  const foodPct = Math.round((budget.food / totalSpent) * 100);
  const activitiesPct = Math.max(0, 100 - (transportPct + hotelPct + foodPct));

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-xl tracking-tight text-[#0F2747]">
              Budget Breakdown & Analysis
            </h3>
            <p className="text-xs text-[#64748B]">
              {budget.limit ? `Cap: ${formatINR(budget.limit)} · ` : ''}Current Estimated Total: {formatINR(budget.total)}
            </p>
          </div>
        </div>

        {/* Status Badge */}
        <div>
          {!budget.over_budget ? (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E3F1E8] text-[#2F6B4F] text-xs font-bold border border-[#2F6B4F]/20 shadow-sm">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {budget.difference !== null && budget.difference !== undefined
                  ? `Within Budget · Savings ${formatINR(budget.difference)}`
                  : 'Within Budget'}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FBE8E4] text-[#C2412D] text-xs font-bold border border-[#C2412D]/20 shadow-sm">
              <AlertTriangle className="w-4 h-4" />
              <span>Over Budget by {formatINR(Math.abs(budget.difference ?? 0))}</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Budget Card */}
      <div className="rounded-2xl bg-white border border-[#D5E3F0] p-6 shadow-card space-y-6 card-print">
        {/* Stacked Progress Bar */}
        <div>
          <div className="flex items-center justify-between text-xs text-[#64748B] mb-2 font-medium">
            <span>Expenses Composition</span>
            <span className="tabular-nums font-semibold text-[#0F2747]">
              {formatINR(budget.total)}{budget.limit ? ` / ${formatINR(budget.limit)} limit` : ''}
            </span>
          </div>

          <div className="w-full h-4 bg-[#EEF7FF] rounded-full overflow-hidden flex shadow-inner">
            <div
              title={`Transport: ${formatINR(budget.transport)} (${transportPct}%)`}
              className="h-full bg-[#075985] transition-all duration-500 hover:opacity-90"
              style={{ width: `${transportPct}%` }}
            />
            <div
              title={`Hotel: ${formatINR(budget.hotel)} (${hotelPct}%)`}
              className="h-full bg-[#0284C7] transition-all duration-500 hover:opacity-90"
              style={{ width: `${hotelPct}%` }}
            />
            <div
              title={`Food: ${formatINR(budget.food)} (${foodPct}%)`}
              className="h-full bg-[#38BDF8] transition-all duration-500 hover:opacity-90"
              style={{ width: `${foodPct}%` }}
            />
            <div
              title={`Activities: ${formatINR(budget.activities)} (${activitiesPct}%)`}
              className="h-full bg-[#7DD3FC] transition-all duration-500 hover:opacity-90"
              style={{ width: `${activitiesPct}%` }}
            />
          </div>
        </div>

        {/* Legend / Category breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          {/* Transport */}
          <div className="p-3.5 rounded-xl bg-[#EEF7FF]/60 border border-[#D5E3F0]">
            <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#075985] shrink-0" />
              <Train className="w-3.5 h-3.5 text-[#075985]" />
              <span className="font-semibold">Transport</span>
            </div>
            <div className="text-base font-bold text-[#0F2747] tabular-nums">
              {formatINR(budget.transport)}
            </div>
            <span className="text-[11px] text-[#64748B] truncate block">
              {budget.transport_option || 'Selected mode'}
            </span>
          </div>

          {/* Hotel */}
          <div className="p-3.5 rounded-xl bg-[#EEF7FF]/60 border border-[#D5E3F0]">
            <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] shrink-0" />
              <Hotel className="w-3.5 h-3.5 text-[#0284C7]" />
              <span className="font-semibold">Hotels & Stay</span>
            </div>
            <div className="text-base font-bold text-[#0F2747] tabular-nums">
              {formatINR(budget.hotel)}
            </div>
            <span className="text-[11px] text-[#64748B] block">
              {hotelPct}% of total
            </span>
          </div>

          {/* Food */}
          <div className="p-3.5 rounded-xl bg-[#EEF7FF]/60 border border-[#D5E3F0]">
            <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] shrink-0" />
              <Utensils className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span className="font-semibold">Food & Dining</span>
            </div>
            <div className="text-base font-bold text-[#0F2747] tabular-nums">
              {formatINR(budget.food)}
            </div>
            <span className="text-[11px] text-[#64748B] block">
              Daily estimate
            </span>
          </div>

          {/* Activities */}
          <div className="p-3.5 rounded-xl bg-[#EEF7FF]/60 border border-[#D5E3F0]">
            <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#7DD3FC] shrink-0" />
              <Camera className="w-3.5 h-3.5 text-[#7DD3FC]" />
              <span className="font-semibold">Sightseeing</span>
            </div>
            <div className="text-base font-bold text-[#0F2747] tabular-nums">
              {formatINR(budget.activities)}
            </div>
            <span className="text-[11px] text-[#64748B] block">
              Tickets & entry
            </span>
          </div>
        </div>

        {/* Money saving tips if over budget */}
        {budget.tips && budget.tips.length > 0 && (
          <div className="rounded-xl bg-[#FBE8E4]/60 border border-[#C2412D]/30 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#C2412D] uppercase tracking-wider">
              <Lightbulb className="w-4 h-4" />
              <span>Money-Saving Recommendations</span>
            </div>
            <ul className="space-y-1 text-xs text-[#0F2747] pl-2 list-disc list-inside">
              {budget.tips.map((tip, i) => (
                <li key={i} className="leading-relaxed">{tip}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};

