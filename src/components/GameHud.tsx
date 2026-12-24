import React, { useEffect, useState } from 'react';
import { CloudRain, Feather, Magnet, Pause, Rocket, RotateCcw, Settings, Shield, Sun, Volume2, VolumeX, Wind, Zap } from 'lucide-react';
import { BIOME_LABELS, getBiomeGameplayProfile, getCharacterPowerProfile, WEATHER_LABELS } from '../game/rules';
import type { BiomeType, GamePromptEvent, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onCycleWeather: () => void;
  milestoneNotice?: string | null;
  gamePrompt?: GamePromptEvent | null;
  damageFlashKey?: number;
  showControlHints?: boolean;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onPause,
  onRestart,
  onToggleMute,
  onOpenSettings,
  onCycleWeather,
  milestoneNotice,
  gamePrompt,
  damageFlashKey = 0,
  showControlHints = true,
}) => {
  const [flashActive, setFlashActive] = useState(false);

  useEffect(() => {
    if (damageFlashKey <= 0) return;
    setFlashActive(true);
    const t = window.setTimeout(() => setFlashActive(false), 380);
    return () => window.clearTimeout(t);
  }, [damageFlashKey]);

  const biomeProfile = getBiomeGameplayProfile(hud.biome);
  const charPower = getCharacterPowerProfile(hud.characterId);
  const [bannerBiome, setBannerBiome] = useState<BiomeType | null>(hud.biome);

  useEffect(() => {
    setBannerBiome(hud.biome);
    const timer = window.setTimeout(() => {
      setBannerBiome((current) => (current === hud.biome ? null : current));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [hud.biome]);

  const bannerProfile = bannerBiome ? getBiomeGameplayProfile(bannerBiome) : null;
  const boostReady =
    hud.boostCharge >= 1 && !hud.isBoosting && !hud.isRocketFlying && !hud.isOverdriveActive;
  const weatherLabel = WEATHER_LABELS[hud.weather].title;
  const rocketRatio = Math.max(0, Math.min(1, hud.rocketRemainingSec / Math.max(0.1, hud.rocketDurationSec)));
  const overdriveRatio = Math.max(0, Math.min(1, hud.overdriveRemainingSec / Math.max(0.1, hud.overdriveDurationSec)));
  const wingsRatio = Math.max(0, Math.min(1, hud.wingsRemainingSec / Math.max(0.1, hud.wingsDurationSec)));
  const boostRatio = Math.max(0, Math.min(1, hud.boostRemainingSec / Math.max(0.1, hud.boostDurationSec)));
  const gaugeScale = hud.isRocketFlying
    ? rocketRatio
    : hud.isOverdriveActive
    ? overdriveRatio
    : hud.isBoosting
    ? boostRatio
    : hud.isWingsActive
    ? wingsRatio
    : hud.boostCharge;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Distance, Coins, Hearts, Region, Timed Boost & Rocket Meter */}
        <div className="min-w-0 flex-1 flex flex-col gap-1.5 sm:gap-2">
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0 sm:gap-3">
            <span
              data-testid="hud-distance"
              className="font-display font-extrabold text-2xl sm:text-4xl leading-none text-white font-mono-num hud-stroke"
            >
              {hud.distance}m
            </span>
            <span
              data-testid="hud-speed"
              className="font-mono-num text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-sky-200 hud-stroke-sm whitespace-nowrap"
            >
              {hud.speedKmh} km/h
            </span>
            {hud.combo > 1 && (
              <span className="font-display font-extrabold text-sm sm:text-xl text-amber-300 font-mono-num hud-stroke-sm whitespace-nowrap">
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

            {hud.diamonds > 0 && (
              <>
                <span aria-hidden="true" className="text-white/70">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num whitespace-nowrap text-cyan-200">
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true">
                    <path
                      d="M6 4h12l4 5.5L12 21 2 9.5 6 4z"
                      fill="#22d3ee"
                      stroke="#0f172a"
                      strokeWidth="2.3"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span data-testid="hud-diamonds">{hud.diamonds}</span>
                </span>
              </>
            )}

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

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              data-testid="hud-biome-tagline"
              className="hidden sm:inline-flex w-fit items-center rounded-md bg-slate-950/75 px-2 py-0.5 text-[10px] font-display font-extrabold tracking-[0.14em] uppercase border border-white/15 leading-none"
              style={{ color: biomeProfile.accentHex }}
            >
              {biomeProfile.tagline}
            </div>
            <div
              data-testid="hud-hero-power"
              className="inline-flex w-fit items-center rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-display font-extrabold tracking-[0.12em] uppercase border border-white/15 leading-none whitespace-nowrap"
              style={{ color: charPower.accentHex }}
            >
              {charPower.shortBadge}
            </div>
          </div>

          {/* Demon Chase Tension Indicator (Replaces Heart Vitality) */}
          {(() => {
            const isClose = hud.demonState === 'close';
            const isCaught = hud.demonState === 'caught';
            const closeRatio = Math.max(
              0,
              Math.min(1, hud.demonCloseSec / Math.max(0.1, hud.demonCloseDurationSec || 10))
            );
            return (
              <div
                data-testid="hud-demon-status"
                aria-label={
                  isCaught
                    ? 'Caught by Demon'
                    : isClose
                    ? `Demon chasing right behind: ${hud.demonCloseSec.toFixed(1)} seconds left`
                    : 'Demon far behind'
                }
                className={`inline-flex w-fit flex-col gap-1 rounded-xl px-2.5 py-1 border shadow-md transition-colors duration-200 ${
                  isClose || isCaught
                    ? 'bg-rose-950/90 border-rose-400/90 shadow-[0_0_16px_rgba(244,63,94,0.45)]'
                    : 'bg-slate-950/70 border-white/15'
                }`}
              >
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <svg
                    viewBox="0 0 24 24"
                    className={`w-4 h-4 sm:w-4.5 sm:h-4.5 shrink-0 ${isClose ? 'animate-pulse' : ''}`}
                    aria-hidden="true"
                  >
                    <path
                      d="M5 3l3.5 4.2M19 3l-3.5 4.2"
                      stroke="#fde68a"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M12 5.5c4.4 0 7.5 3.1 7.5 7.2 0 4.4-3.1 7.8-7.5 7.8s-7.5-3.4-7.5-7.8c0-4.1 3.1-7.2 7.5-7.2z"
                      fill={isClose || isCaught ? '#ef4444' : '#991b1b'}
                      stroke="#0f172a"
                      strokeWidth="1.8"
                    />
                    <circle cx="9.2" cy="11.6" r="1.4" fill="#fef08a" />
                    <circle cx="14.8" cy="11.6" r="1.4" fill="#fef08a" />
                    <path
                      d="M8.5 16.2l1.6-1.4 1.9 1.4 1.9-1.4 1.6 1.4"
                      fill="none"
                      stroke="#fffbeb"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span
                    className={`font-display text-[11px] sm:text-xs font-extrabold uppercase tracking-wide font-mono-num ${
                      isClose || isCaught ? 'text-rose-200' : 'text-emerald-200'
                    }`}
                  >
                    {isCaught
                      ? 'DEMON CAUGHT YOU!'
                      : isClose
                      ? `DEMON CLOSE · ${hud.demonCloseSec.toFixed(1)}s`
                      : 'SAFE · DEMON FAR'}
                  </span>
                </div>
                {isClose && (
                  <div className="h-1.5 w-36 sm:w-44 rounded-full bg-slate-950/90 overflow-hidden">
                    <div
                      className="h-full origin-left bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 transition-transform duration-75"
                      style={{ transform: `scaleX(${closeRatio})` }}
                    />
                  </div>
                )}
              </div>
            );
          })()}

          {/* Timed Rocket Flight / Double-Tap Turbo Boost Meter */}
          <div className="flex flex-col gap-1">
            <div className="w-32 sm:w-44 h-2.5 rounded-full bg-slate-900/80 border border-slate-950 overflow-hidden shadow-sm">
              <div
                className={`h-full transition-transform duration-75 origin-left ${
                  hud.isRocketFlying
                    ? 'bg-orange-400'
                    : hud.isOverdriveActive
                    ? 'bg-fuchsia-400'
                    : hud.isBoosting
                    ? 'bg-sky-400'
                    : hud.isWingsActive
                    ? 'bg-yellow-300'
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
            ) : hud.isOverdriveActive ? (
              <span
                data-testid="hud-overdrive-timer"
                className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-fuchsia-300 font-mono-num hud-stroke-sm"
              >
                <Zap className="h-3.5 w-3.5 shrink-0 fill-yellow-300 text-yellow-300" aria-hidden="true" />
                <span>OVERDRIVE 2× · {hud.overdriveRemainingSec.toFixed(1)}s</span>
              </span>
            ) : hud.isBoosting ? (
              <span
                data-testid="hud-boost-timer"
                className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-sky-300 font-mono-num hud-stroke-sm"
              >
                <Zap className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
                <span>BOOST · {hud.boostRemainingSec.toFixed(1)}s</span>
              </span>
            ) : hud.isWingsActive ? (
              <span
                data-testid="hud-wings-status"
                className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-yellow-200 font-mono-num hud-stroke-sm"
              >
                <Feather className="h-3.5 w-3.5 shrink-0 text-yellow-300" aria-hidden="true" />
                <span>GLIDE · {hud.wingsRemainingSec.toFixed(1)}s</span>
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

            {(hud.isMagnetActive ||
              hud.hasShield ||
              (hud.isWingsActive && (hud.isRocketFlying || hud.isOverdriveActive || hud.isBoosting)) ||
              (hud.isOverdriveActive && hud.isRocketFlying)) && (
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                {hud.isWingsActive && (hud.isRocketFlying || hud.isOverdriveActive || hud.isBoosting) && (
                  <span
                    data-testid="hud-wings-timer"
                    className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-yellow-300 font-mono-num hud-stroke-sm"
                  >
                    <Feather className="h-3.5 w-3.5 text-yellow-300 shrink-0" aria-hidden="true" />
                    <span>WINGS · {hud.wingsRemainingSec.toFixed(1)}s</span>
                  </span>
                )}
                {hud.isOverdriveActive && hud.isRocketFlying && (
                  <span
                    data-testid="hud-overdrive-badge"
                    className="inline-flex items-center gap-1 whitespace-nowrap font-display text-xs font-extrabold tracking-wide text-fuchsia-200 font-mono-num hud-stroke-sm"
                  >
                    <Zap className="h-3.5 w-3.5 text-yellow-300 fill-yellow-300 shrink-0" aria-hidden="true" />
                    <span>2× COINS · {hud.overdriveRemainingSec.toFixed(1)}s</span>
                  </span>
                )}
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

      {/* Sleek Country Entry / Transition Banner */}
      {bannerBiome && bannerProfile && (
        <div
          data-testid="hud-biome-banner"
          className="pointer-events-none fixed left-1/2 top-[178px] sm:top-5 -translate-x-1/2 z-20 flex flex-col items-center rounded-2xl bg-slate-950/85 px-4 py-1.5 sm:px-5 sm:py-2 border-2 shadow-[0_8px_24px_rgba(2,6,23,0.55)] text-center transition-opacity duration-300"
          style={{ borderColor: bannerProfile.accentHex }}
        >
          <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.16em] text-white leading-tight whitespace-nowrap">
            {BIOME_LABELS[bannerBiome]}
          </span>
          <span
            className="mt-0.5 font-display text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] leading-none whitespace-nowrap"
            style={{ color: bannerProfile.accentHex }}
          >
            {bannerProfile.tagline}
          </span>
        </div>
      )}
      {/* Instant Impact Damage Screen-Edge Flash */}
      {flashActive && (
        <div
          aria-hidden="true"
          data-testid="hud-damage-flash"
          className="pointer-events-none fixed inset-0 z-20 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(220,38,38,0.62)_100%)] transition-opacity duration-300"
        />
      )}

      {/* Sleek Detailed Controls Prompt Bar */}
      {showControlHints && !milestoneNotice && (
        <div
          data-testid="hud-control-hints"
          className={`pointer-events-none fixed left-1/2 bottom-[max(0.85rem,env(safe-area-inset-bottom))] -translate-x-1/2 z-10 rounded-full bg-slate-950/75 border border-white/15 px-3.5 py-1 text-[10px] sm:text-xs font-bold tracking-wide text-white/95 shadow-lg whitespace-nowrap transition-opacity duration-500 ${
            hud.distance > 180 ? 'opacity-55' : 'opacity-95'
          }`}
        >
          <span className="hidden sm:inline">
            ← → / A D Steer · Space / ↑ Jump · ↓ Drop · 2× Tap Nitro · P Pause
          </span>
          <span className="sm:hidden">
            Swipe ← → Steer · Tap Jump · 2× Tap Nitro
          </span>
        </div>
      )}

      {/* Rare Distance Milestone Diamond Banner */}
      {milestoneNotice && (
        <div
          data-testid="hud-diamond-milestone"
          role="status"
          className="pointer-events-none fixed left-1/2 bottom-[max(1.5rem,env(safe-area-inset-bottom))] -translate-x-1/2 z-30 inline-flex items-center gap-2 rounded-2xl bg-slate-950/92 border-2 border-cyan-400 px-4 py-2 text-xs sm:text-sm font-display font-extrabold tracking-wide text-cyan-200 shadow-[0_10px_28px_rgba(34,211,238,0.35)] whitespace-nowrap"
        >
          <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 shrink-0" aria-hidden="true">
            <path
              d="M6 4h12l4 5.5L12 21 2 9.5 6 4z"
              fill="#22d3ee"
              stroke="#0f172a"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </svg>
          <span>{milestoneNotice}</span>
        </div>
      )}
    </div>
  );
};
