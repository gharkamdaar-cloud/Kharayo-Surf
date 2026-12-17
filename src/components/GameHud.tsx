import React from 'react';
import { ArrowUp, Pause, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import { BIOME_LABELS } from '../game/rules';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onJump: () => void;
  onBoost: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onPause,
  onRestart,
  onToggleMute,
  onJump,
  onBoost,
}) => {
  const boostReady = hud.boostCharge >= 1 && !hud.isBoosting;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Distance, Coins, Hearts, Region, Boost Bar */}
        <div className="flex flex-col gap-1.5 sm:gap-2">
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

          <div className="flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm font-bold text-white hud-stroke-sm">
            {/* Inline Coin Icon + Count */}
            <span className="inline-flex items-center gap-1.5 font-mono-num">
              <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.5" />
                <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#78350f" />
              </svg>
              <span data-testid="hud-coins">{hud.coins}</span>
            </span>

            <span aria-hidden="true" className="text-white/70">·</span>

            <span className="text-amber-100">{BIOME_LABELS[hud.biome]}</span>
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

          {/* Boost Surge Gauge */}
          <div className="w-28 sm:w-40 h-2.5 rounded-full bg-slate-900/75 border border-slate-950 overflow-hidden shadow-sm">
            <div
              className={`h-full transition-transform duration-100 origin-left ${
                hud.isBoosting
                  ? 'bg-sky-400'
                  : boostReady
                  ? 'bg-amber-400'
                  : 'bg-sky-500'
              }`}
              style={{ transform: `scaleX(${hud.isBoosting ? 1 : hud.boostCharge})` }}
            />
          </div>
        </div>

        {/* Top-Right Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="touch-manipulation flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart run (R)"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="touch-manipulation flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            <RotateCcw className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game (P)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="touch-manipulation flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/95 active:scale-95 transition-transform"
          >
            <Pause className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Bottom Corner Mobile-First Thumb Action Buttons (Portrait, Landscape & Touch Devices) */}
      <div className="flex items-end justify-between pb-1 sm:pb-0">
        {boostReady ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Activate Boost Surge"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              onBoost();
            }}
            className="pointer-events-auto touch-manipulation select-none flex items-center gap-1.5 rounded-2xl bg-sky-400 hover:bg-sky-300 active:scale-95 px-5 py-3.5 font-display text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a]"
          >
            <Zap className="h-5 w-5 fill-current" />
            <span>BOOST</span>
          </button>
        ) : (
          <div />
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label="Jump"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onJump();
          }}
          className="pointer-events-auto touch-manipulation select-none lg:hidden [@media(pointer:coarse)]:flex flex flex-col items-center justify-center h-20 w-20 rounded-full bg-amber-400/95 active:scale-90 text-slate-950 font-display text-xs font-extrabold border-2 border-slate-950 shadow-[0_5px_0_#0f172a]"
        >
          <ArrowUp className="h-6 w-6 stroke-[3]" />
          <span>JUMP</span>
        </button>
      </div>
    </div>
  );
};
