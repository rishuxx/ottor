/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WeatherData } from '../types';
import { WeatherIcon } from './WeatherIcon';
import { CloudSun, Droplets } from 'lucide-react';

interface WeatherStripProps {
  weather: WeatherData;
}

export const WeatherStrip: React.FC<WeatherStripProps> = ({ weather }) => {
  if (!weather || !weather.forecast || weather.forecast.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[#DCEFFC] text-[#0284C7]">
            <CloudSun className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-sans font-bold text-xl tracking-tight text-[#0F2747]">
              Destination Weather Forecast
            </h3>
            <p className="text-xs text-[#64748B]">
              {weather.city} · {weather.source}
            </p>
          </div>
        </div>
      </div>

      {/* Horizontally scrollable row of day forecast cards */}
      <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-2">
        {weather.forecast.map((day, idx) => {
          const dateObj = new Date(day.date);
          const dayName = isNaN(dateObj.getTime())
            ? `Day ${idx + 1}`
            : dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

          return (
            <div
              key={day.date || idx}
              className="min-w-[170px] sm:min-w-[190px] flex-1 rounded-2xl bg-white border border-[#D5E3F0] p-4 shadow-card hover:border-[#0284C7]/40 hover:-translate-y-0.5 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-bold text-[#64748B] uppercase tracking-wide">
                  {dayName}
                </div>
                <div className="my-3 flex items-center justify-between">
                  <div className="p-2 rounded-xl bg-[#EEF7FF] text-[#0284C7] flex items-center justify-center">
                    <WeatherIcon condition={day.condition} className="w-6 h-6 text-[#0284C7]" />
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-bold text-[#0F2747] tabular-nums">
                      {Math.round(day.max_temp_c)}°C
                    </span>
                    <span className="text-xs text-[#64748B] block tabular-nums">
                      {Math.round(day.min_temp_c)}°C min
                    </span>
                  </div>
                </div>
                <div className="text-xs font-medium text-[#0F2747] line-clamp-1">
                  {day.condition}
                </div>
              </div>

              {/* Rain Chance Bar */}
              <div className="mt-4 pt-3 border-t border-[#D5E3F0]">
                <div className="flex items-center justify-between text-[11px] text-[#64748B] mb-1">
                  <span className="flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-500" />
                    <span>Rain chance</span>
                  </span>
                  <span className="font-semibold text-[#0F2747] tabular-nums">
                    {day.rain_chance_pct}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-[#EEF7FF] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      day.rain_chance_pct > 60
                        ? 'bg-sky-500'
                        : day.rain_chance_pct > 25
                        ? 'bg-sky-400'
                        : 'bg-[#38BDF8]/40'
                    }`}
                    style={{ width: `${day.rain_chance_pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

