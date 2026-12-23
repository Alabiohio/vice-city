import React from 'react';
import { ArrowDown, RotateCcw } from 'lucide-react';
import { VICE_SCENES, type SceneDefinition } from '../data/scenes';

interface SceneOverlaysProps {
  progress: number;
  activeScene: SceneDefinition;
  showSubtitles: boolean;
  onBeginJourney: () => void;
  onReplay: () => void;
}

function bandOpacity(progress: number, start: number, end: number, fadeIn = 0.035, fadeOut = 0.035): number {
  if (progress < start || progress > end) return 0;
  const inAmt = fadeIn > 0 ? Math.min(1, (progress - start) / fadeIn) : 1;
  const outAmt = fadeOut > 0 ? Math.min(1, (end - progress) / fadeOut) : 1;
  return Math.max(0, Math.min(1, Math.min(inAmt, outAmt)));
}

export const SceneOverlays: React.FC<SceneOverlaysProps> = React.memo(({
  progress,
  activeScene,
  showSubtitles,
  onBeginJourney,
  onReplay,
}) => {
  // Exact per-beat opacities synchronized to the continuous 3D camera journey
  const s1Opacity = bandOpacity(progress, -0.05, 0.165, 0.0, 0.055);
  const s2Opacity = bandOpacity(progress, 0.17, 0.34, 0.04, 0.04);

  // Scene 03 individual character beats: Lucia -> Jason -> Together
  const s3LuciaOpacity = bandOpacity(progress, 0.345, 0.42, 0.025, 0.022);
  const s3JasonOpacity = bandOpacity(progress, 0.405, 0.475, 0.022, 0.022);
  const s3TogetherOpacity = bandOpacity(progress, 0.46, 0.535, 0.022, 0.025);

  // Scene 04 Lifestyle interconnected beats
  const s4BeachOpacity = bandOpacity(progress, 0.53, 0.61, 0.025, 0.022);
  const s4ClubOpacity = bandOpacity(progress, 0.60, 0.67, 0.022, 0.022);
  const s4MarinaOpacity = bandOpacity(progress, 0.655, 0.73, 0.022, 0.025);

  const s5Opacity = bandOpacity(progress, 0.73, 0.88, 0.035, 0.035);
  const s6Opacity = bandOpacity(progress, 0.89, 1.05, 0.045, 0.0);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden select-none">
      {/* Subtle cinematic top & bottom letterbox atmospheric scrims */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-32"
        style={{ background: 'linear-gradient(180deg, rgba(9,6,18,0.68) 0%, rgba(9,6,18,0) 100%)' }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-52"
        style={{ background: 'linear-gradient(0deg, rgba(9,6,18,0.82) 0%, rgba(9,6,18,0.28) 55%, rgba(9,6,18,0) 100%)' }}
      />

      {/* SCENE 01 — THE ARRIVAL */}
      <section
        style={{
          opacity: s1Opacity,
          transform: `translate3d(0, ${Math.min(48, progress * 240)}px, 0)`,
          visibility: s1Opacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-none"
      >
        <p className="mb-3 text-xs font-medium tracking-[0.42em] text-[#ffcf9e] uppercase">
          Grand Theft Auto VI · Fan Tribute
        </p>
        <h1
          className="font-display vc-title-gradient text-[clamp(4.4rem,15vw,12rem)] leading-[0.83] font-black tracking-tight uppercase drop-shadow-[0_14px_40px_rgba(0,0,0,0.65)]"
          style={{ textWrap: 'balance' }}
        >
          Vice City
        </h1>
        <p className="mt-5 max-w-lg text-sm font-light tracking-wide text-[#f8f4f9]/85 sm:text-base">
          Scroll down to take a drive through the city.
        </p>

        <button
          type="button"
          onClick={onBeginJourney}
          className="pointer-events-auto mt-10 flex cursor-pointer items-center gap-2.5 rounded-full border border-white/25 bg-[#090612]/55 px-6 py-2.5 text-xs font-medium tracking-[0.26em] text-white uppercase transition-colors duration-200 hover:border-[#ff2e88] hover:bg-[#ff2e88]/25 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#24d8ff] whitespace-nowrap shrink-0"
        >
          <span>Scroll to Start</span>
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* SCENE 02 — THE STREETS */}
      <section
        style={{
          opacity: s2Opacity,
          transform: `translate3d(0, ${(0.25 - progress) * 90}px, 0)`,
          visibility: s2Opacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute inset-x-0 bottom-24 px-8 sm:px-14 md:bottom-28"
      >
        <div className="max-w-xl">
          <h2 className="font-display vc-text-shadow mt-2 text-[clamp(3.2rem,8vw,6.8rem)] leading-[0.86] font-black tracking-tight text-white uppercase">
            Ocean Boulevard
          </h2>
          <p className="mt-3 max-w-md text-sm font-light leading-relaxed text-[#f1e9f5]/85 sm:text-base">
            Cruise down the strip as the lights come on and traffic picks up for the night.
          </p>
        </div>
      </section>

      {/* SCENE 03 — THE CHARACTERS: LUCIA */}
      <section
        style={{
          opacity: s3LuciaOpacity,
          transform: `translate3d(${(0.38 - progress) * -120}px, 0, 0)`,
          visibility: s3LuciaOpacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute left-8 bottom-28 sm:left-14 md:bottom-32"
      >
        <p className="text-xs font-medium tracking-[0.36em] text-[#ff5a9c] uppercase">03 · Lucia</p>
        <h2 className="font-display vc-text-shadow mt-1 text-[clamp(4rem,10vw,8.5rem)] leading-[0.82] font-black tracking-tight text-white uppercase">
          Lucia
        </h2>
        <p className="mt-2 max-w-xs text-sm font-light text-[#f8f4f9]/85">
          She does not back down when things go sideways.
        </p>
      </section>

      {/* SCENE 03 — THE CHARACTERS: JASON */}
      <section
        style={{
          opacity: s3JasonOpacity,
          transform: `translate3d(${(0.44 - progress) * 120}px, 0, 0)`,
          visibility: s3JasonOpacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute right-8 bottom-28 text-right sm:right-14 md:bottom-32"
      >
        <p className="text-xs font-medium tracking-[0.36em] text-[#24d8ff] uppercase">03 · Jason</p>
        <h2 className="font-display vc-text-shadow mt-1 text-[clamp(4rem,10vw,8.5rem)] leading-[0.82] font-black tracking-tight text-white uppercase">
          Jason
        </h2>
        <p className="mt-2 ml-auto max-w-xs text-sm font-light text-[#f8f4f9]/85">
          Cool under pressure with steady hands on the wheel.
        </p>
      </section>

      {/* SCENE 03 — TOGETHER */}
      <section
        style={{
          opacity: s3TogetherOpacity,
          visibility: s3TogetherOpacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute inset-x-0 bottom-24 flex flex-col items-center px-6 text-center md:bottom-28"
      >
        <h2 className="font-display vc-text-shadow mt-1 text-[clamp(3.2rem,8.5vw,7.4rem)] leading-[0.85] font-black tracking-tight text-white uppercase">
          Partners in Crime
        </h2>
      </section>

      {/* SCENE 04 — LIFESTYLE: BEACH */}
      <section
        style={{
          opacity: s4BeachOpacity,
          visibility: s4BeachOpacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute left-8 bottom-24 sm:left-14 md:bottom-28"
      >
        <h2 className="font-display vc-text-shadow mt-1 text-[clamp(3.2rem,8vw,6.8rem)] leading-[0.85] font-black tracking-tight text-white uppercase">
          Vice Beach
        </h2>
        <p className="mt-2 max-w-sm text-sm font-light text-[#f8f4f9]/85">
          Warm water, busy boardwalks, and late sunsets along the coast.
        </p>
      </section>

      {/* SCENE 04 — LIFESTYLE: NIGHTLIFE */}
      <section
        style={{
          opacity: s4ClubOpacity,
          visibility: s4ClubOpacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute right-8 bottom-24 text-right sm:right-14 md:bottom-28"
      >
        <h2 className="font-display vc-text-shadow mt-1 text-[clamp(3.2rem,8vw,6.8rem)] leading-[0.85] font-black tracking-tight text-white uppercase">
          After Dark
        </h2>
        <p className="mt-2 ml-auto max-w-sm text-sm font-light text-[#f8f4f9]/85">
          Fast cars parked out front and packed clubs along the strip.
        </p>
      </section>

      {/* SCENE 04 — LIFESTYLE: MARINA */}
      <section
        style={{
          opacity: s4MarinaOpacity,
          visibility: s4MarinaOpacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute left-8 bottom-24 sm:left-14 md:bottom-28"
      >
        <h2 className="font-display vc-text-shadow mt-1 text-[clamp(3.2rem,8vw,6.8rem)] leading-[0.85] font-black tracking-tight text-white uppercase">
          Out on the Water
        </h2>
      </section>

      {/* SCENE 05 — THE UNDERWORLD */}
      <section
        style={{
          opacity: s5Opacity,
          visibility: s5Opacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute inset-x-0 bottom-24 px-8 sm:px-14 md:bottom-28"
      >
        <div className="max-w-xl">
          <h2 className="font-display vc-text-shadow mt-1 text-[clamp(3.4rem,9vw,7.6rem)] leading-[0.84] font-black tracking-tight text-white uppercase">
            Outrun the Police
          </h2>
          <p className="mt-3 max-w-md text-sm font-light text-[#e7eef9]/85 sm:text-base">
            Three patrol cars behind you and a helicopter above. Move your mouse to steer the spotlight.
          </p>
        </div>
      </section>

      {/* SCENE 06 — THE FINAL REVEAL */}
      <section
        style={{
          opacity: s6Opacity,
          visibility: s6Opacity > 0.01 ? 'visible' : 'hidden',
        }}
        className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
      >
        <h2
          className="font-display vc-title-gradient text-[clamp(3.8rem,12vw,9.8rem)] leading-[0.85] font-black tracking-tight uppercase drop-shadow-[0_14px_44px_rgba(0,0,0,0.8)]"
          style={{ textWrap: 'balance' }}
        >
          Vice City Is Waiting.
        </h2>
        <p className="mt-5 max-w-md text-sm font-light tracking-wide text-[#f8f4f9]/85 sm:text-base">
          From sunset on the beach to midnight downtown.
        </p>

        <button
          type="button"
          onClick={onReplay}
          className="pointer-events-auto mt-9 flex cursor-pointer items-center gap-2.5 rounded-full border border-white/25 bg-[#090612]/65 px-6 py-2.5 text-xs font-medium tracking-[0.26em] text-white uppercase transition-colors duration-200 hover:border-[#24d8ff] hover:bg-[#24d8ff]/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#24d8ff] whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Start Over</span>
        </button>
      </section>

      {/* Optional synchronized Narration Subtitles bar (clean bottom center typography, no card box) */}
      {(showSubtitles || s6Opacity > 0.01) && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-7 flex flex-col items-center gap-2 px-6 text-center"
          style={{
            opacity: s1Opacity > 0.7 ? 0.85 : 1,
          }}
        >
          {showSubtitles && (
            <p className="max-w-2xl text-xs font-light tracking-wide text-[#f8f4f9]/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] sm:text-sm">
              <span className="mr-2 font-medium text-[#ff8ab4]">{activeScene.number}</span>
              {activeScene.narrationCue}
            </p>
          )}
          {s6Opacity > 0.01 && (
            <p
              className="pointer-events-auto text-[11px] font-light tracking-wide text-[#f8f4f9]/60 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
              style={{ opacity: s6Opacity }}
            >
              &copy; 2026{' '}
              <a
                href="https://oheo.site/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-white/30 underline-offset-2 transition-colors hover:text-white hover:decoration-[#24d8ff]"
              >
                OHEO LTD
              </a>
              . All rights reserved &middot; RC 10052491
            </p>
          )}
        </div>
      )}
    </div>
  );
});
