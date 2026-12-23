import React, { useRef, useState } from 'react';
import { Mic, SlidersHorizontal, Square, Subtitles, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { VICE_SCENES } from '../data/scenes';
import type { AudioVolumes } from '../audio/ViceAudioEngine';

interface AudioDockProps {
  audioEnabled: boolean;
  voicePlaying: boolean;
  volumes: AudioVolumes;
  showSubtitles: boolean;
  onToggleAudio: () => void;
  onChangeVolumes: (next: AudioVolumes) => void;
  onToggleSubtitles: () => void;
  onUploadMasterVoice: (file: File) => void;
  onUploadSceneVoice: (sceneId: string, file: File) => void;
}

export const AudioDock: React.FC<AudioDockProps> = ({
  audioEnabled,
  voicePlaying,
  volumes,
  showSubtitles,
  onToggleAudio,
  onChangeVolumes,
  onToggleSubtitles,
  onUploadMasterVoice,
  onUploadSceneVoice,
}) => {
  const [open, setOpen] = useState(false);
  const [recordingScene, setRecordingScene] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string>('No custom voice track loaded');
  const [loadedScenes, setLoadedScenes] = useState<Record<string, boolean>>({});
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const masterInputRef = useRef<HTMLInputElement | null>(null);

  const handleStartRecord = async (target: string) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (target === 'master') {
          onUploadMasterVoice(new File([blob], 'narration.webm', { type: blob.type }));
          setVoiceStatus('Recorded full narration track');
        } else {
          onUploadSceneVoice(target, new File([blob], `${target}.webm`, { type: blob.type }));
          setLoadedScenes((prev) => ({ ...prev, [target]: true }));
          const match = VICE_SCENES.find((s) => s.id === target);
          setVoiceStatus(`Recorded voice for ${match?.title ?? target}`);
        }
        setRecordingScene(null);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingScene(target);
      setVoiceStatus('Recording microphone...');
    } catch {
      setVoiceStatus('Microphone access denied or unavailable');
    }
  };

  const handleStopRecord = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <>
      {/* Minimal corner audio controls (top-right, clear of central 3D viewport) */}
      <div className="fixed top-5 right-5 z-40 flex items-center gap-2 md:top-6 md:right-8">
        <button
          type="button"
          onClick={onToggleSubtitles}
          aria-label={showSubtitles ? 'Hide narration subtitles' : 'Show narration subtitles'}
          className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d8ff] ${
            showSubtitles
              ? 'border-[#24d8ff]/70 bg-[#090612]/80 text-[#24d8ff]'
              : 'border-white/20 bg-[#090612]/65 text-white/75 hover:border-white/50 hover:text-white'
          }`}
          title={showSubtitles ? 'Hide subtitles' : 'Show subtitles'}
        >
          <Subtitles className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Open audio and voice narration controls"
          className={`hidden h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium tracking-[0.18em] uppercase transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d8ff] whitespace-nowrap shrink-0 ${
            open
              ? 'border-[#ff2e88] bg-[#090612]/90 text-white'
              : 'border-white/20 bg-[#090612]/65 text-white/80 hover:border-white/50 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Voice &amp; Mix</span>
        </button>

        <button
          type="button"
          data-audio-toggle="true"
          onClick={onToggleAudio}
          aria-label={audioEnabled ? 'Mute audio' : 'Enable audio'}
          className={`flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium tracking-[0.2em] uppercase transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#24d8ff] whitespace-nowrap shrink-0 ${
            audioEnabled
              ? 'border-[#ff2e88]/80 bg-[#ff2e88]/20 text-white'
              : 'border-white/25 bg-[#090612]/70 text-white/90 hover:border-[#ff2e88]'
          }`}
        >
          {audioEnabled ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
          <span>{audioEnabled ? 'Sound On' : 'Sound Off'}</span>
        </button>
      </div>

      {/* Expandable Audio & Voice Narration Panel (solid dark rgba, zero backdrop-blur over WebGL) */}
      {open && (
        <aside
          aria-label="Audio mixer and voice narration"
          className="fixed top-20 right-5 z-40 w-[min(340px,calc(100vw-40px))] rounded-2xl border border-white/15 bg-[#0c0818]/95 p-5 text-white shadow-2xl md:right-8"
        >
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h3 className="font-display text-2xl font-bold tracking-wide uppercase">Audio &amp; Narration</h3>
              <p className="text-xs text-white/55">
                {voicePlaying ? 'Narration active · Music ducked' : voiceStatus}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close audio panel"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mix Sliders */}
          <div className="space-y-3.5 text-xs">
            <label className="block">
              <div className="mb-1 flex justify-between text-white/75">
                <span>Soundtrack · My Only Vice</span>
                <span className="tabular-nums">{Math.round(volumes.music * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volumes.music}
                onChange={(e) => onChangeVolumes({ ...volumes, music: parseFloat(e.target.value) })}
                className="h-1 w-full cursor-pointer accent-[#ff2e88]"
              />
            </label>

            <label className="block">
              <div className="mb-1 flex justify-between text-white/75">
                <span>City &amp; Ocean Ambience</span>
                <span className="tabular-nums">{Math.round(volumes.ambience * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volumes.ambience}
                onChange={(e) => onChangeVolumes({ ...volumes, ambience: parseFloat(e.target.value) })}
                className="h-1 w-full cursor-pointer accent-[#24d8ff]"
              />
            </label>

            <label className="block">
              <div className="mb-1 flex justify-between text-white/75">
                <span>Voice Narration</span>
                <span className="tabular-nums">{Math.round(volumes.narration * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volumes.narration}
                onChange={(e) => onChangeVolumes({ ...volumes, narration: parseFloat(e.target.value) })}
                className="h-1 w-full cursor-pointer accent-[#ffbe5c]"
              />
            </label>
          </div>

          {/* Master Voice Narration Upload / Record */}
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="mb-2.5 text-xs font-medium tracking-[0.18em] text-white/70 uppercase">
              Your Recorded Voice
            </p>
            <input
              ref={masterInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadMasterVoice(file);
                  setVoiceStatus(`Loaded ${file.name}`);
                }
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => masterInputRef.current?.click()}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/20 px-3 py-2 text-xs text-white/90 transition-colors hover:border-[#24d8ff] hover:text-white"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Audio</span>
              </button>
              <button
                type="button"
                onClick={() => (recordingScene === 'master' ? handleStopRecord() : handleStartRecord('master'))}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-xs transition-colors ${
                  recordingScene === 'master'
                    ? 'border-[#ff2e88] bg-[#ff2e88]/25 text-white'
                    : 'border-white/20 text-white/90 hover:border-[#ff2e88]'
                }`}
              >
                {recordingScene === 'master' ? (
                  <>
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Record Full</span>
                  </>
                )}
              </button>
            </div>

            {/* Per-scene narration quick recorder */}
            <div className="mt-4 max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {VICE_SCENES.map((scene) => {
                const isRec = recordingScene === scene.id;
                const hasClip = Boolean(loadedScenes[scene.id]);
                return (
                  <div
                    key={scene.id}
                    className="flex items-center justify-between border-b border-white/5 py-1.5 text-xs"
                  >
                    <span className="truncate pr-2 text-white/80">
                      {scene.number}. {scene.title}
                      {hasClip ? ' · Loaded' : ''}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <label className="cursor-pointer rounded-full px-2 py-0.5 text-[11px] text-white/60 transition-colors hover:bg-white/10 hover:text-[#24d8ff]">
                        File
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              onUploadSceneVoice(scene.id, f);
                              setLoadedScenes((prev) => ({ ...prev, [scene.id]: true }));
                              setVoiceStatus(`Loaded voice for ${scene.title}`);
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => (isRec ? handleStopRecord() : handleStartRecord(scene.id))}
                        className={`cursor-pointer rounded-full px-2 py-0.5 text-[11px] transition-colors ${
                          isRec ? 'bg-[#ff2e88]/20 text-[#ff2e88]' : 'text-white/60 hover:bg-white/10 hover:text-[#ff2e88]'
                        }`}
                      >
                        {isRec ? 'Stop' : 'Rec'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
