/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from 'react';
import { HealthResponse, PlanMode } from '../types';
import { ArrowRight, Search, Loader2 } from 'lucide-react';

interface HeroProps {
  health?: HealthResponse | null;
  mode: PlanMode;
  onSelectMode: (mode: PlanMode) => void;
  query: string;
  onQueryChange: (q: string) => void;
  onSubmit: (e?: React.FormEvent, customQuery?: string) => void;
  isLoading: boolean;
}

const SAMPLE_QUERIES = [
  'pune se goa 5 din 2 log 60k budget, beaches',
  'delhi to shimla 3 days 2 people 25k',
  'mumbai to manali 6 days luxury style',
];

export const Hero: React.FC<HeroProps> = ({
  query,
  onQueryChange,
  onSubmit,
  isLoading,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChipClick = (sample: string) => {
    onQueryChange(sample);
    onSubmit(undefined, sample);
  };

  return (
    <section className="relative z-10 w-full bg-transparent text-white pt-24 sm:pt-28 pb-8 px-4 sm:px-8 lg:px-12">
      <div className="max-w-4xl mx-auto flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/35 text-xs text-white shadow-sm mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-[#DDD6FE]" />
          <span>AI Travel Concierge & Interactive Route Map</span>
        </div>

        <h1 className="font-display text-[clamp(2.25rem,6vw,4.5rem)] leading-[1.08] tracking-[-0.02em] text-white drop-shadow-[0_2px_14px_rgba(24,16,48,0.35)] select-none mb-5">
          Your AI travel companion for{' '}
          <span className="text-[#DDD6FE] whitespace-nowrap">( India )</span>
        </h1>

        <p className="max-w-2xl text-sm sm:text-base md:text-lg text-white/95 drop-shadow-[0_1px_8px_rgba(24,16,48,0.3)] mb-8 leading-relaxed">
          Type a trip in plain English or Hinglish. Explore routes on an interactive map, hotels, weather, visual highlights, budget, and day-by-day plans across dedicated pages.
        </p>

        {/* Frosted Elevated Search Bar */}
        <div className="w-full max-w-3xl mb-5">
          <form
            onSubmit={onSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-center rounded-2xl sm:rounded-full bg-white/95 backdrop-blur-xl p-2 shadow-2xl shadow-[#1E1038]/35 border border-[#DDD6FE]/90 focus-within:border-[#8B5CF6] focus-within:ring-2 focus-within:ring-[#A78BFA]/35 transition-all duration-200 gap-2 sm:gap-0"
          >
            <div className="flex items-center flex-1 min-w-0">
              <div className="pl-3.5 text-[#7C3AED] shrink-0">
                <Search className="w-5 h-5" />
              </div>

              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="e.g., delhi to shimla 3 days 2 people 25k"
                disabled={isLoading}
                className="w-full bg-transparent px-3 sm:px-4 py-2.5 sm:py-3 text-sm sm:text-base text-[#2E1065] placeholder-[#7C6A9E] focus:outline-none disabled:opacity-50 min-w-0"
              />
            </div>

            <button
              type="submit"
              disabled={!query.trim() || isLoading}
              className="flex items-center justify-center gap-2 px-6 sm:px-7 py-3 rounded-xl sm:rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 shadow-md shadow-[#8B5CF6]/25"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Planning...</span>
                </>
              ) : (
                <>
                  <span>Plan Trip</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Sample Query Chips */}
        <div className="flex items-center justify-center flex-wrap gap-2 text-xs text-white/90 max-w-3xl">
          <span className="text-white/75 text-[11px] uppercase tracking-wider mr-1 drop-shadow-sm">
            Try:
          </span>
          {SAMPLE_QUERIES.map((sample, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleChipClick(sample)}
              className="px-3.5 py-1.5 rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-md text-white border border-white/30 hover:border-[#DDD6FE] text-xs transition-colors cursor-pointer text-left truncate max-w-[280px] sm:max-w-none shadow-sm"
            >
              "{sample}"
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
