import React from 'react';
import { Volume2 } from 'lucide-react';

interface LoadingScreenProps {
  progress: number;
  ready: boolean;
  needsSoundGesture?: boolean;
  onEnter: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  ready,
  needsSoundGesture = false,
  onEnter,
}) => {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);

  return (
    <div
      onClick={() => {
        if (!ready && pct >= 100) onEnter();
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090612] transition-opacity duration-700 ${
        ready ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      aria-hidden={ready}
    >
      {/* Subtle sunset atmospheric wash */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 62%, rgba(255, 62, 136, 0.24) 0%, rgba(255, 138, 66, 0.14) 24%, rgba(9, 6, 18, 0.96) 66%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <h1 className="font-display vc-title-gradient text-[clamp(4.5rem,14vw,10.5rem)] leading-[0.86] font-black tracking-tight uppercase">
          Vice City
        </h1>

        <p className="mt-4 max-w-md text-sm font-light tracking-wide text-[#e8dfed]/75">
          Scroll through the streets, beaches, and nightlife of Vice City.
        </p>

        {/* Minimal hairline progress meter */}
        <div className="mt-10 w-56 overflow-hidden rounded-full bg-white/10" style={{ height: 2 }}>
          <div
            className="h-full rounded-full transition-all duration-300 ease-out"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, #ff7a3d 0%, #ff2e88 55%, #24d8ff 100%)',
            }}
          />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEnter();
          }}
          className="mt-8 flex cursor-pointer items-center gap-2 rounded-full border border-white/25 px-7 py-2.5 text-xs font-medium tracking-[0.26em] text-white uppercase transition-colors duration-200 hover:border-[#ff5a82] hover:bg-[#ff2e88]/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#24d8ff] whitespace-nowrap shrink-0"
        >
          {needsSoundGesture && pct >= 100 && <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{pct < 100 ? `Loading ${pct}%` : needsSoundGesture ? 'Enter with Sound' : 'Enter'}</span>
        </button>

        {needsSoundGesture && pct >= 100 && (
          <p className="mt-3 text-[11px] tracking-[0.18em] text-white/45 uppercase">
            Click anywhere to begin
          </p>
        )}
      </div>
    </div>
  );
};
