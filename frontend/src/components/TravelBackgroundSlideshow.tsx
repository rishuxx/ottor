import React, { useState } from 'react';

export const TravelBackgroundSlideshow: React.FC = () => {
  const [loaded, setLoaded] = useState(false);

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0"
      style={{
        background: 'linear-gradient(135deg, #120B24 0%, #26184A 50%, #1B1033 100%)',
      }}
      aria-hidden="true"
    >
      <img
        src="/backgrounds/hero-window.webp"
        alt=""
        decoding="async"
        fetchPriority="high"
        onLoad={() => setLoaded(true)}
        className={`absolute inset-0 w-full h-full object-cover object-center brightness-110 contrast-[1.03] transition-opacity duration-700 ease-out ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Light, airy veil to preserve readability without darkening the scene */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(24, 16, 48, 0.16) 0%, rgba(24, 16, 48, 0.08) 48%, rgba(24, 16, 48, 0.24) 100%)',
        }}
      />
    </div>
  );
};
