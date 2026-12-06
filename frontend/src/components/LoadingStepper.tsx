/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Compass, CheckCircle2, Loader2, Map, CloudSun, Train, Hotel, Calendar } from 'lucide-react';

const STEPS: { icon: React.ComponentType<{ className?: string }>; title: string; desc: string }[] = [
  { icon: Map, title: 'Understanding your trip plans…', desc: 'Reviewing your destination, dates, and travel preferences' },
  { icon: CloudSun, title: 'Checking local weather…', desc: 'Looking up seasonal forecasts and expected conditions' },
  { icon: Train, title: 'Finding the best travel options…', desc: 'Comparing trains, flights, buses, and cabs with fare estimates' },
  { icon: Hotel, title: 'Discovering stays & top places to visit…', desc: 'Selecting comfortable hotels, photos, and map coordinates' },
  { icon: Calendar, title: 'Putting together your day-by-day plan…', desc: 'Organizing daily schedules, recommendations, and budget breakdown' },
];

export const LoadingStepper: React.FC = () => {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev < STEPS.length - 1 ? prev + 1 : prev));
    }, 6800);

    return () => clearInterval(timer);
  }, []);

  const progressPercent = Math.min(100, Math.round(((activeStep + 1) / STEPS.length) * 100));

  return (
    <div className="w-full max-w-3xl mx-auto mb-8 animate-in fade-in duration-300">
      <div className="rounded-3xl bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/70 border border-[#E2E8F0]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#0284C7]">
              <Compass className="w-5 h-5 animate-[spin_12s_linear_infinite]" />
            </div>
            <div>
              <h3 className="font-display text-xl sm:text-2xl tracking-tight text-[#0F172A]">
                Crafting Your India Journey
              </h3>
              <p className="text-xs sm:text-sm text-[#64748B]">
                Hang tight while we organize your personalized trip details.
              </p>
            </div>
          </div>
          <span className="inline-block px-3 py-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-display text-sm sm:text-base text-[#0F172A] tabular-nums">
            {progressPercent}%
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-[#0284C7] transition-all duration-700 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Stepper list */}
        <div className="space-y-2.5">
          {STEPS.map((step, idx) => {
            const isDone = idx < activeStep;
            const isCurrent = idx === activeStep;

            return (
              <div
                key={idx}
                className={`flex items-start gap-3.5 p-3.5 rounded-2xl transition-all duration-300 ${
                  isCurrent
                    ? 'bg-[#F8FAFC] border-2 border-[#0284C7]'
                    : isDone
                    ? 'bg-[#F0FDF4] border border-[#BBF7D0]'
                    : 'bg-white border border-[#E2E8F0] opacity-65'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isDone ? (
                    <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  ) : isCurrent ? (
                    <div className="w-7 h-7 rounded-full bg-[#0284C7] text-white flex items-center justify-center">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-[#F1F5F9] text-xs flex items-center justify-center text-[#64748B]">
                      {idx + 1}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <step.icon className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <p className="text-sm text-[#0F172A] font-medium">{step.title}</p>
                  </div>
                  <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
