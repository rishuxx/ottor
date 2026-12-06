/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const TravelBackgroundVector: React.FC = () => {
  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0"
      aria-hidden="true"
    >
      <svg
        className="w-full h-full object-cover"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft, calm atmospheric clouds floating in the sky */}
        <g fill="#FFFFFF" opacity="0.35">
          <g transform="translate(480, 140) scale(0.95)">
            <ellipse cx="0" cy="6" rx="78" ry="16" fill="#DCEFFC" opacity="0.5" />
            <ellipse cx="0" cy="0" rx="70" ry="18" />
            <circle cx="-22" cy="-14" r="22" />
            <circle cx="14" cy="-24" r="28" />
            <circle cx="46" cy="-8" r="18" />
          </g>
          <g transform="translate(920, 85) scale(0.75)">
            <ellipse cx="0" cy="6" rx="78" ry="16" fill="#DCEFFC" opacity="0.5" />
            <ellipse cx="0" cy="0" rx="70" ry="18" />
            <circle cx="-22" cy="-14" r="22" />
            <circle cx="14" cy="-24" r="28" />
            <circle cx="46" cy="-8" r="18" />
          </g>
          <g transform="translate(100, 220) scale(0.85)">
            <ellipse cx="0" cy="6" rx="78" ry="16" fill="#DCEFFC" opacity="0.5" />
            <ellipse cx="0" cy="0" rx="70" ry="18" />
            <circle cx="-22" cy="-14" r="22" />
            <circle cx="14" cy="-24" r="28" />
            <circle cx="46" cy="-8" r="18" />
          </g>
          <g transform="translate(1360, 210) scale(0.8)">
            <ellipse cx="0" cy="6" rx="78" ry="16" fill="#DCEFFC" opacity="0.5" />
            <ellipse cx="0" cy="0" rx="70" ry="18" />
            <circle cx="-22" cy="-14" r="22" />
            <circle cx="14" cy="-24" r="28" />
            <circle cx="46" cy="-8" r="18" />
          </g>
        </g>
      </svg>
    </div>
  );
};
