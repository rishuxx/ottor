/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { TripInfo } from '../types';
import { formatINR } from '../utils/formatters';
import { Users, Calendar, Printer, ArrowUpCircle, Tag, ArrowRight } from 'lucide-react';

interface TripSummaryProps {
  trip: TripInfo;
  onPlanAnother: () => void;
}

export const TripSummary: React.FC<TripSummaryProps> = ({ trip, onPlanAnother }) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="w-full rounded-2xl bg-white text-[#0F172A] p-5 sm:p-6 shadow-card border border-[#E2E8F0] card-print">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        {/* Route & Duration */}
        <div className="space-y-2.5">
          <div className="flex items-center flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#0284C7] text-xs uppercase tracking-wider">
              {trip.travel_style || 'Mid-range'} Travel Style
            </span>
            {trip.interests && trip.interests.length > 0 && (
              <span className="text-xs text-[#64748B] flex items-center gap-1">
                <Tag className="w-3 h-3 text-[#0284C7]" />
                {trip.interests.join(', ')}
              </span>
            )}
          </div>

          <h2 className="font-display text-2xl sm:text-3xl leading-tight tracking-tight flex items-center flex-wrap gap-2.5 text-[#0F172A]">
            {trip.origin ? (
              <>
                <span>{trip.origin}</span>
                <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 text-[#0284C7] shrink-0" />
                <span>{trip.destination}</span>
              </>
            ) : (
              <span>{trip.destination}</span>
            )}
          </h2>

          <div className="flex items-center flex-wrap gap-4 text-xs sm:text-sm text-[#475569]">
            {trip.days ? (
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#0284C7]" />
                <span>{trip.days} Days</span>
                {trip.start_date && (
                  <span className="text-[#64748B]">· Starting {trip.start_date}</span>
                )}
              </div>
            ) : null}
            {trip.travelers ? (
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#0284C7]" />
                <span>{trip.travelers} Traveler{trip.travelers > 1 ? 's' : ''}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Budget & Actions */}
        <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 pt-4 md:pt-0 border-t md:border-t-0 border-[#E2E8F0]">
          <div className="text-left md:text-right">
            <span className="text-xs text-[#64748B] uppercase tracking-wider block">
              {trip.budget_inr ? 'Total Estimated Budget' : 'Trip Budget'}
            </span>
            <span className="font-display text-2xl sm:text-3xl text-[#0F172A] tracking-tight tabular-nums">
              {trip.budget_inr ? formatINR(trip.budget_inr) : 'Flexible'}
            </span>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs text-[#0F172A] border border-[#E2E8F0] transition-colors cursor-pointer"
              title="Download or Print Plan"
            >
              <Printer className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Print</span>
            </button>
            <button
              onClick={onPlanAnother}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-[#0284C7] text-xs text-white transition-colors cursor-pointer"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              <span>New Search</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
