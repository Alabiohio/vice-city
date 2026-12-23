import { Howl, Howler } from 'howler';

export interface AudioVolumes {
  music: number;
  ambience: number;
  narration: number;
}

const SOUNDTRACK_URL =
  '/assets/aistudio/My_Only_Vice_feat_The_Weeknd_Justice__The_Weeknd_Grand_Th_4a053030.m4a';

/**
 * Hybrid HTML5 Audio + Howler.js + procedural Web Audio API cinematic audio engine.
 * - Uses a persistent HTMLAudioElement for the bundled "My Only Vice" soundtrack
 *   so play() runs synchronously inside user gestures without waiting on canplaythrough.
 * - Uses Web Audio filtered noise/oscillators for scene-reactive ocean surf,
 *   engine purr, rain, and distant sirens layered subtly underneath.
 * - Uses Howler.js to play & smoothly duck the soundtrack behind the user's
 *   uploaded or microphone-recorded voice narration.
 */
export class ViceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceDuckGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;

  // Dynamic continuous ambience layers
  private oceanGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;

  private enabled = false;
  private userMuted = false;
  private awaitingUnlock = false;
  private disposed = false;
  private unlockListenersAttached = false;
  private volumes: AudioVolumes = { music: 0.72, ambience: 0.45, narration: 1.0 };

  // Primary soundtrack (persistent native HTMLAudioElement for reliable autoplay & gesture unlock)
  private soundtrackEl: HTMLAudioElement | null = null;
  private fadeFrameId: number | null = null;

  // User voice narration (Howler.js)
  private masterVoiceHowl: Howl | null = null;
  private masterVoiceUrl: string | null = null;
  private sceneVoiceHowls: Map<string, { howl: Howl; url: string }> = new Map();
  private activeSceneId: string | null = null;
  private narrationPlaying = false;
  private onVoiceStateChange?: (isPlaying: boolean) => void;
  private onAudioStateChange?: (enabled: boolean) => void;
  private onAutoplayBlocked?: () => void;

  constructor(
    onVoiceStateChange?: (isPlaying: boolean) => void,
    onAudioStateChange?: (enabled: boolean) => void,
    onAutoplayBlocked?: () => void,
  ) {
    this.onVoiceStateChange = onVoiceStateChange;
    this.onAudioStateChange = onAudioStateChange;
    this.onAutoplayBlocked = onAutoplayBlocked;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Attempts to start the soundtrack automatically when the site is visited.
   * If the browser blocks unmuted autoplay, notifies onAutoplayBlocked and
   * unlocks playback on the visitor's first valid click, tap, or keypress.
   */
  public startDefaultPlayback(): void {
    if (this.disposed || this.userMuted) return;
    const el = this.ensureSoundtrack();
    el.volume = this.getTargetMusicVolume();
    el.muted = false;
    Howler.mute(false);

    const playPromise = el.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          if (this.disposed || this.userMuted) {
            el.pause();
            return;
          }
          this.handlePlaybackStarted();
        })
        .catch(() => {
          if (this.disposed || this.userMuted) return;
          this.enabled = false;
          this.awaitingUnlock = true;
          this.attachUnlockListeners();
          this.onAudioStateChange?.(false);
          this.onAutoplayBlocked?.();
        });
    } else if (!el.paused) {
      this.handlePlaybackStarted();
    } else {
      this.awaitingUnlock = true;
      this.attachUnlockListeners();
      this.onAudioStateChange?.(false);
      this.onAutoplayBlocked?.();
    }
  }

  public enable(): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false);
    this.userMuted = false;

    const el = this.ensureSoundtrack();
    el.muted = false;
    el.volume = this.getTargetMusicVolume();
    Howler.mute(false);

    // Call play() synchronously inside the user gesture call stack before any awaits
    const playPromise = el.paused ? el.play() : Promise.resolve();

    this.ensureAudioContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (!this.disposed && this.enabled) {
            this.applyMasterGain();
          }
        })
        .catch(() => {
          // AudioContext may remain suspended on restricted environments
        });
    }

    if (this.masterVoiceHowl && !this.masterVoiceHowl.playing()) {
      this.masterVoiceHowl.play();
    }

    if (playPromise !== undefined) {
      return playPromise
        .then(() => {
          if (this.disposed || this.userMuted) {
            el.pause();
            return false;
          }
          this.handlePlaybackStarted();
          return true;
        })
        .catch(() => {
          if (this.disposed || this.userMuted) return false;
          this.enabled = false;
          this.awaitingUnlock = true;
          this.attachUnlockListeners();
          this.onAudioStateChange?.(false);
          return false;
        });
    }

    if (!el.paused) {
      this.handlePlaybackStarted();
      return Promise.resolve(true);
    }

    this.awaitingUnlock = true;
    this.attachUnlockListeners();
    this.onAudioStateChange?.(false);
    return Promise.resolve(false);
  }

  public disable(): void {
    this.userMuted = true;
    this.enabled = false;
    this.awaitingUnlock = false;
    this.detachUnlockListeners();
    this.cancelFade();
    Howler.mute(true);
    this.applyMasterGain();
    if (this.soundtrackEl && !this.soundtrackEl.paused) {
      this.soundtrackEl.pause();
    }
    this.onAudioStateChange?.(false);
  }

  public setVolumes(next: AudioVolumes): void {
    this.volumes = { ...next };
    this.applyMasterGain();
    if (this.soundtrackEl) {
      this.cancelFade();
      this.soundtrackEl.volume = this.getTargetMusicVolume();
    }
    if (this.masterVoiceHowl) {
      this.masterVoiceHowl.volume(this.volumes.narration);
    }
    this.sceneVoiceHowls.forEach((entry) => entry.howl.volume(this.volumes.narration));
  }

  public loadMasterVoiceTrack(fileOrBlob: Blob): string {
    if (this.masterVoiceHowl) {
      this.masterVoiceHowl.unload();
      this.masterVoiceHowl = null;
    }
    if (this.masterVoiceUrl) {
      URL.revokeObjectURL(this.masterVoiceUrl);
    }
    const url = URL.createObjectURL(fileOrBlob);
    this.masterVoiceUrl = url;
    this.masterVoiceHowl = new Howl({
      src: [url],
      format: ['mp3', 'wav', 'webm', 'ogg', 'm4a'],
      html5: true,
      volume: this.volumes.narration,
      onplay: () => {
        this.narrationPlaying = true;
        this.updateDucking();
        this.onVoiceStateChange?.(true);
      },
      onpause: () => {
        this.narrationPlaying = false;
        this.updateDucking();
        this.onVoiceStateChange?.(false);
      },
      onend: () => {
        this.narrationPlaying = false;
        this.updateDucking();
        this.onVoiceStateChange?.(false);
      },
    });
    if (this.enabled) {
      this.masterVoiceHowl.play();
    }
    return url;
  }

  public loadSceneVoiceClip(sceneId: string, fileOrBlob: Blob): void {
    const prev = this.sceneVoiceHowls.get(sceneId);
    if (prev) {
      prev.howl.unload();
      URL.revokeObjectURL(prev.url);
    }
    const url = URL.createObjectURL(fileOrBlob);
    const howl = new Howl({
      src: [url],
      format: ['mp3', 'wav', 'webm', 'ogg', 'm4a'],
      html5: true,
      volume: this.volumes.narration,
      onplay: () => {
        this.narrationPlaying = true;
        this.updateDucking();
        this.onVoiceStateChange?.(true);
      },
      onstop: () => {
        this.narrationPlaying = false;
        this.updateDucking();
        this.onVoiceStateChange?.(false);
      },
      onend: () => {
        this.narrationPlaying = false;
        this.updateDucking();
        this.onVoiceStateChange?.(false);
      },
    });
    this.sceneVoiceHowls.set(sceneId, { howl, url });
    if (this.enabled && this.activeSceneId === sceneId) {
      howl.play();
    }
  }

  public updateForScroll(progress: number, velocity: number, sceneId: string): void {
    if (!this.ctx || !this.enabled) {
      this.activeSceneId = sceneId;
      return;
    }

    const now = this.ctx.currentTime;
    const smooth = 0.25;

    // Scene envelopes
    const arrivalAmt = Math.max(0, 1 - progress / 0.22);
    const streetAmt = Math.max(0, Math.min(1, (progress - 0.12) / 0.08)) * Math.max(0, 1 - (progress - 0.34) / 0.12);
    const lifestyleAmt = Math.max(0, Math.min(1, (progress - 0.48) / 0.08)) * Math.max(0, 1 - (progress - 0.72) / 0.08);
    const stormAmt = Math.max(0, Math.min(1, (progress - 0.68) / 0.08)) * Math.max(0, 1 - (progress - 0.88) / 0.08);
    const finaleAmt = Math.max(0, Math.min(1, (progress - 0.85) / 0.1));

    // Ocean waves subtle bed in Arrival, Lifestyle, Finale
    if (this.oceanGain) {
      const targetOcean = arrivalAmt * 0.12 + lifestyleAmt * 0.13 + finaleAmt * 0.1 + 0.02;
      this.oceanGain.gain.setTargetAtTime(targetOcean, now, smooth);
    }

    // Rain subtle bed in Characters slow-mo & Underworld storm
    const charAmt = Math.max(0, Math.min(1, (progress - 0.31) / 0.06)) * Math.max(0, 1 - (progress - 0.50) / 0.06);
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(charAmt * 0.08 + stormAmt * 0.16, now, smooth);
    }

    // Engine purr reacts subtly to driving scenes + scroll speed
    if (this.engineGain && this.engineOsc) {
      const speedBoost = Math.min(1, Math.abs(velocity) * 0.6);
      const targetEngine = streetAmt * 0.055 + stormAmt * 0.08 + speedBoost * 0.03;
      this.engineGain.gain.setTargetAtTime(targetEngine, now, 0.12);
      this.engineOsc.frequency.setTargetAtTime(58 + streetAmt * 24 + stormAmt * 42 + speedBoost * 36, now, 0.12);
    }

    // Muffled distant police siren sweep in Underworld
    if (this.sirenGain && this.sirenOsc) {
      this.sirenGain.gain.setTargetAtTime(stormAmt * 0.038, now, smooth);
      const sweep = 620 + Math.sin(now * 2.2) * 195;
      this.sirenOsc.frequency.setTargetAtTime(sweep, now, 0.08);
    }

    // Trigger per-scene voice narration clip if loaded
    if (sceneId !== this.activeSceneId) {
      if (this.activeSceneId) {
        const prev = this.sceneVoiceHowls.get(this.activeSceneId);
        prev?.howl.fade(prev.howl.volume(), 0, 350);
        window.setTimeout(() => prev?.howl.stop(), 380);
      }
      this.activeSceneId = sceneId;
      const next = this.sceneVoiceHowls.get(sceneId);
      if (next && this.enabled && !this.masterVoiceHowl) {
        next.howl.volume(this.volumes.narration);
        next.howl.play();
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.awaitingUnlock = false;
    this.detachUnlockListeners();
    this.cancelFade();
    if (this.soundtrackEl) {
      this.soundtrackEl.pause();
      this.soundtrackEl.removeAttribute('src');
      this.soundtrackEl.load();
      this.soundtrackEl = null;
    }
    if (this.masterVoiceHowl) {
      this.masterVoiceHowl.unload();
      this.masterVoiceHowl = null;
    }
    if (this.masterVoiceUrl) {
      URL.revokeObjectURL(this.masterVoiceUrl);
      this.masterVoiceUrl = null;
    }
    this.sceneVoiceHowls.forEach((entry) => {
      entry.howl.unload();
      URL.revokeObjectURL(entry.url);
    });
    this.sceneVoiceHowls.clear();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private handlePlaybackStarted(): void {
    this.enabled = true;
    this.awaitingUnlock = false;
    this.detachUnlockListeners();
    this.ensureAudioContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (!this.disposed && this.enabled) {
            this.applyMasterGain();
          }
        })
        .catch(() => {});
    }
    this.applyMasterGain();
    this.onAudioStateChange?.(true);
  }

  private ensureAudioContext(): void {
    if (!this.ctx) {
      this.buildGraph();
    }
  }

  private ensureSoundtrack(): HTMLAudioElement {
    if (this.soundtrackEl) return this.soundtrackEl;
    const el = new Audio(SOUNDTRACK_URL);
    el.loop = true;
    el.preload = 'auto';
    el.volume = this.getTargetMusicVolume();
    this.soundtrackEl = el;
    return el;
  }

  private handleUnlockGesture = (event: Event): void => {
    if (this.disposed || this.userMuted || !this.awaitingUnlock) {
      this.detachUnlockListeners();
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('[data-audio-toggle="true"]')) {
      return;
    }
    void this.enable();
  };

  private attachUnlockListeners(): void {
    if (this.unlockListenersAttached) return;
    this.unlockListenersAttached = true;
    window.addEventListener('click', this.handleUnlockGesture, { capture: true });
    window.addEventListener('keydown', this.handleUnlockGesture, { capture: true });
    window.addEventListener('touchend', this.handleUnlockGesture, { capture: true });
  }

  private detachUnlockListeners(): void {
    if (!this.unlockListenersAttached) return;
    this.unlockListenersAttached = false;
    window.removeEventListener('click', this.handleUnlockGesture, { capture: true });
    window.removeEventListener('keydown', this.handleUnlockGesture, { capture: true });
    window.removeEventListener('touchend', this.handleUnlockGesture, { capture: true });
  }

  private cancelFade(): void {
    if (this.fadeFrameId !== null) {
      window.cancelAnimationFrame(this.fadeFrameId);
      this.fadeFrameId = null;
    }
  }

  private fadeSoundtrackTo(target: number, durationMs: number): void {
    const el = this.soundtrackEl;
    if (!el) return;
    this.cancelFade();
    const start = el.volume;
    const delta = target - start;
    if (Math.abs(delta) < 0.001 || durationMs <= 0) {
      el.volume = Math.min(1, Math.max(0, target));
      return;
    }
    const startedAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      el.volume = Math.min(1, Math.max(0, start + delta * t));
      if (t < 1) {
        this.fadeFrameId = window.requestAnimationFrame(step);
      } else {
        this.fadeFrameId = null;
      }
    };
    this.fadeFrameId = window.requestAnimationFrame(step);
  }

  private getTargetMusicVolume(): number {
    return Math.min(1, Math.max(0, this.volumes.music * (this.narrationPlaying ? 0.34 : 1.0)));
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.9 : 0.0, now, 0.12);
    this.ambienceGain.gain.setTargetAtTime(this.volumes.ambience, now, 0.12);
  }

  private updateDucking(): void {
    if (this.soundtrackEl) {
      this.fadeSoundtrackTo(this.getTargetMusicVolume(), 260);
    }
    if (!this.ctx || !this.ambienceDuckGain) return;
    this.ambienceDuckGain.gain.setTargetAtTime(this.narrationPlaying ? 0.42 : 1.0, this.ctx.currentTime, 0.2);
  }

  private buildGraph(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    const ambienceDuckGain = ctx.createGain();
    ambienceDuckGain.gain.value = 1;
    ambienceDuckGain.connect(masterGain);
    this.ambienceDuckGain = ambienceDuckGain;

    const ambienceGain = ctx.createGain();
    ambienceGain.gain.value = this.volumes.ambience;
    ambienceGain.connect(ambienceDuckGain);
    this.ambienceGain = ambienceGain;

    // Generate reusable white/brown noise buffer for ocean & rain
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 2.8;
    }

    // Ocean surf layer
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = noiseBuffer;
    oceanSrc.loop = true;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 340;
    const oceanGain = ctx.createGain();
    oceanGain.gain.value = 0.16;
    oceanSrc.connect(oceanFilter).connect(oceanGain).connect(ambienceGain);
    oceanSrc.start();
    this.oceanGain = oceanGain;

    // Slow LFO rolling ocean wave modulation
    const waveLfo = ctx.createOscillator();
    const waveLfoGain = ctx.createGain();
    waveLfo.frequency.value = 0.14;
    waveLfoGain.gain.value = 160;
    waveLfo.connect(waveLfoGain).connect(oceanFilter.frequency);
    waveLfo.start();

    // Rain layer (bright bandpass noise)
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 2100;
    rainFilter.Q.value = 0.55;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter).connect(rainGain).connect(ambienceGain);
    rainSrc.start();
    this.rainGain = rainGain;

    // Sports car low engine purr
    const engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 180;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ambienceGain);
    engineOsc.start();
    this.engineOsc = engineOsc;
    this.engineGain = engineGain;

    // Distant muffled police siren
    const sirenOsc = ctx.createOscillator();
    sirenOsc.type = 'triangle';
    sirenOsc.frequency.value = 640;
    const sirenFilter = ctx.createBiquadFilter();
    sirenFilter.type = 'lowpass';
    sirenFilter.frequency.value = 920;
    const sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    sirenOsc.connect(sirenFilter).connect(sirenGain).connect(ambienceGain);
    sirenOsc.start();
    this.sirenOsc = sirenOsc;
    this.sirenGain = sirenGain;
  }
}
