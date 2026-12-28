import {
  COIN_STREAK_RESET_MS,
  getCoinPitchPlan,
  getCollisionSoundProfile,
  getNearMissAudioPlan,
  type SoundImpactKind,
} from './audioProfiles';
import type { GameSettings, MusicTrackId, ObstacleKind, SurfaceType, WeatherType } from './types';

export type MusicMode = 'title' | 'playing' | 'paused' | 'gameover';
const COASTAL_BGM_SRC = '/assets/aistudio/Coastal_Momentum_fbe161bb.mp3';
const CUSTOM_BGM_DB = 'kharayo_surf_audio_v1';
const CUSTOM_BGM_STORE = 'tracks';
const CUSTOM_BGM_KEY = 'coastal_custom';

export interface MusicPlaybackStatus {
  externalMissing: boolean;
  customTrackName: string | null;
}

function saveCustomTrackToIdb(blob: Blob, name: string): void {
  try {
    if (typeof indexedDB === 'undefined') return;
    const req = indexedDB.open(CUSTOM_BGM_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(CUSTOM_BGM_STORE)) {
        req.result.createObjectStore(CUSTOM_BGM_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(CUSTOM_BGM_STORE, 'readwrite');
      tx.objectStore(CUSTOM_BGM_STORE).put({ blob, name }, CUSTOM_BGM_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    };
  } catch {
    // Ignore storage errors
  }
}

function loadCustomTrackFromIdb(): Promise<{ blob: Blob; name: string } | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(CUSTOM_BGM_DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(CUSTOM_BGM_STORE)) {
          req.result.createObjectStore(CUSTOM_BGM_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(CUSTOM_BGM_STORE, 'readonly');
        const getReq = tx.objectStore(CUSTOM_BGM_STORE).get(CUSTOM_BGM_KEY);
        getReq.onsuccess = () => {
          const val = getReq.result as { blob?: Blob; name?: string } | undefined;
          db.close();
          if (val?.blob && val?.name) resolve({ blob: val.blob, name: val.name });
          else resolve(null);
        };
        getReq.onerror = () => {
          db.close();
          resolve(null);
        };
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// Cheerful D-major pentatonic scale frequencies moved to audioProfiles.ts

// 32-step (2 bars of 16th notes) Modern Em - C - G - D Electronic Groove
// Deep sub-bass frequencies (E1=41.20, G1=49.00, A1=55.00, B1=61.74, C2=65.41, D2=73.42, E2=82.41)
const RUN_BASS_HZ: (number | null)[] = [
  41.20, null, 41.20, 82.41,  null, 41.20, 41.20, null,
  65.41, null, 65.41, 130.81, null, 65.41, 61.74, null,
  49.00, null, 49.00, 98.00,  null, 49.00, 49.00, null,
  73.42, null, 73.42, 146.83, null, 61.74, 55.00, null,
];

const TITLE_BASS_HZ: (number | null)[] = [
  41.20, null, null, null,    null, null, 41.20, null,
  65.41, null, null, null,    null, null, 65.41, null,
  49.00, null, null, null,    null, null, 49.00, null,
  73.42, null, null, 73.42,   null, null, 61.74, null,
];

// Modern Future-Bass chord voicings (Em7 -> Cmaj7 -> G6 -> Dadd9)
const GROOVE_CHORDS_HZ: number[][] = [
  [164.81, 246.94, 329.63, 392.00], // Em7
  [130.81, 196.00, 261.63, 329.63], // Cmaj
  [196.00, 293.66, 392.00, 493.88], // Gmaj
  [146.83, 220.00, 293.66, 369.99], // Dmaj
];

// Catchy modern synth pluck lead (E4..E5)
const RUN_LEAD_HZ: (number | null)[] = [
  659.25, null, 587.33, null,  493.88, null, 659.25, null,
  523.25, null, 587.33, null,  659.25, null, 783.99, null,
  783.99, null, 659.25, null,  587.33, null, 493.88, null,
  587.33, null, 659.25, 739.99, 587.33, null, 493.88, null,
];

const TITLE_LEAD_HZ: (number | null)[] = [
  659.25, null, null, 587.33,  null, null, 493.88, null,
  523.25, null, null, null,    587.33, null, 659.25, null,
  783.99, null, null, 659.25,  null, null, 587.33, null,
  587.33, null, null, null,    493.88, null, null, null,
];

export class SledAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private initialized = false;

  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private bassBus: GainNode | null = null;
  private musicDuckBus: GainNode | null = null;

  private slideGain: GainNode | null = null;
  private slideFilter: BiquadFilterNode | null = null;
  private slideSubGain: GainNode | null = null;
  private slideSubFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rocketSubGain: GainNode | null = null;
  private rocketJetGain: GainNode | null = null;
  private rocketJetFilter: BiquadFilterNode | null = null;
  private weatherBus: GainNode | null = null;
  private weatherWindGain: GainNode | null = null;
  private weatherWhistleGain: GainNode | null = null;
  private weatherRainHissGain: GainNode | null = null;
  private weatherRainPatterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private bgmAudio: HTMLAudioElement | null = null;
  private musicTrack: MusicTrackId = 'coastal';
  private musicVolume = 0.72;
  private sfxVolume = 0.85;
  private ambienceVolume = 0.7;
  private externalBgmChecked = false;
  private externalBgmMissing = false;
  private customBgmUrl: string | null = null;
  private customBgmName: string | null = null;
  private statusListeners = new Set<(status: MusicPlaybackStatus) => void>();
  private userUnlocked = false;
  private backgroundPaused = false;

  private musicMode: MusicMode = 'title';
  private weather: WeatherType = 'sunny';
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private nextNoteTime = 0;
  private speedNorm = 0;
  private lastWhooshMs = 0;
  private nextRocketCrackleMs = 0;
  private nextWaterLapMs = 0;
  private nextBirdMs = 0;
  private nextGustMs = 0;
  private nextDropMs = 0;
  private nextThunderMs = 0;
  private lastCoinPickupMs = 0;
  private lastCoinPlayMs = 0;
  private coinStreakCount = 0;

  public onMusicStatusChange(listener: (status: MusicPlaybackStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.getMusicStatus());
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public getMusicStatus(): MusicPlaybackStatus {
    return {
      externalMissing: this.externalBgmMissing && !this.customBgmUrl,
      customTrackName: this.customBgmName,
    };
  }

  private emitMusicStatus(): void {
    const status = this.getMusicStatus();
    this.statusListeners.forEach((fn) => fn(status));
  }

  private isExternalBgmReady(): boolean {
    return Boolean(this.customBgmUrl) || !this.externalBgmMissing;
  }

  private shouldUseSynthSequencer(): boolean {
    if (this.musicVolume <= 0.001) return false;
    if (this.musicTrack === 'synth') return true;
    if (this.musicTrack === 'coastal' && !this.isExternalBgmReady()) return true;
    return false;
  }

  private probeBundledBgm(): void {
    if (this.externalBgmChecked || typeof window === 'undefined') return;
    this.externalBgmChecked = true;

    // First try loading any user-selected MP3 persisted in IndexedDB
    void loadCustomTrackFromIdb().then((saved) => {
      if (saved) {
        if (this.customBgmUrl) URL.revokeObjectURL(this.customBgmUrl);
        this.customBgmUrl = URL.createObjectURL(saved.blob);
        this.customBgmName = saved.name;
        this.externalBgmMissing = false;
        if (this.bgmAudio) {
          this.bgmAudio.src = this.customBgmUrl;
          this.bgmAudio.load();
        }
        this.emitMusicStatus();
        this.applyBusVolumes();
        if (this.userUnlocked) this.syncExternalBgm(true);
        return;
      }

      // Otherwise verify the bundled MP3 isn't missing (Vite SPA fallback returns text/html!)
      if (typeof fetch !== 'function') return;
      void fetch(COASTAL_BGM_SRC, { method: 'HEAD' })
        .then((res) => {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          const okAudio = res.ok && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'));
          if (!okAudio && !this.customBgmUrl) {
            this.externalBgmMissing = true;
            this.emitMusicStatus();
            this.applyBusVolumes();
          }
        })
        .catch(() => {
          if (!this.customBgmUrl) {
            this.externalBgmMissing = true;
            this.emitMusicStatus();
            this.applyBusVolumes();
          }
        });
    });
  }

  public async setCustomBgmFile(file: File): Promise<string> {
    if (this.customBgmUrl) URL.revokeObjectURL(this.customBgmUrl);
    this.customBgmUrl = URL.createObjectURL(file);
    this.customBgmName = file.name.replace(/\.[^.]+$/, '');
    this.externalBgmMissing = false;
    this.musicTrack = 'coastal';
    saveCustomTrackToIdb(file, this.customBgmName);

    const el = this.ensureBgmAudio();
    if (el) {
      el.src = this.customBgmUrl;
      el.load();
    }
    this.emitMusicStatus();
    this.unlock();
    this.applyBusVolumes();
    this.syncExternalBgm(true);
    return this.customBgmName;
  }

  private ensureBgmAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.bgmAudio) {
      const el = new Audio(this.customBgmUrl ?? COASTAL_BGM_SRC);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      el.addEventListener('error', () => {
        if (!this.customBgmUrl) {
          this.externalBgmMissing = true;
          this.emitMusicStatus();
          this.applyBusVolumes();
        }
      });
      this.bgmAudio = el;
    }
    return this.bgmAudio;
  }

  private getMusicModeScale(mode: MusicMode): number {
    if (mode === 'playing') return 1.0;
    if (mode === 'title') return 0.74;
    if (mode === 'paused') return 0.25;
    return 0.2;
  }

  private syncExternalBgm(tryPlay: boolean): void {
    this.probeBundledBgm();
    const el = this.ensureBgmAudio();
    if (!el) return;
    const shouldPlay =
      !this.muted &&
      !this.backgroundPaused &&
      this.musicTrack === 'coastal' &&
      this.isExternalBgmReady() &&
      this.musicVolume > 0.001;

    if (!shouldPlay) {
      el.volume = 0;
      if (!el.paused) {
        el.pause();
      }
      return;
    }

    const expectedSrc = this.customBgmUrl ?? COASTAL_BGM_SRC;
    if (this.customBgmUrl && el.src !== expectedSrc) {
      el.src = expectedSrc;
      el.load();
    }

    const targetVol = Math.max(0, Math.min(1, this.musicVolume * this.getMusicModeScale(this.musicMode)));
    el.volume = targetVol;
    if (tryPlay && el.paused) {
      void el.play().catch((err) => {
        // Only mark missing on media/decode errors, NOT autoplay NotAllowedError
        const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
        if (name === 'NotSupportedError' && !this.customBgmUrl) {
          this.externalBgmMissing = true;
          this.emitMusicStatus();
          this.applyBusVolumes();
        }
      });
    }
  }

  private applyBusVolumes(): void {
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted || this.backgroundPaused ? 0 : 0.88, now, 0.04);
      }
      if (this.sfxBus) {
        this.sfxBus.gain.setTargetAtTime(this.sfxVolume, now, 0.04);
      }
      if (this.musicBus) {
        const synthBase = this.musicMode === 'playing' ? 0.62 : this.musicMode === 'title' ? 0.44 : 0.1;
        const synthTarget = this.shouldUseSynthSequencer() ? synthBase * this.musicVolume : 0;
        this.musicBus.gain.setTargetAtTime(synthTarget, now, 0.08);
      }
      if (this.weatherBus) {
        const wBase = this.musicMode === 'playing' ? 0.92 : this.musicMode === 'title' ? 0.56 : 0.14;
        this.weatherBus.gain.setTargetAtTime(wBase * this.ambienceVolume, now, 0.16);
      }
    }
    this.syncExternalBgm(this.userUnlocked && (this.musicMode === 'playing' || this.musicMode === 'title'));
  }

  public applyAudioSettings(settings: GameSettings): void {
    const prevTrack = this.musicTrack;
    this.musicTrack = settings.musicTrack;
    this.musicVolume = settings.musicVolume;
    this.sfxVolume = settings.sfxVolume;
    this.ambienceVolume = settings.ambienceVolume;
    this.setMuted(settings.muted);
    this.applyBusVolumes();
    if (prevTrack !== this.musicTrack || (!this.muted && this.musicTrack === 'coastal' && this.musicVolume > 0.001)) {
      this.syncExternalBgm(true);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted || this.backgroundPaused ? 0 : 0.88, now, 0.04);
    }
    if (muted) {
      if (this.slideGain && this.ctx) {
        this.slideGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      if (this.slideSubGain && this.ctx) {
        this.slideSubGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      if (this.windGain && this.ctx) {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      if (this.rocketSubGain && this.ctx) {
        this.rocketSubGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      if (this.rocketJetGain && this.ctx) {
        this.rocketJetGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    }
    this.syncExternalBgm(!muted);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.playUiClick();
    }
    return this.muted;
  }

  public setMusicMode(mode: MusicMode): void {
    this.musicMode = mode;
    this.applyBusVolumes();
    if (this.ctx && (mode === 'playing' || mode === 'title')) {
      this.nextNoteTime = Math.max(this.nextNoteTime, this.ctx.currentTime + 0.04);
    }
  }

  /** Suspends Web Audio and pauses external BGM when minimized/hidden, resuming cleanly on return. */
  public setBackgroundPaused(paused: boolean): void {
    if (this.backgroundPaused === paused) return;
    this.backgroundPaused = paused;

    if (paused) {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
      }
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
      if (this.bgmAudio && !this.bgmAudio.paused) {
        this.bgmAudio.pause();
      }
      return;
    }

    // Returning to foreground: never override an explicit mute state
    if (this.muted) return;
    if (this.ctx && this.userUnlocked) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
    this.applyBusVolumes();
  }

  public setWeather(weather: WeatherType): void {
    this.weather = weather;
    this.applyWeatherLevels();
  }

  private applyWeatherLevels(): void {
    if (
      !this.ctx ||
      !this.weatherWindGain ||
      !this.weatherWhistleGain ||
      !this.weatherRainHissGain ||
      !this.weatherRainPatterGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const w = this.weather;
    const windTarget = w === 'windy' ? 0.17 : w === 'rainy' ? 0.048 : 0.024;
    const whistleTarget = w === 'windy' ? 0.055 : 0;
    const rainHissTarget = w === 'rainy' ? 0.125 : 0;
    const rainPatterTarget = w === 'rainy' ? 0.09 : 0;

    this.weatherWindGain.gain.setTargetAtTime(windTarget, now, 0.38);
    this.weatherWhistleGain.gain.setTargetAtTime(whistleTarget, now, 0.38);
    this.weatherRainHissGain.gain.setTargetAtTime(rainHissTarget, now, 0.38);
    this.weatherRainPatterGain.gain.setTargetAtTime(rainPatterTarget, now, 0.38);
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    this.userUnlocked = true;
    this.probeBundledBgm();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          // Ignore AudioContext creation failures
        }
      }
    }
    if (!this.backgroundPaused && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.initialized && this.ctx) {
      this.setupAudioGraph();
      this.startMusicSequencer();
      this.initialized = true;
    }
    this.applyBusVolumes();
    if (!this.backgroundPaused) {
      this.syncExternalBgm(true);
    }
  }

  private setupAudioGraph(): void {
    if (!this.ctx) return;

    // Studio Compressor -> Master Gain -> Speakers
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    const master = this.ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.85;
    compressor.connect(master);
    master.connect(this.ctx.destination);
    this.masterGain = master;

    // Dedicated SFX Mix Bus -> Studio Compressor
    const sBus = this.ctx.createGain();
    sBus.gain.value = this.sfxVolume;
    sBus.connect(compressor);
    this.sfxBus = sBus;

    // Canyon Delay / Echo Send Bus for shimmering chimes & flute air
    const echoIn = this.ctx.createGain();
    echoIn.gain.value = 0.26;
    const delay = this.ctx.createDelay(0.5);
    delay.delayTime.value = 0.19;
    const echoFilter = this.ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 2300;
    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.24;

    echoIn.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(feedback);
    feedback.connect(delay);
    echoFilter.connect(compressor);
    this.echoSend = echoIn;

    // Dedicated Music Bus -> Studio Compressor
    const mBus = this.ctx.createGain();
    const synthInitBase = this.musicMode === 'playing' ? 0.62 : 0.44;
    mBus.gain.value = this.shouldUseSynthSequencer() ? synthInitBase * this.musicVolume : 0;
    mBus.connect(compressor);
    this.musicBus = mBus;

    // Sidechained Synth Chord / Pad Duck Bus
    const duckBus = this.ctx.createGain();
    duckBus.gain.value = 1.0;
    duckBus.connect(mBus);
    this.musicDuckBus = duckBus;

    // Heavy Punchy Sub-Bass Bus (Warm Soft-Clip Saturation + +7.5dB Lowshelf @ 72Hz)
    const bBus = this.ctx.createGain();
    bBus.gain.value = 1.0;
    const bassDrive = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 255 - 1;
      curve[i] = Math.tanh(x * 1.9);
    }
    bassDrive.curve = curve;
    bassDrive.oversample = '2x';
    const bassShelf = this.ctx.createBiquadFilter();
    bassShelf.type = 'lowshelf';
    bassShelf.frequency.value = 78;
    bassShelf.gain.value = 7.5;
    const bassSafetyLp = this.ctx.createBiquadFilter();
    bassSafetyLp.type = 'lowpass';
    bassSafetyLp.frequency.value = 920;

    bBus.connect(bassDrive);
    bassDrive.connect(bassShelf);
    bassShelf.connect(bassSafetyLp);
    bassSafetyLp.connect(mBus);
    this.bassBus = bBus;

    // Shared 2-second smooth pink-ish noise buffer
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = Math.max(-1, Math.min(1, last * 2.4));
    }
    this.noiseBuffer = buffer;

    // Continuous Surface Slide Bed (High texture + Low hydrodynamic/timber resonance)
    const slideSrc = this.ctx.createBufferSource();
    slideSrc.buffer = buffer;
    slideSrc.loop = true;
    const slideFilter = this.ctx.createBiquadFilter();
    slideFilter.type = 'bandpass';
    slideFilter.frequency.value = 520;
    slideFilter.Q.value = 1.0;
    const slideGain = this.ctx.createGain();
    slideGain.gain.value = 0;
    slideSrc.connect(slideFilter);
    slideFilter.connect(slideGain);
    slideGain.connect(sBus);

    const slideSubFilter = this.ctx.createBiquadFilter();
    slideSubFilter.type = 'lowpass';
    slideSubFilter.frequency.value = 260;
    slideSubFilter.Q.value = 1.4;
    const slideSubGain = this.ctx.createGain();
    slideSubGain.gain.value = 0;
    slideSrc.connect(slideSubFilter);
    slideSubFilter.connect(slideSubGain);
    slideSubGain.connect(sBus);

    slideSrc.start();
    this.slideFilter = slideFilter;
    this.slideGain = slideGain;
    this.slideSubFilter = slideSubFilter;
    this.slideSubGain = slideSubGain;

    // Continuous High-Speed Mountain Wind Bed
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.75;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(sBus);
    windSrc.start();
    this.windFilter = windFilter;
    this.windGain = windGain;

    // Continuous Dual-Band Rocket Engine Combustion & Afterburner Roar
    const rocketNoiseSrc = this.ctx.createBufferSource();
    rocketNoiseSrc.buffer = buffer;
    rocketNoiseSrc.loop = true;

    const rocketSubLp = this.ctx.createBiquadFilter();
    rocketSubLp.type = 'lowpass';
    rocketSubLp.frequency.value = 210;
    rocketSubLp.Q.value = 2.0;
    const rocketSubGain = this.ctx.createGain();
    rocketSubGain.gain.value = 0;
    rocketNoiseSrc.connect(rocketSubLp);
    rocketSubLp.connect(rocketSubGain);
    rocketSubGain.connect(sBus);

    // Subtle 56Hz combustion chamber harmonic throb
    const rocketOsc = this.ctx.createOscillator();
    rocketOsc.type = 'sawtooth';
    rocketOsc.frequency.value = 56;
    const rocketOscLp = this.ctx.createBiquadFilter();
    rocketOscLp.type = 'lowpass';
    rocketOscLp.frequency.value = 145;
    const rocketOscGain = this.ctx.createGain();
    rocketOscGain.gain.value = 0.24;
    rocketOsc.connect(rocketOscLp);
    rocketOscLp.connect(rocketOscGain);
    rocketOscGain.connect(rocketSubGain);

    const rocketJetFilter = this.ctx.createBiquadFilter();
    rocketJetFilter.type = 'bandpass';
    rocketJetFilter.frequency.value = 1050;
    rocketJetFilter.Q.value = 0.65;
    const rocketJetGain = this.ctx.createGain();
    rocketJetGain.gain.value = 0;
    rocketNoiseSrc.connect(rocketJetFilter);
    rocketJetFilter.connect(rocketJetGain);
    rocketJetGain.connect(sBus);

    rocketNoiseSrc.start();
    rocketOsc.start();
    this.rocketSubGain = rocketSubGain;
    this.rocketJetFilter = rocketJetFilter;
    this.rocketJetGain = rocketJetGain;

    // Dedicated Ambient Weather Bus (Wind gusts, mountain air whistle, monsoon rain hiss & patter)
    const wBus = this.ctx.createGain();
    const wInitBase = this.musicMode === 'playing' ? 0.92 : 0.56;
    wBus.gain.value = wInitBase * this.ambienceVolume;
    wBus.connect(compressor);
    this.weatherBus = wBus;

    // 1. Ambient Mountain Wind Layer + Slow Organic LFO Filter Sweep
    const ambWindSrc = this.ctx.createBufferSource();
    ambWindSrc.buffer = buffer;
    ambWindSrc.loop = true;
    const ambWindFilter = this.ctx.createBiquadFilter();
    ambWindFilter.type = 'bandpass';
    ambWindFilter.frequency.value = 320;
    ambWindFilter.Q.value = 1.3;
    const windLfo = this.ctx.createOscillator();
    windLfo.frequency.value = 0.17;
    const windLfoGain = this.ctx.createGain();
    windLfoGain.gain.value = 165;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(ambWindFilter.frequency);
    const ambWindGain = this.ctx.createGain();
    ambWindGain.gain.value = 0;
    ambWindSrc.connect(ambWindFilter);
    ambWindFilter.connect(ambWindGain);
    ambWindGain.connect(wBus);
    ambWindSrc.start();
    windLfo.start();
    this.weatherWindGain = ambWindGain;

    // 2. High Alpine Ridge Wind Whistle Layer
    const whistleSrc = this.ctx.createBufferSource();
    whistleSrc.buffer = buffer;
    whistleSrc.loop = true;
    const whistleFilter = this.ctx.createBiquadFilter();
    whistleFilter.type = 'bandpass';
    whistleFilter.frequency.value = 960;
    whistleFilter.Q.value = 3.2;
    const whistleLfo = this.ctx.createOscillator();
    whistleLfo.frequency.value = 0.11;
    const whistleLfoGain = this.ctx.createGain();
    whistleLfoGain.gain.value = 390;
    whistleLfo.connect(whistleLfoGain);
    whistleLfoGain.connect(whistleFilter.frequency);
    const whistleGain = this.ctx.createGain();
    whistleGain.gain.value = 0;
    whistleSrc.connect(whistleFilter);
    whistleFilter.connect(whistleGain);
    whistleGain.connect(wBus);
    whistleSrc.start(0, 0.35);
    whistleLfo.start();
    this.weatherWhistleGain = whistleGain;

    // 3. Monsoon Rainfall Steady Air Hiss
    const rainHissSrc = this.ctx.createBufferSource();
    rainHissSrc.buffer = buffer;
    rainHissSrc.loop = true;
    const rainHp = this.ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 920;
    const rainLp = this.ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 5600;
    const rainHissGain = this.ctx.createGain();
    rainHissGain.gain.value = 0;
    rainHissSrc.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainHissGain);
    rainHissGain.connect(wBus);
    rainHissSrc.start(0, 0.7);
    this.weatherRainHissGain = rainHissGain;

    // 4. Monsoon Ground/Water Patter Bed
    const rainPatSrc = this.ctx.createBufferSource();
    rainPatSrc.buffer = buffer;
    rainPatSrc.loop = true;
    const rainPatFilter = this.ctx.createBiquadFilter();
    rainPatFilter.type = 'bandpass';
    rainPatFilter.frequency.value = 480;
    rainPatFilter.Q.value = 0.85;
    const rainPatGain = this.ctx.createGain();
    rainPatGain.gain.value = 0;
    rainPatSrc.connect(rainPatFilter);
    rainPatFilter.connect(rainPatGain);
    rainPatGain.connect(wBus);
    rainPatSrc.start(0, 1.15);
    this.weatherRainPatterGain = rainPatGain;

    this.applyWeatherLevels();
  }

  private startMusicSequencer(): void {
    if (this.musicTimerId !== null || typeof window === 'undefined' || !this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    const nowInit = performance.now();
    this.nextBirdMs = nowInit + 1400;
    this.nextGustMs = nowInit + 900;
    this.nextDropMs = nowInit + 250;
    this.nextThunderMs = nowInit + 4500;

    this.musicTimerId = window.setInterval(() => {
      if (this.backgroundPaused || !this.ctx || this.ctx.state !== 'running' || this.muted) return;

      // Dynamic Real-Weather Micro-Events (Bird Chirps, Wind Gusts, Raindrops & Distant Thunder)
      if ((this.musicMode === 'playing' || this.musicMode === 'title') && this.ambienceVolume > 0.01) {
        this.tickWeatherMicroEvents();
      }

      if (
        !this.shouldUseSynthSequencer() ||
        (this.musicMode !== 'playing' && this.musicMode !== 'title')
      ) {
        return;
      }

      const lookAhead = 0.18;
      if (this.nextNoteTime < this.ctx.currentTime - 0.25) {
        this.nextNoteTime = this.ctx.currentTime + 0.03;
      }
      while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
        this.scheduleMusicStep(this.musicStep, this.nextNoteTime);
        const bpm = this.musicMode === 'playing' ? 126 + this.speedNorm * 12 : 100;
        const stepSec = 60 / bpm / 4; // 16th-note modern trap/dance grid (32 steps = 2 bars)
        this.nextNoteTime += stepSec;
        this.musicStep = (this.musicStep + 1) % 32;
      }
    }, 45);
  }

  private tickWeatherMicroEvents(): void {
    const nowMs = performance.now();
    if (this.weather === 'sunny' && nowMs >= this.nextBirdMs) {
      this.nextBirdMs = nowMs + 2800 + Math.random() * 2600;
      this.playBirdChirp();
    } else if (this.weather === 'windy' && nowMs >= this.nextGustMs) {
      this.nextGustMs = nowMs + 2600 + Math.random() * 2800;
      this.playWindGust();
    } else if (this.weather === 'rainy') {
      if (nowMs >= this.nextDropMs) {
        this.nextDropMs = nowMs + 240 + Math.random() * 380;
        this.playRaindropPlip();
      }
      if (nowMs >= this.nextThunderMs) {
        this.nextThunderMs = nowMs + 9000 + Math.random() * 7000;
        this.playDistantThunder();
      }
    }
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.weatherBus) return;
    const now = this.ctx.currentTime;
    const chirps = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < chirps; i++) {
      const t = now + i * (0.11 + Math.random() * 0.05);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const f = 2250 + Math.random() * 850;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * (1.28 + Math.random() * 0.15), t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.085);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.036, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.weatherBus);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  private playWindGust(): void {
    if (!this.ctx || !this.weatherBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.9;
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(1150, now + 0.75);
    bp.frequency.exponentialRampToValueAtTime(420, now + 1.85);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.weatherBus);
    src.start(now, Math.random() * 0.4, 1.95);
  }

  private playRaindropPlip(): void {
    if (!this.ctx || !this.weatherBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const f = 820 + Math.random() * 980;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.38, now + 0.032);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.weatherBus);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  private playDistantThunder(): void {
    if (!this.ctx || !this.weatherBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(170, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 2.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.25);
    gain.gain.setValueAtTime(0.18, now + 0.75);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.weatherBus);
    src.start(now, Math.random() * 0.2, 2.5);
  }

  private scheduleMusicStep(step: number, when: number): void {
    if (!this.ctx || !this.musicBus) return;
    const isPlaying = this.musicMode === 'playing';
    const barIdx = Math.floor(step / 8); // 0..3 (Em -> C -> G -> D)
    const chord = GROOVE_CHORDS_HZ[barIdx];

    // 1. Punchy 808 Kick + Sidechain Pump
    const isKickStep = isPlaying
      ? step % 8 === 0 || step === 14 || step === 22 || step === 30
      : step === 0 || step === 14 || step === 16 || step === 26;
    if (isKickStep) {
      this.playModernKick(when, isPlaying ? 0.52 : 0.36);
      // Sidechain duck on synth chords
      if (this.musicDuckBus) {
        this.musicDuckBus.gain.cancelScheduledValues(when);
        this.musicDuckBus.gain.setValueAtTime(0.28, when);
        this.musicDuckBus.gain.exponentialRampToValueAtTime(1.0, when + 0.19);
      }
    }

    // 2. Crisp Clap / Snare Backbeat (Beats 2 & 4 in half-time or driving dance backbeat)
    const isSnareStep = isPlaying ? step % 8 === 4 : step === 8 || step === 24;
    if (isSnareStep) {
      this.playModernClap(when, isPlaying ? 0.2 : 0.14);
    }

    // 3. Modern Trap / Electronic Hi-Hat Pattern
    if (isPlaying) {
      if (step % 2 === 0 || step >= 26) {
        const isOpen = step === 6 || step === 22;
        this.playHiHat(when, isOpen ? 0.085 : step >= 26 ? 0.045 : 0.055, isOpen);
      }
    } else if (step % 2 === 0 || step === 15 || step === 31) {
      this.playHiHat(when, step % 4 === 2 ? 0.048 : 0.025, step === 14);
    }

    // 4. Deep Sub-808 + Resonant Synth Growl Bassline
    const bassHz = (isPlaying ? RUN_BASS_HZ : TITLE_BASS_HZ)[step];
    if (bassHz) {
      this.playModernBass(
        bassHz,
        when,
        isPlaying ? 0.22 : 0.38,
        isPlaying ? 0.42 : 0.36
      );
    }

    // 5. Lush Sidechained Future-Bass Synth Chords
    const isChordHit = isPlaying
      ? step % 8 === 0 || step % 8 === 3 || step % 8 === 6
      : step % 8 === 0;
    if (isChordHit) {
      this.playModernChord(
        chord,
        when,
        isPlaying ? 0.22 : 0.46,
        isPlaying ? 0.09 : 0.08
      );
    }

    // 6. Modern Catchy Synth Pluck Lead
    const leadHz = (isPlaying ? RUN_LEAD_HZ : TITLE_LEAD_HZ)[step];
    if (leadHz) {
      this.playModernLead(
        leadHz,
        when,
        isPlaying ? 0.19 : 0.28,
        isPlaying ? 0.11 : 0.085
      );
    }
  }

  private playModernKick(when: number, level: number): void {
    if (!this.ctx || !this.bassBus || !this.musicBus) return;
    // Deep 808 Sub Body -> bassBus for chest thump
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(168, when);
    subOsc.frequency.exponentialRampToValueAtTime(52, when + 0.042);
    subOsc.frequency.exponentialRampToValueAtTime(40, when + 0.21);

    subGain.gain.setValueAtTime(0.001, when);
    subGain.gain.linearRampToValueAtTime(level, when + 0.004);
    subGain.gain.setValueAtTime(level * 0.82, when + 0.05);
    subGain.gain.exponentialRampToValueAtTime(0.001, when + 0.24);

    subOsc.connect(subGain);
    subGain.connect(this.bassBus);
    subOsc.start(when);
    subOsc.stop(when + 0.25);

    // Tight Transient Punch Click -> musicBus
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(340, when);
    clickOsc.frequency.exponentialRampToValueAtTime(90, when + 0.025);
    clickGain.gain.setValueAtTime(level * 0.42, when);
    clickGain.gain.exponentialRampToValueAtTime(0.001, when + 0.03);
    clickOsc.connect(clickGain);
    clickGain.connect(this.musicBus);
    clickOsc.start(when);
    clickOsc.stop(when + 0.035);
  }

  private playModernClap(when: number, level: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    // Crisp Snare Body
    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, when);
    body.frequency.exponentialRampToValueAtTime(118, when + 0.065);
    bGain.gain.setValueAtTime(level * 0.72, when);
    bGain.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
    body.connect(bGain);
    bGain.connect(this.musicBus);
    body.start(when);
    body.stop(when + 0.1);

    // Layered Wide Clap Snap
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1750;
    bp.Q.value = 0.85;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(level * 0.9, when);
    nGain.gain.exponentialRampToValueAtTime(0.001, when + 0.125);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.musicBus);
    src.start(when, Math.random() * 0.4, 0.14);
  }

  private playHiHat(when: number, level: number, open: boolean): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 6400 : 8200;
    const gain = this.ctx.createGain();
    const dur = open ? 0.11 : 0.032;
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicBus);
    src.start(when, Math.random() * 0.7, dur + 0.01);
  }

  private playModernBass(freq: number, when: number, dur: number, level: number): void {
    if (!this.ctx || !this.bassBus) return;

    // 1. Pure Sub-Bass Sine Layer (deep weight)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, when);
    subGain.gain.setValueAtTime(0.001, when);
    subGain.gain.linearRampToValueAtTime(level, when + 0.01);
    subGain.gain.setValueAtTime(level * 0.85, when + dur * 0.55);
    subGain.gain.exponentialRampToValueAtTime(0.001, when + dur);
    sub.connect(subGain);
    subGain.connect(this.bassBus);
    sub.start(when);
    sub.stop(when + dur + 0.02);

    // 2. Detuned Saw Pluck Layer 1 octave above (modern EDM bass texture)
    const sawA = this.ctx.createOscillator();
    const sawB = this.ctx.createOscillator();
    sawA.type = 'sawtooth';
    sawB.type = 'sawtooth';
    sawA.frequency.setValueAtTime(freq * 2 * 0.994, when);
    sawB.frequency.setValueAtTime(freq * 2 * 1.006, when);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2.8;
    lp.frequency.setValueAtTime(1150, when);
    lp.frequency.exponentialRampToValueAtTime(190, when + Math.min(dur, 0.16));

    const sawGain = this.ctx.createGain();
    sawGain.gain.setValueAtTime(0.001, when);
    sawGain.gain.linearRampToValueAtTime(level * 0.42, when + 0.008);
    sawGain.gain.exponentialRampToValueAtTime(0.001, when + dur);

    sawA.connect(lp);
    sawB.connect(lp);
    lp.connect(sawGain);
    sawGain.connect(this.bassBus);
    sawA.start(when);
    sawB.start(when);
    sawA.stop(when + dur + 0.02);
    sawB.stop(when + dur + 0.02);
  }

  private playModernChord(freqs: number[], when: number, dur: number, level: number): void {
    if (!this.ctx || !this.musicDuckBus) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(2200, when);
    lp.frequency.exponentialRampToValueAtTime(720, when + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(level, when + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, when + dur);

    lp.connect(env);
    env.connect(this.musicDuckBus);
    if (this.echoSend) env.connect(this.echoSend);

    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], when);
      osc.detune.value = (i - 1.5) * 7;
      osc.connect(lp);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    }
  }

  private playModernLead(freq: number, when: number, dur: number, level: number): void {
    if (!this.ctx || !this.musicBus) return;
    const main = this.ctx.createOscillator();
    const subOct = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    main.type = 'sawtooth';
    main.frequency.setValueAtTime(freq, when);
    subOct.type = 'triangle';
    subOct.frequency.setValueAtTime(freq * 0.5, when);

    lp.type = 'lowpass';
    lp.Q.value = 1.6;
    lp.frequency.setValueAtTime(3600, when);
    lp.frequency.exponentialRampToValueAtTime(1100, when + dur);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.01);
    gain.gain.setValueAtTime(level * 0.65, when + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);

    main.connect(lp);
    subOct.connect(lp);
    lp.connect(gain);
    gain.connect(this.musicBus);
    if (this.echoSend) gain.connect(this.echoSend);

    main.start(when);
    subOct.start(when);
    main.stop(when + dur + 0.02);
    subOct.stop(when + dur + 0.02);
  }

  private get sfxTarget(): AudioNode | null {
    return this.sfxBus ?? this.masterGain ?? this.ctx?.destination ?? null;
  }

  private connectWithPan(node: AudioNode, pan: number, dest: AudioNode): void {
    if (!this.ctx || Math.abs(pan) < 0.02 || typeof this.ctx.createStereoPanner !== 'function') {
      node.connect(dest);
      return;
    }
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.92, Math.min(0.92, pan));
    node.connect(panner);
    panner.connect(dest);
  }

  private duckMusicBriefly(level: number, durationSec: number): void {
    if (!this.ctx || !this.musicDuckBus) return;
    const now = this.ctx.currentTime;
    const safeLevel = Math.max(0.12, Math.min(0.95, level));
    this.musicDuckBus.gain.cancelScheduledValues(now);
    this.musicDuckBus.gain.setTargetAtTime(safeLevel, now, 0.014);
    this.musicDuckBus.gain.setTargetAtTime(1.0, now + Math.max(0.05, durationSec * 0.45), durationSec * 0.42);
  }

  public previewSfx(): void {
    this.unlock();
    this.playCoin(3, { isBonus: true });
  }

  public updateSlideLoop(
    active: boolean,
    speed: number,
    surface: SurfaceType,
    isGrounded: boolean,
    isBoosting = false
  ): void {
    this.speedNorm = Math.min(1, Math.max(0, (speed - 16) / 30));
    if (!this.ctx || !this.slideGain || !this.slideFilter || !this.windGain || !this.windFilter) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || this.ctx.state !== 'running') {
      this.slideGain.gain.setTargetAtTime(0, now, 0.05);
      this.slideSubGain?.gain.setTargetAtTime(0, now, 0.05);
      this.windGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    // Realistic slipstream air rush grows dynamically with velocity & altitude
    const windLevel = (isGrounded ? 0.018 : 0.058) + this.speedNorm * 0.048 + (isBoosting ? 0.055 : 0);
    const windFreq = 640 + this.speedNorm * 820 + (isBoosting ? 540 : 0);
    this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.06);
    this.windGain.gain.setTargetAtTime(windLevel, now, 0.06);

    if (!isGrounded) {
      this.slideGain.gain.setTargetAtTime(0.003, now, 0.05);
      this.slideSubGain?.gain.setTargetAtTime(0.002, now, 0.05);
      return;
    }

    if (surface === 'water') {
      this.slideFilter.frequency.setTargetAtTime(840 + this.speedNorm * 680, now, 0.05);
      this.slideGain.gain.setTargetAtTime(0.068 + this.speedNorm * 0.052, now, 0.05);
      this.slideSubFilter?.frequency.setTargetAtTime(240 + this.speedNorm * 120, now, 0.06);
      this.slideSubGain?.gain.setTargetAtTime(0.052 + this.speedNorm * 0.036, now, 0.06);

      // Subtle hydroplane water spray burble while skimming Phewa Lake
      const nowMs = performance.now();
      if (nowMs >= this.nextWaterLapMs && this.noiseBuffer && this.sfxTarget) {
        this.nextWaterLapMs = nowMs + 140 + Math.random() * 210;
        const drop = this.ctx.createOscillator();
        const dGain = this.ctx.createGain();
        drop.type = 'sine';
        const f = 520 + Math.random() * 440;
        drop.frequency.setValueAtTime(f, now);
        drop.frequency.exponentialRampToValueAtTime(f * 1.48, now + 0.04);
        dGain.gain.setValueAtTime(0.018 + this.speedNorm * 0.014, now);
        dGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
        drop.connect(dGain);
        dGain.connect(this.sfxTarget);
        drop.start(now);
        drop.stop(now + 0.06);
      }
    } else if (surface === 'wood' || surface === 'roof') {
      this.slideFilter.frequency.setTargetAtTime(520 + this.speedNorm * 320, now, 0.04);
      this.slideGain.gain.setTargetAtTime(0.055 + this.speedNorm * 0.04, now, 0.04);
      this.slideSubFilter?.frequency.setTargetAtTime(340 + this.speedNorm * 110, now, 0.04);
      this.slideSubGain?.gain.setTargetAtTime(0.075 + this.speedNorm * 0.045, now, 0.04);
    } else if (surface === 'grass') {
      this.slideFilter.frequency.setTargetAtTime(640 + this.speedNorm * 460, now, 0.05);
      this.slideGain.gain.setTargetAtTime(0.054 + this.speedNorm * 0.038, now, 0.05);
      this.slideSubFilter?.frequency.setTargetAtTime(190, now, 0.06);
      this.slideSubGain?.gain.setTargetAtTime(0.025 + this.speedNorm * 0.018, now, 0.06);
    } else {
      this.slideFilter.frequency.setTargetAtTime(1180 + this.speedNorm * 580, now, 0.05);
      this.slideGain.gain.setTargetAtTime(0.046 + this.speedNorm * 0.034, now, 0.05);
      this.slideSubFilter?.frequency.setTargetAtTime(280 + this.speedNorm * 100, now, 0.05);
      this.slideSubGain?.gain.setTargetAtTime(0.04 + this.speedNorm * 0.025, now, 0.05);
    }
  }

  public updateRocketLoop(activeRocket: boolean, activeBoost: boolean): void {
    if (!this.ctx || !this.rocketSubGain || !this.rocketJetGain || !this.rocketJetFilter) return;
    const now = this.ctx.currentTime;
    if (this.muted || this.ctx.state !== 'running' || (!activeRocket && !activeBoost)) {
      this.rocketSubGain.gain.setTargetAtTime(0, now, 0.08);
      this.rocketJetGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    if (activeRocket) {
      // Heavy realistic continuous rocket combustion rumble + supersonic afterburner roar
      this.rocketSubGain.gain.setTargetAtTime(0.24, now, 0.08);
      this.rocketJetFilter.frequency.setTargetAtTime(1180 + Math.sin(now * 13) * 190, now, 0.05);
      this.rocketJetGain.gain.setTargetAtTime(0.16, now, 0.08);

      // Stochastic exhaust flame crackle snaps
      const nowMs = performance.now();
      if (nowMs >= this.nextRocketCrackleMs && this.noiseBuffer && this.sfxTarget) {
        this.nextRocketCrackleMs = nowMs + 75 + Math.random() * 125;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1750 + Math.random() * 1900;
        bp.Q.value = 2.6;
        const cGain = this.ctx.createGain();
        cGain.gain.setValueAtTime(0.055 + Math.random() * 0.04, now);
        cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        src.connect(bp);
        bp.connect(cGain);
        cGain.connect(this.sfxTarget);
        src.start(now, Math.random() * 1.4, 0.05);
      }
    } else {
      // Lighter turbo boost jet stream
      this.rocketSubGain.gain.setTargetAtTime(0.09, now, 0.06);
      this.rocketJetFilter.frequency.setTargetAtTime(1450, now, 0.06);
      this.rocketJetGain.gain.setTargetAtTime(0.075, now, 0.06);
    }
  }

  public playUiClick(): void {
    this.unlock();
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.05);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.sfxTarget);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playShopAction(kind: 'unlock' | 'equip'): void {
    this.unlock();
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = kind === 'unlock' ? [587.33, 739.99, 880.0, 1174.66] : [659.25, 880.0];
    notes.forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playSteerWhoosh(strength: number): void {
    if (this.muted || !this.ctx || !this.sfxTarget || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastWhooshMs < 240) return;
    this.lastWhooshMs = nowMs;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(500, now);
    bp.frequency.exponentialRampToValueAtTime(1100, now + 0.09);

    const gain = this.ctx.createGain();
    const vol = Math.min(0.065, 0.025 + Math.abs(strength) * 0.003);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxTarget);
    src.start(now, Math.random() * 0.8, 0.12);
  }

  public playJump(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const pitchVar = 0.95 + Math.random() * 0.1;

    // 1. Elastic spring-lift tone
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215 * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(640 * pitchVar, now + 0.15);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxTarget);
    osc.start(now);
    osc.stop(now + 0.19);

    // 2. Crisp air-pop layer
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750, now);
      bp.frequency.exponentialRampToValueAtTime(1800, now + 0.11);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.08, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxTarget);
      src.start(now, Math.random() * 0.6, 0.13);
    }
  }

  public playLand(surface: SurfaceType): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Sub thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = surface === 'water' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(surface === 'water' ? 165 : 130, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.13);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(this.sfxTarget);
    osc.start(now);
    osc.stop(now + 0.16);

    // 2. Matching Surface Splash / Crunch
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(surface === 'water' ? 1250 : surface === 'grass' ? 880 : 620, now);
      filter.Q.value = surface === 'water' ? 1.2 : 0.8;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(surface === 'water' ? 0.14 : 0.1, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'water' ? 0.22 : 0.12));
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxTarget);
      src.start(now, Math.random() * 0.6, 0.24);
    }

    // 3. Extra water droplet pops when splashing into Phewa/Chitwan water
    if (surface === 'water') {
      [0.03, 0.075].forEach((delay, idx) => {
        if (!this.ctx || !this.sfxTarget) return;
        const drop = this.ctx.createOscillator();
        const dGain = this.ctx.createGain();
        drop.type = 'sine';
        const f = 460 + idx * 190 + Math.random() * 90;
        drop.frequency.setValueAtTime(f, now + delay);
        drop.frequency.exponentialRampToValueAtTime(f * 1.45, now + delay + 0.05);
        dGain.gain.setValueAtTime(0.06, now + delay);
        dGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.07);
        drop.connect(dGain);
        dGain.connect(this.sfxTarget);
        drop.start(now + delay);
        drop.stop(now + delay + 0.08);
      });
    }
  }

  public playCoin(combo: number, opts?: { pan?: number; isBonus?: boolean }): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    // Prevent harsh clipping when Magnet vacuums stacked coins on the same frame
    if (!opts?.isBonus && nowMs - this.lastCoinPlayMs < 28) return;
    const msSinceLast = this.lastCoinPickupMs > 0 ? nowMs - this.lastCoinPickupMs : 9999;
    this.coinStreakCount = msSinceLast <= COIN_STREAK_RESET_MS ? Math.min(16, this.coinStreakCount + 1) : 1;
    this.lastCoinPickupMs = nowMs;
    this.lastCoinPlayMs = nowMs;

    const plan = getCoinPitchPlan(combo, this.coinStreakCount, msSinceLast, Boolean(opts?.isBonus));
    const pan = opts?.pan ?? 0;
    const now = this.ctx.currentTime;
    const gScale = plan.gainScale;

    // 1. Crisp physical gold-disc strike transient click
    if (this.noiseBuffer) {
      const clickSrc = this.ctx.createBufferSource();
      clickSrc.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3400 + plan.streakStep * 180;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.068 * gScale, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
      clickSrc.connect(hp);
      hp.connect(cGain);
      this.connectWithPan(cGain, pan, this.sfxTarget);
      clickSrc.start(now, Math.random() * 0.8, 0.022);
    }

    // 2. Realistic inharmonic gold coin metallic ring (1 : 2.756 : 5.40 disc modes)
    [2.756, 5.4].forEach((ratio, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.min(7600, plan.baseHz * ratio), now);
      const peak = (idx === 0 ? plan.metallicGain : plan.metallicGain * 0.56) * gScale;
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (idx === 0 ? 0.14 : 0.085));
      osc.connect(gain);
      this.connectWithPan(gain, pan, this.sfxTarget);
      osc.start(now);
      osc.stop(now + 0.15);
    });

    // 3. Cheerful ascending harmonic combo chime (panned slightly toward pickup lane)
    [plan.baseHz, plan.harmonicHz].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.04;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime((idx === 0 ? 0.098 : 0.074) * gScale, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      this.connectWithPan(gain, pan, this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.24);
    });

    // 4. Glassy octave sparkle shimmer on sustained streaks (3+)
    if (plan.sparkleHz) {
      const sOsc = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      sOsc.type = 'sine';
      sOsc.frequency.setValueAtTime(plan.sparkleHz, now + 0.052);
      sOsc.frequency.exponentialRampToValueAtTime(Math.min(6200, plan.sparkleHz * 1.12), now + 0.16);
      sGain.gain.setValueAtTime(plan.sparkleGain * gScale, now + 0.052);
      sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
      sOsc.connect(sGain);
      this.connectWithPan(sGain, pan * 0.7, this.sfxTarget);
      if (this.echoSend) sGain.connect(this.echoSend);
      sOsc.start(now + 0.052);
      sOsc.stop(now + 0.24);
    }

    // 5. Extra celebratory coin rattle + harmonic triad on 5x/10x streaks & bonus coins
    if (plan.isJackpotBurst || plan.isStreakMilestone) {
      const chord = plan.isJackpotBurst ? [1.0, 1.25, 1.5, 2.0] : [1.25, 1.5];
      chord.forEach((mult, idx) => {
        if (!this.ctx || !this.sfxTarget) return;
        const t = now + 0.065 + idx * 0.032;
        const jOsc = this.ctx.createOscillator();
        const jGain = this.ctx.createGain();
        jOsc.type = 'triangle';
        jOsc.frequency.setValueAtTime(Math.min(5800, plan.baseHz * mult), t);
        jGain.gain.setValueAtTime((plan.isJackpotBurst ? 0.068 : 0.048) * gScale, t);
        jGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
        jOsc.connect(jGain);
        this.connectWithPan(jGain, (idx - (chord.length - 1) * 0.5) * 0.28, this.sfxTarget);
        if (this.echoSend) jGain.connect(this.echoSend);
        jOsc.start(t);
        jOsc.stop(t + 0.3);
      });
    }
  }

  public playCrystal(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [880, 1174.66, 1479.98, 1760].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.038;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playHeart(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.048;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playBoost(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Rising power chord sweep
    [220, 329.63].forEach((startHz) => {
      if (!this.ctx || !this.sfxTarget) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1900, now);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(startHz * 4, now + 0.28);

      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxTarget);
      osc.start(now);
      osc.stop(now + 0.36);
    });

    // 2. Jet rush burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(2200, now + 0.28);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.14, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxTarget);
      src.start(now, 0.1, 0.36);
    }
  }

  public playRocketLaunch(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Thruster ignition chord + soaring octave jet pitch
    [146.83, 293.66, 440.0].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, now);
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.exponentialRampToValueAtTime(hz * 2.5, now + 0.48);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(now);
      osc.stop(now + 0.58);
    });

    // Heavy rocket whoosh roar
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.exponentialRampToValueAtTime(1950, now + 0.45);
      bp.Q.value = 0.85;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.22, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxTarget);
      src.start(now, 0.05, 0.65);
    }
  }

  public playNitroPickup(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playMagnetPickup(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [440, 659.25, 880, 1318.5].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.042;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2600, t);
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.12, t + 0.16);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playShieldPickup(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(hz * 0.9, now);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.05, now + 0.34);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  public playWingsPickup(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.15, t + 0.24);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playOverdrivePickup(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [220, 440, 880, 1320].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.032;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, t);
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.5, t + 0.22);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playObstacleSmash(opts?: { kind?: SoundImpactKind; pan?: number; speedNorm?: number }): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const profile = getCollisionSoundProfile(opts?.kind, opts?.speedNorm ?? 0.75);
    const pan = opts?.pan ?? 0;

    // 1. Heavy overdrive punch sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(295, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.2);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(gain);
    this.connectWithPan(gain, pan, this.sfxTarget);
    if (this.echoSend) gain.connect(this.echoSend);
    osc.start(now);
    osc.stop(now + 0.25);

    // 2. Crisp shattering material debris crack
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(profile.crunchCutoffHz, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.2);
      bp.Q.value = profile.material === 'metal' ? 1.8 : 1.0;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.16, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(bp);
      bp.connect(nGain);
      this.connectWithPan(nGain, pan, this.sfxTarget);
      src.start(now, Math.random() * 0.4, 0.24);
    }

    // 3. Triumphant power-smash sparkle chord
    [587.33, 880.0, 1174.66].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.025;
      const spark = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      spark.type = 'triangle';
      spark.frequency.setValueAtTime(hz, t);
      sGain.gain.setValueAtTime(0.055, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      spark.connect(sGain);
      this.connectWithPan(sGain, (idx - 1) * 0.35, this.sfxTarget);
      if (this.echoSend) sGain.connect(this.echoSend);
      spark.start(t);
      spark.stop(t + 0.21);
    });
  }

  public playShieldBreak(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    [1174.66, 783.99, 523.25].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.035;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.65, t + 0.18);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.24);
    });

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1600, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.16, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(hp);
      hp.connect(nGain);
      nGain.connect(this.sfxTarget);
      src.start(now, 0.05, 0.25);
    }
  }

  public playBusHorn(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Playful twin-tone Nepali highway bus horn
    [0, 0.14].forEach((offset) => {
      [311.13, 392.0].forEach((hz) => {
        if (!this.ctx || !this.sfxTarget) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1150;

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(hz, now + offset);
        gain.gain.setValueAtTime(0.045, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxTarget);
        if (this.echoSend) gain.connect(this.echoSend);
        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
    });
  }

  public playCarHorn(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Crisp urban Kathmandu taxi twin-chirp (beep-beep!)
    [0, 0.12].forEach((offset, idx) => {
      [440.0, 554.37].forEach((hz) => {
        if (!this.ctx || !this.sfxTarget) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1050;
        filter.Q.value = 0.85;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, now + offset);
        const dur = idx === 0 ? 0.075 : 0.11;
        gain.gain.setValueAtTime(0.055, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxTarget);
        if (this.echoSend) gain.connect(this.echoSend);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.015);
      });
    });
  }

  public playBikeHorn(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // High crisp motorbike pip-pip horn + soft engine rev blip
    [0, 0.095].forEach((offset) => {
      if (!this.ctx || !this.sfxTarget) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1650;

      osc.frequency.setValueAtTime(622.25, now + offset);
      gain.gain.setValueAtTime(0.032, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(now + offset);
      osc.stop(now + offset + 0.075);
    });

    const rev = this.ctx.createOscillator();
    const revGain = this.ctx.createGain();
    rev.type = 'sawtooth';
    const revLp = this.ctx.createBiquadFilter();
    revLp.type = 'lowpass';
    revLp.frequency.value = 420;
    rev.frequency.setValueAtTime(92, now);
    rev.frequency.exponentialRampToValueAtTime(165, now + 0.16);
    revGain.gain.setValueAtTime(0.035, now);
    revGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    rev.connect(revLp);
    revLp.connect(revGain);
    revGain.connect(this.sfxTarget);
    rev.start(now);
    rev.stop(now + 0.19);
  }

  public playTrainHorn(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Resonant twin-chime express train horn chord (D4 + F#4 + A4)
    [0, 0.24].forEach((offset, idx) => {
      const dur = idx === 0 ? 0.18 : 0.34;
      [293.66, 369.99, 440.0].forEach((hz) => {
        if (!this.ctx || !this.sfxTarget) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(hz, now + offset);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1150, now + offset);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.036, now + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(this.sfxTarget);
        if (this.echoSend) gain.connect(this.echoSend);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
    });

    // Metallic rail-joint clack-clack rhythm
    if (this.noiseBuffer) {
      [0.02, 0.12, 0.28, 0.38].forEach((delay) => {
        if (!this.ctx || !this.sfxTarget || !this.noiseBuffer) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 2.4;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.07, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.045);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(this.sfxTarget);
        src.start(now + delay, Math.random() * 0.6, 0.05);
      });
    }
  }

  public playAnimalCue(kind: 'chicken' | 'goat' | 'yak'): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (kind === 'chicken') {
      // Playful quick double-cluck
      [0, 0.09].forEach((offset, i) => {
        if (!this.ctx || !this.sfxTarget) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const f = i === 0 ? 520 : 610;
        osc.frequency.setValueAtTime(f, now + offset);
        osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + offset + 0.055);
        gain.gain.setValueAtTime(0.055, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
        osc.connect(gain);
        gain.connect(this.sfxTarget);
        osc.start(now + offset);
        osc.stop(now + offset + 0.08);
      });
    } else if (kind === 'goat') {
      // Bright alpine goat bleat with fast vibrato + neck bell ding
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 920;
      bp.Q.value = 1.4;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.linearRampToValueAtTime(300, now + 0.22);
      lfo.frequency.value = 26;
      lfoGain.gain.value = 24;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.048, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(bp);
      bp.connect(gain);
      gain.connect(this.sfxTarget);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.25);
      lfo.stop(now + 0.25);

      const bell = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(1320, now + 0.04);
      bGain.gain.setValueAtTime(0.032, now + 0.04);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      bell.connect(bGain);
      bGain.connect(this.sfxTarget);
      if (this.echoSend) bGain.connect(this.echoSend);
      bell.start(now + 0.04);
      bell.stop(now + 0.25);
    } else {
      // Deep Himalayan yak low + brass temple collar bell
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 460;
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.28);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxTarget);
      osc.start(now);
      osc.stop(now + 0.31);

      const bell = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(880, now + 0.03);
      bGain.gain.setValueAtTime(0.045, now + 0.03);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      bell.connect(bGain);
      bGain.connect(this.sfxTarget);
      if (this.echoSend) bGain.connect(this.echoSend);
      bell.start(now + 0.03);
      bell.stop(now + 0.35);
    }
  }

  public playBiomeChange(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Warm Himalayan bronze temple bell chime
    [587.33, 880.0, 1174.66].forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.065, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playNearMiss(opts?: {
    playerX?: number;
    obstacleX?: number;
    speedNorm?: number;
    combo?: number;
    obstacleKind?: ObstacleKind;
  }): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const plan = getNearMissAudioPlan(
      opts?.playerX ?? 0,
      opts?.obstacleX ?? 0,
      opts?.speedNorm ?? this.speedNorm,
      opts?.combo ?? 1,
      opts?.obstacleKind
    );

    // Subtle music dip so close shaves punch cleanly through the mix
    this.duckMusicBriefly(plan.duckLevel, plan.whooshDurationSec);

    // 1. Rising combo-scaled harmonic thrill chime
    [1, 1.498].forEach((mult, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.028;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(plan.thrillStartHz * mult, t);
      osc.frequency.exponentialRampToValueAtTime(plan.thrillEndHz * mult, t + 0.11);
      gain.gain.setValueAtTime((idx === 0 ? plan.thrillGain : plan.thrillGain * 0.52), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      this.connectWithPan(gain, plan.pan * 0.6, this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.18);
    });

    // 2. Stereo Doppler air-displacement rush panned directly to obstacle side
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = plan.isHeavyVehicle ? 1.15 : 1.5;
      bp.frequency.setValueAtTime(plan.whooshStartHz, now);
      bp.frequency.exponentialRampToValueAtTime(plan.whooshEndHz, now + plan.whooshDurationSec);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(plan.whooshGain, now + 0.032);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + plan.whooshDurationSec + 0.03);
      src.connect(bp);
      bp.connect(nGain);
      this.connectWithPan(nGain, plan.pan, this.sfxTarget);
      src.start(now, Math.random() * 0.5, plan.whooshDurationSec + 0.05);
    }

    // 3. Chest-feel air-pressure thump when whipping past large vehicles
    if (plan.isHeavyVehicle) {
      const puff = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      puff.type = 'sine';
      puff.frequency.setValueAtTime(145, now);
      puff.frequency.exponentialRampToValueAtTime(48, now + 0.14);
      pGain.gain.setValueAtTime(0.11, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      puff.connect(pGain);
      this.connectWithPan(pGain, plan.pan, this.sfxTarget);
      puff.start(now);
      puff.stop(now + 0.17);
    }

    // 4. High-speed slipstream glint whistle
    if (plan.whistleHz) {
      const wOsc = this.ctx.createOscillator();
      const wGain = this.ctx.createGain();
      wOsc.type = 'sine';
      wOsc.frequency.setValueAtTime(plan.whistleHz * 1.18, now);
      wOsc.frequency.exponentialRampToValueAtTime(plan.whistleHz * 0.58, now + 0.13);
      wGain.gain.setValueAtTime(0.028, now);
      wGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
      wOsc.connect(wGain);
      this.connectWithPan(wGain, plan.pan, this.sfxTarget);
      wOsc.start(now);
      wOsc.stop(now + 0.16);
    }
  }

  public playHit(opts?: { kind?: SoundImpactKind; pan?: number; speedNorm?: number }): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const profile = getCollisionSoundProfile(opts?.kind, opts?.speedNorm ?? this.speedNorm);
    const pan = opts?.pan ?? 0;

    // Dramatic brief music dip so real collisions land with weight
    this.duckMusicBriefly(profile.duckLevel, profile.duckDurationSec);

    // 1. Speed- and material-tuned sub-bass impact body
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = profile.material === 'metal' || profile.material === 'stone' ? 'sawtooth' : 'triangle';
    const subLp = this.ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.setValueAtTime(profile.material === 'wood' ? 520 : 340, now);
    osc.frequency.setValueAtTime(profile.subStartHz, now);
    osc.frequency.exponentialRampToValueAtTime(profile.subEndHz, now + profile.subDurationSec);
    gain.gain.setValueAtTime(profile.subGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + profile.subDurationSec + 0.03);
    osc.connect(subLp);
    subLp.connect(gain);
    this.connectWithPan(gain, pan * 0.65, this.sfxTarget);
    osc.start(now);
    osc.stop(now + profile.subDurationSec + 0.05);

    // 2. Material-specific impact crunch / splash burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = profile.material === 'splash' || profile.material === 'wood' ? 'bandpass' : 'lowpass';
      filter.frequency.setValueAtTime(profile.crunchCutoffHz, now);
      if (profile.material === 'splash') {
        filter.frequency.exponentialRampToValueAtTime(420, now + profile.crunchDurationSec);
        filter.Q.value = 1.05;
      } else if (profile.material === 'wood') {
        filter.Q.value = 1.6;
      }
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(profile.crunchGain, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + profile.crunchDurationSec);
      src.connect(filter);
      filter.connect(nGain);
      this.connectWithPan(nGain, pan, this.sfxTarget);
      src.start(now, Math.random() * 0.45, profile.crunchDurationSec + 0.03);
    }

    // 3. Inharmonic material ring / hollow knock / metallic clang
    profile.ringHz.forEach((hz, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const rOsc = this.ctx.createOscillator();
      const rGain = this.ctx.createGain();
      rOsc.type = profile.material === 'metal' ? 'triangle' : 'sine';
      rOsc.frequency.setValueAtTime(hz, now);
      rOsc.frequency.exponentialRampToValueAtTime(
        hz * (profile.material === 'metal' ? 0.91 : 0.72),
        now + 0.16 + idx * 0.04
      );
      const decay = profile.material === 'metal' ? 0.24 : 0.13;
      rGain.gain.setValueAtTime(profile.ringGain / (idx * 0.35 + 1), now);
      rGain.gain.exponentialRampToValueAtTime(0.0008, now + decay);
      rOsc.connect(rGain);
      this.connectWithPan(rGain, pan, this.sfxTarget);
      if (profile.material === 'metal' && this.echoSend) rGain.connect(this.echoSend);
      rOsc.start(now);
      rOsc.stop(now + decay + 0.02);
    });

    // 4. Water droplet splash pops for river fish / animal crashes
    for (let i = 0; i < profile.splashDroplets; i++) {
      const delay = 0.035 + i * 0.048 + Math.random() * 0.018;
      const drop = this.ctx.createOscillator();
      const dGain = this.ctx.createGain();
      const f = 430 + i * 160 + Math.random() * 140;
      drop.type = 'sine';
      drop.frequency.setValueAtTime(f, now + delay);
      drop.frequency.exponentialRampToValueAtTime(f * 1.52, now + delay + 0.055);
      dGain.gain.setValueAtTime(0.058, now + delay);
      dGain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.075);
      drop.connect(dGain);
      this.connectWithPan(dGain, (i % 2 === 0 ? -1 : 1) * 0.35 + pan * 0.4, this.sfxTarget);
      drop.start(now + delay);
      drop.stop(now + delay + 0.085);
    }

    // 5. Scattering debris snaps (wood splinters, pebbles, glass/chassis clicks, straw rustle)
    if (this.noiseBuffer && profile.debrisClicks > 0) {
      for (let i = 0; i < profile.debrisClicks; i++) {
        const delay = 0.045 + i * 0.04 + Math.random() * 0.025;
        const cSrc = this.ctx.createBufferSource();
        cSrc.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value =
          profile.material === 'metal'
            ? 2400 + Math.random() * 1800
            : profile.material === 'stone'
            ? 1400 + Math.random() * 900
            : 1100 + Math.random() * 700;
        bp.Q.value = 2.4;
        const cGain = this.ctx.createGain();
        cGain.gain.setValueAtTime(0.045 * (1 - i * 0.11), now + delay);
        cGain.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.04);
        cSrc.connect(bp);
        bp.connect(cGain);
        this.connectWithPan(cGain, (Math.random() - 0.5) * 0.8 + pan * 0.4, this.sfxTarget);
        cSrc.start(now + delay, Math.random() * 1.1, 0.05);
      }
    }
  }

  public playDemonRoar(mode: 'intro' | 'chase' | 'retreat' = 'chase'): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const isChase = mode === 'chase';
    const dur = mode === 'intro' ? 0.58 : isChase ? 0.72 : 0.42;

    if (isChase) {
      this.duckMusicBriefly(0.28, dur);
    }

    // Guttural detuned sub growl pair
    [0.97, 1.03].forEach((det) => {
      if (!this.ctx || !this.sfxTarget) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const startHz = mode === 'retreat' ? 92 : isChase ? 116 : 102;
      const endHz = mode === 'retreat' ? 54 : 62;
      osc.frequency.setValueAtTime(startHz * det, now);
      osc.frequency.exponentialRampToValueAtTime(endHz * det, now + dur);

      lp.type = 'lowpass';
      lp.Q.value = 3.2;
      lp.frequency.setValueAtTime(isChase ? 680 : 480, now);
      lp.frequency.exponentialRampToValueAtTime(190, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isChase ? 0.14 : 0.085, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    });

    // Breathy monster roar noise rush
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(isChase ? 420 : 320, now);
      bp.frequency.exponentialRampToValueAtTime(isChase ? 860 : 210, now + dur * 0.4);
      bp.frequency.exponentialRampToValueAtTime(180, now + dur);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(isChase ? 0.18 : 0.095, now + 0.07);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxTarget);
      src.start(now, Math.random() * 0.3, dur + 0.05);
    }
  }

  public playDemonLaugh(mode: 'intro' | 'chase' | 'caught' = 'chase'): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const pitch = mode === 'caught' ? 0.86 : mode === 'intro' ? 0.96 : 1.02;
    const vol = mode === 'caught' ? 0.20 : mode === 'chase' ? 0.16 : 0.11;
    const bursts = mode === 'caught' ? [0.0, 0.28, 0.56, 0.86, 1.18] : [0.0, 0.25, 0.52, 0.80];

    this.duckMusicBriefly(mode === 'caught' ? 0.18 : 0.34, mode === 'caught' ? 1.55 : 1.15);

    bursts.forEach((offset, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + offset;
      const dur = idx === bursts.length - 1 ? 0.36 : 0.22;
      const baseHz = (138 - idx * 14) * pitch;

      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseHz, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(48, baseHz * 0.62), t + dur);

      sub.type = 'triangle';
      sub.frequency.setValueAtTime(baseHz * 0.5, t);
      sub.frequency.exponentialRampToValueAtTime(Math.max(28, baseHz * 0.32), t + dur);

      formant.type = 'bandpass';
      formant.Q.value = 2.6;
      formant.frequency.setValueAtTime(idx % 2 === 0 ? 520 * pitch : 680 * pitch, t);
      formant.frequency.exponentialRampToValueAtTime(240 * pitch, t + dur);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(formant);
      sub.connect(formant);
      formant.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);

      osc.start(t);
      sub.start(t);
      osc.stop(t + dur + 0.03);
      sub.stop(t + dur + 0.03);
    });
  }

  public playDragonFireBreath(durationSec = 1.25, intensity = 1.0): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    if (!this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = Math.max(0.28, durationSec);
    const vol = Math.min(1, Math.max(0.2, intensity));

    // 1. Primary roaring flame jet (filtered broadband noise sweep)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.exponentialRampToValueAtTime(1650 * vol + 420, now + Math.min(0.18, dur * 0.25));
    lp.frequency.exponentialRampToValueAtTime(280, now + dur);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + dur * 0.35);
    bp.frequency.exponentialRampToValueAtTime(320, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26 * vol, now + Math.min(0.12, dur * 0.16));
    gain.gain.setValueAtTime(0.24 * vol, now + dur * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp);
    lp.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxTarget);
    if (this.echoSend) gain.connect(this.echoSend);
    src.start(now, Math.random() * 0.25, dur + 0.05);
    src.stop(now + dur + 0.06);

    // 2. Deep chest inferno sub rumble
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(74, now);
    sub.frequency.exponentialRampToValueAtTime(46, now + dur);
    const subLp = this.ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.value = 180;
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.12 * vol, now + 0.08);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(subLp);
    subLp.connect(sGain);
    sGain.connect(this.sfxTarget);
    sub.start(now);
    sub.stop(now + dur + 0.04);

    // 3. Fiery ember crackle pops along the stream
    const crackles = Math.min(7, Math.max(2, Math.round(dur * 4.5)));
    for (let i = 0; i < crackles; i++) {
      const ct = now + 0.08 + (i / crackles) * (dur * 0.8) + Math.random() * 0.06;
      const cSrc = this.ctx.createBufferSource();
      cSrc.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800 + Math.random() * 1400;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.09 * vol, ct);
      cGain.gain.exponentialRampToValueAtTime(0.001, ct + 0.055);
      cSrc.connect(hp);
      hp.connect(cGain);
      cGain.connect(this.sfxTarget);
      cSrc.start(ct, Math.random() * 0.4, 0.06);
    }
  }

  public playDragonWingFlap(intensity = 1.0, isSlowed = false): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    if (!this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(1.0, Math.max(0.18, intensity));
    const dur = isSlowed ? 0.56 : 0.40;

    // 1. Heavy sweeping leathery air-displacement whoosh (main downstroke roar)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(160, now);
    lp.frequency.exponentialRampToValueAtTime(isSlowed ? 560 : 880, now + dur * 0.28);
    lp.frequency.exponentialRampToValueAtTime(125, now + dur);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.85;
    bp.frequency.setValueAtTime(120, now);
    bp.frequency.exponentialRampToValueAtTime(isSlowed ? 280 : 410, now + dur * 0.24);
    bp.frequency.exponentialRampToValueAtTime(95, now + dur);

    const wGain = this.ctx.createGain();
    wGain.gain.setValueAtTime(0.001, now);
    wGain.gain.linearRampToValueAtTime(0.24 * vol, now + dur * 0.18);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp);
    lp.connect(bp);
    bp.connect(wGain);
    wGain.connect(this.sfxTarget);
    if (this.echoSend) wGain.connect(this.echoSend);
    src.start(now, Math.random() * 0.35, dur + 0.05);
    src.stop(now + dur + 0.06);

    // 2. Deep low-end air-column pressure thump (physical weight of gigantic wings)
    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(isSlowed ? 58 : 74, now + 0.02);
    thump.frequency.exponentialRampToValueAtTime(28, now + dur * 0.65);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.14 * vol, now + 0.055);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.72);
    thump.connect(tGain);
    tGain.connect(this.sfxTarget);
    thump.start(now);
    thump.stop(now + dur * 0.78);

    // 3. Crisp leathery membrane snap & wind-slice flicker at peak stroke
    const snap = this.ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const sBp = this.ctx.createBiquadFilter();
    sBp.type = 'bandpass';
    sBp.Q.value = 1.6;
    sBp.frequency.setValueAtTime(isSlowed ? 620 : 960, now + dur * 0.16);
    sBp.frequency.exponentialRampToValueAtTime(340, now + dur * 0.56);
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now + dur * 0.14);
    sGain.gain.linearRampToValueAtTime(0.075 * vol, now + dur * 0.22);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.58);
    snap.connect(sBp);
    sBp.connect(sGain);
    sGain.connect(this.sfxTarget);
    snap.start(now + dur * 0.12, Math.random() * 0.4, dur * 0.52);
  }

  public playDemonCatchEat(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.duckMusicBriefly(0.12, 4.4);

    // 1. Lunge grab roar + echoing demon laugh
    this.playDemonRoar('chase');
    this.playDemonLaugh('caught');

    // 2. Massive prolonged slow-motion roaring dragon fire breath blast scorching the player!
    window.setTimeout(() => {
      if (!this.muted && this.ctx && this.ctx.state === 'running') {
        this.playDragonFireBreath(2.95, 1.0);
      }
    }, 580);

    // 3. Heavy slow-motion crackling scorch thuds echoing as the fire rolls over the hero
    [1.12, 2.04, 2.92].forEach((offset, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + offset;
      const sub = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(idx === 0 ? 195 : 168, t);
      sub.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      sGain.gain.setValueAtTime(0.26, t);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      sub.connect(sGain);
      sGain.connect(this.sfxTarget);
      sub.start(t);
      sub.stop(t + 0.18);

      if (this.noiseBuffer) {
        const snap = this.ctx.createBufferSource();
        snap.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(idx === 0 ? 1450 : 1220, t);
        bp.Q.value = 1.4;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.24, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        snap.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.sfxTarget);
        snap.start(t, Math.random() * 0.4, 0.13);
      }
    });

    // 3. Final comical-menacing gulp tone
    const gulp = this.ctx.createOscillator();
    const gGain = this.ctx.createGain();
    gulp.type = 'sine';
    gulp.frequency.setValueAtTime(220, now + 1.28);
    gulp.frequency.exponentialRampToValueAtTime(68, now + 1.48);
    gGain.gain.setValueAtTime(0.14, now + 1.28);
    gGain.gain.exponentialRampToValueAtTime(0.001, now + 1.52);
    gulp.connect(gGain);
    gGain.connect(this.sfxTarget);
    gulp.start(now + 1.28);
    gulp.stop(now + 1.54);
  }

  public playGameOver(): void {
    if (this.muted || !this.ctx || !this.sfxTarget || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [440, 392, 329.63, 293.66].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxTarget) return;
      const t = now + idx * 0.12;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(this.sfxTarget);
      if (this.echoSend) gain.connect(this.echoSend);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public dispose(): void {
    if (this.musicTimerId !== null) {
      clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.removeAttribute('src');
      this.bgmAudio.load();
      this.bgmAudio = null;
    }
    if (this.customBgmUrl) {
      URL.revokeObjectURL(this.customBgmUrl);
      this.customBgmUrl = null;
    }
    this.statusListeners.clear();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.sfxBus = null;
      this.echoSend = null;
      this.musicBus = null;
      this.slideGain = null;
      this.slideFilter = null;
      this.slideSubGain = null;
      this.slideSubFilter = null;
      this.windGain = null;
      this.windFilter = null;
      this.rocketSubGain = null;
      this.rocketJetGain = null;
      this.rocketJetFilter = null;
      this.weatherBus = null;
      this.weatherWindGain = null;
      this.weatherWhistleGain = null;
      this.weatherRainHissGain = null;
      this.weatherRainPatterGain = null;
      this.noiseBuffer = null;
      this.initialized = false;
    }
  }
}
