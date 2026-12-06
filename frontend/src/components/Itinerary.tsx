/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ItineraryDay, WeatherForecastDay } from '../types';
import { WeatherIcon } from './WeatherIcon';
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Sun,
  Umbrella,
  Sunrise,
  SunMedium,
  Sunset,
} from 'lucide-react';

interface ItineraryProps {
  itinerary: ItineraryDay[];
  weatherForecast?: WeatherForecastDay[];
}

interface ParsedDayPlan {
  morning?: string;
  afternoon?: string;
  evening?: string;
  general?: string;
}

function parseDayPlan(planText: string): ParsedDayPlan {
  const result: ParsedDayPlan = {};
  
  // Check for Morning: / Afternoon: / Evening: delimiters
  const morningMatch = planText.match(/Morning:\s*(.*?)(?=(Afternoon:|Evening:|$))/i);
  const afternoonMatch = planText.match(/Afternoon:\s*(.*?)(?=(Evening:|$))/i);
  const eveningMatch = planText.match(/Evening:\s*(.*?)$/i);

  if (morningMatch || afternoonMatch || eveningMatch) {
    if (morningMatch) result.morning = morningMatch[1].trim();
    if (afternoonMatch) result.afternoon = afternoonMatch[1].trim();
    if (eveningMatch) result.evening = eveningMatch[1].trim();
  } else {
    result.general = planText;
  }

  return result;
}

export const Itinerary: React.FC<ItineraryProps> = ({ itinerary, weatherForecast }) => {
  // Day 1 open by default (set containing 1)
  const [openDays, setOpenDays] = useState<Set<number>>(new Set([1]));

  const toggleDay = (dayNum: number) => {
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(dayNum)) {
        next.delete(dayNum);
      } else {
        next.add(dayNum);
      }
      return next;
    });
  };

  const expandAll = () => {
    setOpenDays(new Set(itinerary.map((d) => d.day)));
  };

  const collapseAll = () => {
    setOpenDays(new Set());
  };

  if (!itinerary || itinerary.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-xl tracking-tight text-[#0F2747]">
              Day-by-Day Journey Itinerary
            </h3>
            <p className="text-xs text-[#64748B]">
              {itinerary.length} Days Curated Experience
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={expandAll}
            className="text-xs font-semibold text-[#0284C7] hover:underline"
          >
            Expand All
          </button>
          <span className="text-gray-300">·</span>
          <button
            type="button"
            onClick={collapseAll}
            className="text-xs font-semibold text-[#64748B] hover:underline"
          >
            Collapse All
          </button>
        </div>
      </div>

      {/* Accordion list */}
      <div className="space-y-3">
        {itinerary.map((dayItem) => {
          const isOpen = openDays.has(dayItem.day);
          const dayWeather = weatherForecast && weatherForecast[dayItem.day - 1];

          // Determine if day is predominantly indoor or outdoor
          const isHighRain = dayWeather && dayWeather.rain_chance_pct > 65;
          const mentionsIndoor =
            dayItem.plan.toLowerCase().includes('indoor') ||
            dayItem.plan.toLowerCase().includes('museum') ||
            dayItem.plan.toLowerCase().includes('basilica') ||
            dayItem.plan.toLowerCase().includes('temple');
          const isIndoorPlan = isHighRain || mentionsIndoor;

          const parsed = parseDayPlan(dayItem.plan);

          return (
            <div
              key={dayItem.day}
              className={`rounded-2xl border transition-all duration-200 overflow-hidden bg-white shadow-card card-print ${
                isOpen ? 'border-[#0284C7]/40' : 'border-[#D5E3F0] hover:border-[#0284C7]/30'
              }`}
            >
              {/* Accordion Header */}
              <button
                type="button"
                onClick={() => toggleDay(dayItem.day)}
                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#EEF7FF]/40 transition-colors"
                aria-expanded={isOpen}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-[#DCEFFC] text-[#0284C7] font-sans font-semibold text-sm flex items-center justify-center shrink-0">
                    D{dayItem.day}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="p-1 rounded-lg bg-[#EEF7FF] text-[#0284C7] inline-flex items-center justify-center shrink-0" title={dayWeather?.condition || 'Weather'}>
                        <WeatherIcon condition={dayWeather?.condition} className="w-4 h-4 text-[#0284C7]" />
                      </span>
                      <h4 className="font-bold text-base text-[#0F2747] truncate">
                        {dayItem.title}
                      </h4>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {/* Indoor / Outdoor Chip */}
                  <span
                    className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      isIndoorPlan
                        ? 'bg-[#EAF6FF] text-[#0284C7] border border-[#0284C7]/20'
                        : 'bg-[#E3F1E8] text-[#2F6B4F] border border-[#2F6B4F]/20'
                    }`}
                  >
                    {isIndoorPlan ? <Umbrella className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                    <span>{isIndoorPlan ? 'Indoor friendly' : 'Outdoor active'}</span>
                  </span>

                  <div className="p-1 rounded-lg text-[#64748B]">
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </button>

              {/* Accordion Body */}
              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-[#D5E3F0]/60 bg-[#F8FBFF] space-y-3 animate-in fade-in duration-150">
                  {/* Segmented Morning / Afternoon / Evening slots */}
                  {parsed.general ? (
                    <p className="text-sm text-[#0F2747] leading-relaxed">
                      {parsed.general}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {parsed.morning && (
                        <div className="p-3.5 rounded-xl bg-white border border-[#D5E3F0] shadow-xs">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 uppercase tracking-wider mb-1.5">
                            <Sunrise className="w-4 h-4" />
                            <span>Morning</span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#0F2747] leading-relaxed">
                            {parsed.morning}
                          </p>
                        </div>
                      )}

                      {parsed.afternoon && (
                        <div className="p-3.5 rounded-xl bg-white border border-[#D5E3F0] shadow-xs">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-500 uppercase tracking-wider mb-1.5">
                            <SunMedium className="w-4 h-4" />
                            <span>Afternoon</span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#0F2747] leading-relaxed">
                            {parsed.afternoon}
                          </p>
                        </div>
                      )}

                      {parsed.evening && (
                        <div className="p-3.5 rounded-xl bg-white border border-[#D5E3F0] shadow-xs">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0284C7] uppercase tracking-wider mb-1.5">
                            <Sunset className="w-4 h-4" />
                            <span>Evening</span>
                          </div>
                          <p className="text-xs sm:text-sm text-[#0F2747] leading-relaxed">
                            {parsed.evening}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

