import React, { useEffect, useRef, useState } from 'react';
import {
  CloudRain,
  Eye,
  Gamepad2,
  Monitor,
  Music2,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Upload,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type { MusicPlaybackStatus } from '../game/audio';
import {
  DEFAULT_GAME_SETTINGS,
  GRAPHICS_QUALITY_OPTIONS,
  MUSIC_TRACK_OPTIONS,
  WEATHER_LABELS,
  WEATHER_ORDER,
} from '../game/rules';
import type { GameSettings, WeatherType } from '../game/types';

type SettingsTab = 'audio' | 'display' | 'controls';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  weather: WeatherType;
  musicStatus: MusicPlaybackStatus;
  onClose: () => void;
  onChange: (next: GameSettings) => void;
  onSelectWeather: (weather: WeatherType) => void;
  onPreviewSfx: () => void;
  onUploadMusic: (file: File) => void;
}

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  testId?: string;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  id,
  label,
  description,
  checked,
  onToggle,
  testId,
}) => (
  <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2.5">
    <div className="min-w-0">
      <label htmlFor={id} className="block text-sm font-bold text-white cursor-pointer">
        {label}
      </label>
      <p className="text-xs text-slate-400 mt-0.5 leading-snug">{description}</p>
    </div>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      onClick={onToggle}
      className={`touch-manipulation relative shrink-0 h-7 w-12 rounded-full border-2 border-slate-950 transition-colors cursor-pointer ${
        checked ? 'bg-amber-400' : 'bg-slate-700'
      }`}
    >
      <span
        aria-hidden="true"
        className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  </div>
);

