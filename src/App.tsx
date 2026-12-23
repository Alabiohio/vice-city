import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  getActiveScene,
  TOTAL_SCROLL_HEIGHT_VH,
  VICE_SCENES,
  type SceneDefinition,
} from './data/scenes';
import { initViceCityScene, type ViceCityController } from './scene/ViceCityScene';
import { ViceAudioEngine, type AudioVolumes } from './audio/ViceAudioEngine';
import { LoadingScreen } from './components/LoadingScreen';
import { SceneOverlays } from './components/SceneOverlays';
import { AudioDock } from './components/AudioDock';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const sceneCtrlRef = useRef<ViceCityController | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const audioRef = useRef<ViceAudioEngine | null>(null);

  const [loadProgress, setLoadProgress] = useState(0.08);
  const [entered, setEntered] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeScene, setActiveScene] = useState<SceneDefinition>(VICE_SCENES[0]);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [volumes, setVolumes] = useState<AudioVolumes>({
    music: 0.72,
    ambience: 0.45,
    narration: 1.0,
  });

  // Track last scene id in ref so scroll handler stays ultra-lean
  const lastSceneIdRef = useRef(VICE_SCENES[0].id);

  const autoplayBlockedRef = useRef(false);
  const liftReadyRef = useRef(false);

  useEffect(() => {
    const audio = new ViceAudioEngine(
      (playing) => setVoicePlaying(playing),
      (enabled) => {
        setAudioEnabled(enabled);
        if (enabled) {
          autoplayBlockedRef.current = false;
          setAutoplayBlocked(false);
          if (liftReadyRef.current) {
            setEntered(true);
          }
        }
      },
      () => {
        autoplayBlockedRef.current = true;
        setAutoplayBlocked(true);
      },
    );
    audioRef.current = audio;
    audio.startDefaultPlayback();
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Initialize isolated Three.js WebGL world once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = initViceCityScene(
      mount,
      (p) => setLoadProgress((prev) => Math.max(prev, p)),
      () => setWebglLost(true),
    );
    sceneCtrlRef.current = controller;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    controller.setReducedMotion(mediaQuery.matches);
    const onMotionChange = (e: MediaQueryListEvent) => controller.setReducedMotion(e.matches);
    mediaQuery.addEventListener('change', onMotionChange);

    const onResize = () => {
      controller.resize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      controller.updatePointer(nx, ny);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Auto-lift curtain smoothly once essential shaders/textures are compiled,
    // unless the browser blocked unmuted autoplay (in which case keep the Enter
    // screen visible so one click starts music and enters the experience).
    const liftTimer = window.setTimeout(() => {
      liftReadyRef.current = true;
      if (!autoplayBlockedRef.current && audioRef.current?.isEnabled()) {
        setEntered(true);
      }
    }, 950);

    return () => {
      window.clearTimeout(liftTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      mediaQuery.removeEventListener('change', onMotionChange);
      controller.dispose();
      sceneCtrlRef.current = null;
    };
  }, []);

  // Connect Lenis smooth scrolling + GSAP ScrollTrigger master timeline
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.35,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.6,
    });
    lenisRef.current = lenis;

    let lastVelocity = 0;

    lenis.on('scroll', (e: { progress: number; velocity: number }) => {
      lastVelocity = Math.max(-2, Math.min(2, (e.velocity || 0) * 0.08));
      ScrollTrigger.update();
    });

    const raf = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    let lastReactProgress = -1;

    const trigger = ScrollTrigger.create({
      trigger: scrollTrackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.35,
      onUpdate: (self) => {
        const p = self.progress;
        sceneCtrlRef.current?.updateScroll(p, lastVelocity);
        const scene = getActiveScene(p);
        if (Math.abs(p - lastReactProgress) >= 0.0025 || p === 0 || p === 1 || scene.id !== lastSceneIdRef.current) {
          lastReactProgress = p;
          setProgress(p);
        }
        if (scene.id !== lastSceneIdRef.current) {
          lastSceneIdRef.current = scene.id;
          setActiveScene(scene);
        }
        audioRef.current?.updateForScroll(p, lastVelocity, scene.id);
      },
    });

    return () => {
      trigger.kill();
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const handleToggleAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.isEnabled()) {
      audio.disable();
    } else {
      void audio.enable();
      audio.updateForScroll(progress, 0, activeScene.id);
    }
  }, [progress, activeScene.id]);

  const handleChangeVolumes = useCallback((next: AudioVolumes) => {
    setVolumes(next);
    audioRef.current?.setVolumes(next);
  }, []);

  const handleUploadMasterVoice = useCallback(
    async (file: File) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.loadMasterVoiceTrack(file);
      if (!audio.isEnabled()) {
        await audio.enable();
        setAudioEnabled(true);
      }
    },
    [],
  );

  const handleUploadSceneVoice = useCallback(async (sceneId: string, file: File) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.loadSceneVoiceClip(sceneId, file);
    if (!audio.isEnabled()) {
      await audio.enable();
      setAudioEnabled(true);
    }
  }, []);

  const scrollToProgress = useCallback((targetP: number) => {
    const track = scrollTrackRef.current;
    if (!track) return;
    const maxScroll = Math.max(0, track.scrollHeight - window.innerHeight);
    const targetY = targetP * maxScroll;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetY, { duration: 1.8 });
    } else {
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  }, []);

  const handleEnter = useCallback(() => {
    setEntered(true);
    if (audioRef.current && !audioRef.current.isEnabled()) {
      void audioRef.current.enable();
      audioRef.current.updateForScroll(progress, 0, activeScene.id);
    }
  }, [progress, activeScene.id]);

  return (
    <div className="relative min-h-screen w-full bg-[#090612] text-[#f8f4f9]">
      {/* Fixed 3D WebGL Viewport (isolated ref mount so React UI updates never reset canvas) */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 h-screen w-screen overflow-hidden"
        aria-hidden="true"
      />

      {/* Graceful fallback if WebGL context drops */}
      {webglLost && (
        <div
          className="fixed inset-0 z-10 bg-cover bg-center"
          style={{ backgroundImage: 'url(/assets/aistudio/image_18cfdf25.png)' }}
        >
          <div className="absolute inset-0 bg-[#090612]/55" />
        </div>
      )}

      {/* Whisper-subtle atmospheric film grain */}
      <div className="vc-film-grain pointer-events-none fixed inset-0 z-10 opacity-40" aria-hidden="true" />

      {/* Scroll-driven cinematic typography overlays */}
      <SceneOverlays
        progress={progress}
        activeScene={activeScene}
        showSubtitles={showSubtitles}
        onBeginJourney={() => scrollToProgress(0.2)}
        onReplay={() => scrollToProgress(0)}
      />

      {/* Corner audio & user voice narration control dock */}
      <AudioDock
        audioEnabled={audioEnabled}
        voicePlaying={voicePlaying}
        volumes={volumes}
        showSubtitles={showSubtitles}
        onToggleAudio={handleToggleAudio}
        onChangeVolumes={handleChangeVolumes}
        onToggleSubtitles={() => setShowSubtitles((s) => !s)}
        onUploadMasterVoice={handleUploadMasterVoice}
        onUploadSceneVoice={handleUploadSceneVoice}
      />

      {/* Opening loading curtain */}
      <LoadingScreen
        progress={loadProgress}
        ready={entered}
        needsSoundGesture={autoplayBlocked}
        onEnter={handleEnter}
      />

      {/* Scroll timeline track driving the entire continuous 3D trailer */}
      <div
        ref={scrollTrackRef}
        style={{ height: `${TOTAL_SCROLL_HEIGHT_VH}vh` }}
        className="relative z-0 w-full pointer-events-none"
        aria-label="Vice City cinematic scroll timeline"
      />
    </div>
  );
}
