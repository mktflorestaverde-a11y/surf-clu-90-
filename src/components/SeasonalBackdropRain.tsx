import React from 'react';
import type { StoreThemeId } from '../types/store';

interface SeasonalBackdropRainProps {
  themeId: StoreThemeId;
}

const SNOW_PARTICLES = Array.from({ length: 20 }, (_, i) => ({
  laneClass: `lane-${i}`,
  isCrystal: i % 2 === 0,
  sizeClass:
    i % 3 === 0
      ? 'w-4 h-4 opacity-65'
      : i % 3 === 1
        ? 'w-3 h-3 opacity-55'
        : 'w-2.5 h-2.5 opacity-45',
}));

const DISCOUNT_TOKENS = [
  '-40%',
  '-30%',
  'OFF',
  '-25%',
  '%',
  '-35%',
  '-20%',
  '-15%',
  'OFF',
  '-50%',
  '-30%',
  '%',
  '-40%',
  '-25%',
  'OFF',
  '-20%',
  '-35%',
  '%',
];

export const SeasonalBackdropRain: React.FC<SeasonalBackdropRainProps> = ({
  themeId,
}) => {
  if (themeId === 'default') return null;

  if (themeId === 'christmas') {
    return (
      <div
        data-testid="seasonal-snow-layer"
        aria-hidden="true"
        className="fixed inset-0 z-[5] pointer-events-none overflow-hidden select-none"
      >
        {SNOW_PARTICLES.map((p, idx) => (
          <div key={idx} className={`seasonal-drop-snow ${p.laneClass}`}>
            {p.isCrystal ? (
              <svg viewBox="0 0 24 24" fill="none" className={p.sizeClass}>
                <path
                  d="M12 2.5V21.5M3.8 7.25L20.2 16.75M20.2 7.25L3.8 16.75M10 4.8L12 6.8L14 4.8M10 19.2L12 17.2L14 19.2"
                  stroke="#CBD5E1"
                  strokeOpacity="0.55"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="12" r="1.4" fill="#FFFFFF" fillOpacity="0.85" />
              </svg>
            ) : (
              <span
                className={`block rounded-full bg-white/90 shadow-[0_0_6px_rgba(148,163,184,0.35)] ${p.sizeClass}`}
              />
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      data-testid="seasonal-discount-rain"
      aria-hidden="true"
      className="fixed inset-0 z-[5] pointer-events-none overflow-hidden select-none"
    >
      {DISCOUNT_TOKENS.map((label, idx) => {
        const isCrimson = idx % 3 === 0;
        const isGlyph = label === '%';
        const sizeClass =
          idx % 4 === 0
            ? 'text-lg'
            : idx % 4 === 1
              ? 'text-sm'
              : idx % 4 === 2
                ? 'text-base'
                : 'text-xs';
        const tiltClass = idx % 2 === 0 ? '-rotate-6' : 'rotate-6';

        return (
          <div key={idx} className={`seasonal-drop-discount lane-${idx}`}>
            {isGlyph ? (
              <span
                className={`inline-block font-display text-2xl font-bold ${tiltClass} text-[#F59E0B]/30`}
              >
                %
              </span>
            ) : (
              <span
                className={`inline-block font-mono-tabular font-bold tracking-wider ${sizeClass} ${tiltClass} ${
                  isCrimson ? 'text-[#EF4444]/35' : 'text-[#F59E0B]/30'
                }`}
              >
                {label}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
};