interface SliderRowProps {
  id: string;
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (val: number) => void;
  testId?: string;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  label,
  valueLabel,
  value,
  min,
  max,
  step,
  disabled,
  onChange,
  testId,
}) => (
  <div className={`rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2 ${disabled ? 'opacity-50' : ''}`}>
    <div className="flex items-center justify-between gap-3 mb-1">
      <label htmlFor={id} className="text-sm font-bold text-white">
        {label}
      </label>
      <span className="font-mono-num text-xs font-extrabold text-amber-300">
        {valueLabel}
      </span>
    </div>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      data-testid={testId}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-2 rounded-full appearance-none bg-slate-700 accent-amber-400 cursor-pointer disabled:cursor-not-allowed"
    />
  </div>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  weather,
  musicStatus,
  onClose,
  onChange,
  onSelectWeather,
  onPreviewSfx,
  onUploadMusic,
}) => {
  const [tab, setTab] = useState<SettingsTab>('audio');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const update = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const handleReset = () => {
    onChange({ ...DEFAULT_GAME_SETTINGS });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        data-testid="settings-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden rounded-[28px] bg-[#0f172a] border-[3px] border-amber-400 text-white shadow-[0_24px_60px_rgba(2,6,23,0.88)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3 bg-gradient-to-r from-[#172554] via-[#1e293b] to-[#0f172a]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="settings-modal-title" className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                Settings
              </h2>
              <p className="text-xs text-sky-200/85 truncate">
                Music, Sound, Display & Controls
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-settings"
            aria-label="Close Settings"
            onClick={onClose}
            className="touch-manipulation flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-white/15 active:scale-95 transition-transform cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="grid grid-cols-3 gap-1.5 px-5 py-2 border-b border-white/10 bg-slate-900/50">
          {[
            { id: 'audio' as SettingsTab, label: 'Audio', Icon: Music2 },
            { id: 'display' as SettingsTab, label: 'Display', Icon: Monitor },
            { id: 'controls' as SettingsTab, label: 'Controls', Icon: Gamepad2 },
          ].map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`settings-tab-${id}`}
                onClick={() => setTab(id)}
                className={`touch-manipulation flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs sm:text-sm font-extrabold border-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                    : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-2.5 space-y-2">
          {tab === 'audio' && (
            <>
              <ToggleRow
                id="setting-master-audio"
                label="Master Audio"
                description="Mute or enable all music and game sounds"
                checked={!settings.muted}
                testId="setting-master-audio"
                onToggle={() => update('muted', !settings.muted)}
              />

              {/* Background Music Track Selector */}
              <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">Background Music</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                      !settings.muted && settings.musicTrack === 'coastal' && !musicStatus.customTrackName && musicStatus.externalMissing
                        ? 'text-amber-300'
                        : 'text-sky-300'
                    }`}
                  >
                    {settings.muted || settings.musicTrack === 'off' ? (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className="truncate max-w-[180px]">
                      {settings.muted
                        ? 'Muted'
                        : settings.musicTrack === 'coastal' && musicStatus.customTrackName
                        ? musicStatus.customTrackName
                        : settings.musicTrack === 'coastal' && musicStatus.externalMissing
                        ? 'Synth Groove (fallback)'
                        : MUSIC_TRACK_OPTIONS.find((t) => t.id === settings.musicTrack)?.label}
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {MUSIC_TRACK_OPTIONS.map((track) => {
                    const selected = settings.musicTrack === track.id;
                    const displayLabel =
                      track.id === 'coastal' && musicStatus.customTrackName
                        ? musicStatus.customTrackName
                        : track.label;
                    const displaySubtitle =
                      track.id === 'coastal' && musicStatus.customTrackName
                        ? 'Custom loaded audio track'
                        : track.id === 'coastal' && musicStatus.externalMissing
                        ? 'MP3 missing — auto-playing Synth Groove'
                        : track.subtitle;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        data-testid={`music-track-${track.id}`}
                        aria-pressed={selected}
                        onClick={() => update('musicTrack', track.id)}
                        className={`touch-manipulation flex items-center justify-between gap-3 rounded-xl px-3.5 py-1.5 text-left border-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-amber-400/15 border-amber-400 text-white'
                            : 'bg-slate-800/75 border-white/10 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold truncate">{displayLabel}</div>
                          <div className="text-xs text-slate-400 truncate">{displaySubtitle}</div>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                            selected ? 'border-amber-400 bg-amber-400' : 'border-slate-500 bg-transparent'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadMusic(f);
                    e.currentTarget.value = '';
                  }}
                />
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-amber-200/85 truncate">
                    {musicStatus.customTrackName
                      ? 'Saved locally in browser'
                      : musicStatus.externalMissing
                      ? 'Load your MP3 file to play it'
                      : 'Or choose any MP3 track'}
                  </span>
                  <button
                    type="button"
                    data-testid="upload-music-btn"
                    onClick={() => fileInputRef.current?.click()}
                    className="touch-manipulation inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    <span>Load MP3</span>
                  </button>
                </div>
              </div>

              <SliderRow
                id="setting-music-volume"
                label="Music Volume"
                valueLabel={`${Math.round(settings.musicVolume * 100)}%`}
                value={settings.musicVolume}
                min={0}
                max={1}
                step={0.01}
                disabled={settings.muted || settings.musicTrack === 'off'}
                testId="setting-music-volume"
                onChange={(val) => update('musicVolume', val)}
              />

              <div className={`rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-2 ${settings.muted ? 'opacity-50' : ''}`}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="setting-sfx-volume" className="text-sm font-bold text-white">
                    Sound Effects (SFX)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="test-sfx-btn"
                      onClick={onPreviewSfx}
                      disabled={settings.muted || settings.sfxVolume <= 0.01}
                      className="touch-manipulation inline-flex items-center gap-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-45 border border-sky-400/50 px-2 py-0.5 text-[11px] font-extrabold text-sky-200 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      <span>Test</span>
                    </button>
                    <span className="font-mono-num text-xs font-extrabold text-amber-300 w-9 text-right">
                      {Math.round(settings.sfxVolume * 100)}%
                    </span>
                  </div>
                </div>
                <input
                  id="setting-sfx-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={settings.sfxVolume}
                  disabled={settings.muted}
                  data-testid="setting-sfx-volume"
                  onChange={(e) => update('sfxVolume', Number(e.target.value))}
                  className="w-full h-2 rounded-full appearance-none bg-slate-700 accent-amber-400 cursor-pointer disabled:cursor-not-allowed"
                />
              </div>

              <SliderRow
                id="setting-ambience-volume"
                label="Weather & Ambience"
                valueLabel={`${Math.round(settings.ambienceVolume * 100)}%`}
                value={settings.ambienceVolume}
                min={0}
                max={1}
                step={0.01}
                disabled={settings.muted}
                testId="setting-ambience-volume"
                onChange={(val) => update('ambienceVolume', val)}
              />
            </>
          )}

          {tab === 'display' && (
            <>
              {/* Graphics Quality Selector */}
              <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 space-y-2.5">
                <div className="text-sm font-bold text-white">Graphics Quality</div>
                <div className="grid grid-cols-3 gap-2">
                  {GRAPHICS_QUALITY_OPTIONS.map((opt) => {
                    const selected = settings.graphicsQuality === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`graphics-${opt.id}`}
                        aria-pressed={selected}
                        onClick={() => update('graphicsQuality', opt.id)}
                        className={`touch-manipulation rounded-xl px-2 py-2.5 text-center border-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-amber-400 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                            : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-extrabold">{opt.label}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-400">
                  {GRAPHICS_QUALITY_OPTIONS.find((o) => o.id === settings.graphicsQuality)?.subtitle}
                </p>
              </div>

              <SliderRow
                id="setting-brightness"
                label="Screen Brightness"
                valueLabel={`${Math.round(settings.brightness * 100)}%`}
                value={settings.brightness}
                min={0.75}
                max={1.35}
                step={0.01}
                testId="setting-brightness"
                onChange={(val) => update('brightness', val)}
              />

              <SliderRow
                id="setting-fov"
                label="Camera Field of View (FOV)"
                valueLabel={`${settings.fov}°`}
                value={settings.fov}
                min={50}
                max={70}
                step={1}
                testId="setting-fov"
                onChange={(val) => update('fov', val)}
              />

              <ToggleRow
                id="setting-camera-shake"
                label="Camera Shake"
                description="Impact rumble during boost, rocket launch & collisions"
                checked={settings.cameraShake}
                testId="setting-camera-shake"
                onToggle={() => update('cameraShake', !settings.cameraShake)}
              />

              <ToggleRow
                id="setting-control-hints"
                label="Control Hints"
                description="Show keyboard and touch hint line on Title Screen"
                checked={settings.showControlHints}
                testId="setting-control-hints"
                onToggle={() => update('showControlHints', !settings.showControlHints)}
              />
            </>
          )}

          {tab === 'controls' && (
            <>
              <SliderRow
                id="setting-steer-sensitivity"
                label="Steering Sensitivity"
                valueLabel={`${Math.round(settings.steerSensitivity * 100)}%`}
                value={settings.steerSensitivity}
                min={0.6}
                max={1.6}
                step={0.05}
                testId="setting-steer-sensitivity"
                onChange={(val) => update('steerSensitivity', val)}
              />

              {/* Weather Selector */}
              <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Eye className="h-4 w-4 text-sky-300" aria-hidden="true" />
                  <span>World Weather</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {WEATHER_ORDER.map((w) => {
                    const selected = weather === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        data-testid={`weather-option-${w}`}
                        aria-pressed={selected}
                        onClick={() => onSelectWeather(w)}
                        className={`touch-manipulation flex flex-col items-center justify-center gap-1 rounded-xl py-2.5 px-2 border-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-sky-400 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                            : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                        }`}
                      >
                        {w === 'sunny' ? (
                          <Sun className="h-4 w-4" aria-hidden="true" />
                        ) : w === 'windy' ? (
                          <Wind className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <CloudRain className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span className="text-xs font-extrabold">{WEATHER_LABELS[w].title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <ToggleRow
                id="setting-auto-weather"
                label="Auto Weather Cycle"
                description="Automatically transition between Sunny, Windy, and Rainy"
                checked={settings.autoWeather}
                testId="setting-auto-weather"
                onToggle={() => update('autoWeather', !settings.autoWeather)}
              />

              <div className="rounded-2xl bg-slate-900/70 border border-white/10 px-4 py-3 text-xs text-slate-300 space-y-1">
                <div className="font-bold text-white">Quick Shortcuts</div>
                <p>Steer: Arrow Left / Right, A / D, or drag screen</p>
                <p>Jump: Space / W / Tap · Turbo Boost: Shift / Double-Tap</p>
                <p>Pause: P / Esc · Mute: M · Restart: R</p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-slate-950/70 px-5 py-2.5">
          <button
            type="button"
            data-testid="reset-settings"
            onClick={handleReset}
            className="touch-manipulation inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm font-bold active:scale-95 transition-transform cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            data-testid="done-settings"
            onClick={onClose}
            className="touch-manipulation inline-flex items-center justify-center rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] px-6 py-2.5 font-display text-sm sm:text-base font-extrabold active:scale-95 transition-transform cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
