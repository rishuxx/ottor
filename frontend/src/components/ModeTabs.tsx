/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { PlanMode } from '../types';
import { ChevronLeft, ChevronRight, Compass, Train, Hotel, CloudSun, Landmark, Wallet } from 'lucide-react';

interface ModeTabsProps {
  selectedMode: PlanMode;
  onSelectMode: (mode: PlanMode) => void;
  disabled?: boolean;
  glass?: boolean;
}

const MODES: { value: PlanMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'full_trip', label: 'Full Trip', icon: Compass },
  { value: 'transport', label: 'Transport', icon: Train },
  { value: 'hotels', label: 'Hotels', icon: Hotel },
  { value: 'weather', label: 'Weather', icon: CloudSun },
  { value: 'activities', label: 'Attractions', icon: Landmark },
  { value: 'budget', label: 'Budget', icon: Wallet },
];

export const ModeTabs: React.FC<ModeTabsProps> = ({
  selectedMode,
  onSelectMode,
  disabled = false,
  glass = false,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = scrollContainerRef.current;
    if (el) {
      setCanScrollLeft(el.scrollLeft > 6);
      setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 6);
    }
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, []);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (el) {
      const scrollDistance = 220;
      el.scrollBy({
        left: direction === 'left' ? -scrollDistance : scrollDistance,
        behavior: 'smooth',
      });
      setTimeout(checkScroll, 300);
    }
  };

  return (
    <div className="relative w-full max-w-full flex items-center justify-center">
      {/* Scroll Left Button */}
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => handleScroll('left')}
          className="absolute -left-2 sm:-left-4 z-20 p-1.5 sm:p-2 rounded-full bg-[#0F2747]/90 text-white border border-[#38BDF8]/40 shadow-xl hover:bg-[#0284C7] transition-all cursor-pointer backdrop-blur-md"
          aria-label="Scroll left"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      {/* Scrollable Container */}
      <div
        ref={scrollContainerRef}
        onScroll={checkScroll}
        className="w-full flex items-center justify-start sm:justify-center overflow-x-auto no-scrollbar py-2 px-1 scroll-smooth"
      >
        <div
          className={`inline-flex items-center gap-1.5 p-1.5 rounded-full min-w-max ${
            glass
              ? 'bg-white/90 backdrop-blur-xl border border-white/60 shadow-xl shadow-slate-950/15'
              : 'bg-[#F8FAFC] border border-[#E2E8F0] shadow-sm'
          }`}
        >
          {MODES.map((mode) => {
            const active = selectedMode === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                disabled={disabled}
                onClick={() => onSelectMode(mode.value)}
                className={`flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#0F172A] text-white shadow-sm'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
                }`}
              >
                <mode.icon className="w-4 h-4 shrink-0" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scroll Right Button */}
      {canScrollRight && (
        <button
          type="button"
          onClick={() => handleScroll('right')}
          className="absolute -right-2 sm:-right-4 z-20 p-1.5 sm:p-2 rounded-full bg-[#0F2747]/90 text-white border border-[#38BDF8]/40 shadow-xl hover:bg-[#0284C7] transition-all cursor-pointer backdrop-blur-md"
          aria-label="Scroll right"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
