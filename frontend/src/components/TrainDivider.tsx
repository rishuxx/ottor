/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const TrainDivider: React.FC = () => {
  return (
    <div
      className="w-full relative pointer-events-none select-none overflow-hidden"
      aria-hidden="true"
    >
      <svg
        className="w-full h-16 sm:h-20 md:h-24 object-cover"
        viewBox="0 0 1440 120"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="trainDividerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#CBD5E1" />
            <stop offset="50%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>

          <linearGradient id="bridgePillarGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3B5778" stopOpacity="0.85" />
            <stop offset="60%" stopColor="#3B5778" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#3B5778" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="bridgeArchGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#14283F" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#14283F" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Viaduct Railway Arched Bridge Track Deck */}
        <g transform="translate(0, 30)">
          {/* Bridge Rails & Track Deck */}
          <rect x="0" y="30" width="1440" height="14" fill="#1F2937" />
          <rect x="0" y="44" width="1440" height="5" fill="#94A3B8" />

          {/* Arches Across Bridge (softly dissolving downward into lower section) */}
          {Array.from({ length: 14 }).map((_, i) => (
            <g key={i} transform={`translate(${i * 115 - 10}, 48)`}>
              <rect x="0" y="0" width="22" height="42" fill="url(#bridgePillarGrad)" />
              <rect x="92" y="0" width="22" height="42" fill="url(#bridgePillarGrad)" />
              <path d="M 22 0 L 22 28 Q 57 8 92 28 L 92 0 Z" fill="url(#bridgeArchGrad)" />
            </g>
          ))}
        </g>

        {/* Modern Indian High-Speed Express Train (Vande Bharat style) */}
        <g transform="translate(640, 10)">
          {/* Speed / Motion Glow Lines */}
          <line x1="-480" y1="26" x2="-100" y2="26" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="24 14" opacity="0.85" />
          <line x1="-420" y1="36" x2="-80" y2="36" stroke="#BAE6FD" strokeWidth="2.5" strokeDasharray="30 16" opacity="0.75" />
          <line x1="-350" y1="44" x2="-50" y2="44" stroke="#7DD3FC" strokeWidth="2" strokeDasharray="20 12" opacity="0.65" />

          {/* Locomotive Engine (Front Bullet Nose) */}
          <g transform="translate(240, 12) scale(1.15)">
            {/* Aerodynamic Train Nose */}
            <path
              d="M 0 32 L 95 32 Q 145 32 165 20 Q 175 8 158 0 L 0 0 Z"
              fill="url(#trainDividerGrad)"
              filter="drop-shadow(0 2px 3px rgba(15,39,71,0.3))"
            />
            {/* Windshield */}
            <path d="M 105 4 L 140 4 Q 155 8 148 18 L 105 18 Z" fill="#0F2747" />
            {/* Headlight Beam */}
            <polygon points="160,20 320,-15 340,55 160,28" fill="#FFF3C4" opacity="0.35" />
            <circle cx="160,24" r="5" fill="#FFFFFF" />
            {/* Express Train Stripe */}
            <rect x="0" y="21" width="130" height="4.5" fill="#0284C7" />
            {/* Passenger Windows */}
            <rect x="18" y="7" width="24" height="11" rx="2" fill="#0F2747" />
            <rect x="52" y="7" width="28" height="11" rx="2" fill="#0F2747" />
            {/* Train Wheels */}
            <circle cx="35" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="75" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="125" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
          </g>

          {/* Coach 1 */}
          <g transform="translate(120, 12) scale(1.15)">
            <rect x="0" y="0" width="105" height="32" rx="3.5" fill="#E2E8F0" />
            <rect x="0" y="21" width="105" height="4.5" fill="#0284C7" />
            <rect x="12" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="36" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="60" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="84" y="7" width="12" height="16" rx="2" fill="#1E3A5F" />
            <circle cx="22" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="82" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
          </g>

          {/* Coach 2 */}
          <g transform="translate(0, 12) scale(1.15)">
            <rect x="0" y="0" width="105" height="32" rx="3.5" fill="#EDF2F7" />
            <rect x="0" y="21" width="105" height="4.5" fill="#0284C7" />
            <rect x="12" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="36" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="60" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="84" y="7" width="12" height="16" rx="2" fill="#1E3A5F" />
            <circle cx="22" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="82" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
          </g>

          {/* Coach 3 */}
          <g transform="translate(-120, 12) scale(1.15)">
            <rect x="0" y="0" width="105" height="32" rx="3.5" fill="#E2E8F0" />
            <rect x="0" y="21" width="105" height="4.5" fill="#0284C7" />
            <rect x="12" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="36" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="60" y="7" width="18" height="10" rx="2" fill="#0F2747" />
            <rect x="84" y="7" width="12" height="16" rx="2" fill="#1E3A5F" />
            <circle cx="22" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
            <circle cx="82" cy="33" r="5" fill="#1F2937" stroke="#94A3B8" strokeWidth="1.5" />
          </g>
        </g>
      </svg>
    </div>
  );
};
