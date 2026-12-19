import React from 'react';
import { CloudRain, Magnet, Pause, Rocket, RotateCcw, Settings, Shield, Sun, Volume2, VolumeX, Wind, Zap } from 'lucide-react';
import { BIOME_LABELS, WEATHER_LABELS } from '../game/rules';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onCycleWeather: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onPause,
  onRestart,
  onToggleMute,
  onOpenSettings,
  onCycleWeather,
}) => {
  const boostReady = hud.boostCharge >= 1 && !hud.isBoosting && !hud.isRocketFlying;
  const weatherLabel = WEATHER_LABELS[hud.weather].title;
  const rocketRatio = Math.max(0, Math.min(1, hud.rocketRemainingSec / Math.max(0.1, hud.rocketDurationSec)));
  const boostRatio = Math.max(0, Math.min(1, hud.boostRemainingSec / Math.max(0.1, hud.boostDurationSec)));
  const gaugeScale = hud.isRocketFlying ? rocketRatio : hud.isBoosting ? boostRatio : hud.boostCharge;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Distance, Coins, Hearts, Region, Timed Boost & Rocket Meter */}
        <div className="min-w-0 flex-1 flex flex-col gap-1.5 sm:gap-2">
          <div className="flex items-baseline gap-2.5 sm:gap-3">
            <span
              data-testid="hud-distance"
              className="font-display font-extrabold text-3xl sm:text-4xl leading-none text-white font-mono-num hud-stroke"
            >
              {hud.distance}m
            </span>
            {hud.combo > 1 && (
              <span className="font-display font-extrabold text-lg sm:text-xl text-amber-300 font-mono-num hud-stroke-sm">
                x{hud.combo}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 sm:gap-3 text-[11px] sm:text-sm font-bold text-white hud-stroke-sm">
            {/* Inline Coin Icon + Count */}
            <span className="inline-flex items-center gap-1 sm:gap-1.5 font-mono-num whitespace-nowrap">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.5" />
                <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#78350f" />
              </svg>
              <span data-testid="hud-coins">{hud.coins}</span>
            </span>

            <span aria-hidden="true" className="text-white/70">·</span>

            <span className="text-amber-100 truncate max-w-[92px] sm:max-w-none">{BIOME_LABELS[hud.biome]}</span>

            <span aria-hidden="true" className="text-white/70">·</span>

            <span data-testid="hud-weather" className="inline-flex items-center gap-1 text-sky-100 whitespace-nowrap">
              {hud.weather === 'sunny' ? (
                <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              ) : hud.weather === 'windy' ? (
                <Wind className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              ) : (
                <CloudRain className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
              )}
              <span>{weatherLabel}</span>
            </span>
          </div>

          {/* 3 Heart Vitality Sockets */}
          <div className="flex items-center gap-1.5" aria-label={`Hearts: ${hud.hearts} of ${hud.maxHearts}`}>
            {Array.from({ length: hud.maxHearts }).map((_, idx) => {
              const filled = idx < hud.hearts;
              return (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]"
                  aria-hidden="true"
                >
                  <path
                    d="M12 20.5s-7.5-4.7-9.2-9C1.6 8.3 3.8 5 7.1 5c1.9 0 3.7 1 4.9 2.6C13.2 6 15 5 16.9 5c3.3 0 5.5 3.3 4.3 6.5-1.7 4.3-9.2 9-9.2 9z"
                    fill={filled ? '#f43f5e' : 'rgba(15, 23, 42, 0.55)'}
                    stroke="#0f172a"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  {filled && (
                    <path
                      d="M7.2 7.8c-.9.4-1.5 1.3-1.4 2.4"
                      stroke="#fecdd3"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      fill="none"
                    />
                  )}
                </svg>
              );
            })}
          </div>

          {/* Timed Rocket Flight / Double-Tap Turbo Boost Meter */}
          <div className="flex flex-col gap-1">
            <div className="w-32 sm:w-44 h-2.5 rounded-full bg-slate-900/80 border border-slate-950 overflow-hidden shadow-sm">
              <div
                className={`h-full transition-transform duration-75 origin-left ${
                  hud.isRocketFlying
                    ? 'bg-orange-400'
                    : hud.isBoosting
                    ? 'bg-sky-400'
                    : boostReady
                    ? 'bg-amber-400'
                    : 'bg-sky-500'
                }`}
                style={{ transform: `scaleX(${gaugeScale})` }}
              />
            </div>

            {hud.isRocketFlying ? (
              <span
                data-testid="hud-rocket-timer"
                className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-orange-300 font-mono-num hud-stroke-sm"
              >
                <Rocket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>ROCKET · {hud.rocketRemainingSec.toFixed(1)}s</span>
              </span>
            ) : hud.isBoosting ? (
              <span
                data-testid="hud-boost-timer"
                className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-sky-300 font-mono-num hud-stroke-sm"
              >
                <Zap className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                <span>BOOST · {hud.boostRemainingSec.toFixed(1)}s</span>
              </span>
            ) : (
              <span
                data-testid="hud-boost-status"
                className={`inline-flex items-center gap-1 whitespace-nowrap font-display text-[11px] font-extrabold tracking-wide hud-stroke-sm ${
                  boostReady ? 'text-amber-300' : 'text-white/80'
                }`}
              >
                <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{boostReady ? '2x TAP BOOST READY' : 'NITRO CHARGING'}</span>
              </span>
            )}

            {(hud.isMagnetActive || hud.hasShield) && (
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                {hud.isMagnetActive && (
                  <span
                    data-testid="hud-magnet-timer"
                    className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-amber-300 font-mono-num hud-stroke-sm"
                  >
                    <Magnet className="h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                    <span>MAGNET · {hud.magnetRemainingSec.toFixed(1)}s</span>
                  </span>
                )}
                {hud.hasShield && (
                  <span
                    data-testid="hud-shield-timer"
                    className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-cyan-300 font-mono-num hud-stroke-sm"
                  >
                    <Shield className="h-3.5 w-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
                    <span>SHIELD · {hud.shieldRemainingSec.toFixed(1)}s</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Utility Controls */}
        <div className="shrink-0 flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-weather-toggle"
            aria-label={`Weather: ${weatherLabel}. Switch weather`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            className="touch-manipulation flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            {hud.weather === 'sunny' ? (
              <Sun className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-amber-300" />
            ) : hud.weather === 'windy' ? (
              <Wind className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-sky-300" />
            ) : (
              <CloudRain className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-blue-300" />
            )}
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-open-settings"
            aria-label="Open Settings"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="touch-manipulation flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            <Settings className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="touch-manipulation flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            {muted ? <VolumeX className="h-4 w-4 sm:h-4.5 sm:w-4.5" /> : <Volume2 className="h-4 w-4 sm:h-4.5 sm:w-4.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart run (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="touch-manipulation flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            <RotateCcw className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game (P)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="touch-manipulation flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            <Pause className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
