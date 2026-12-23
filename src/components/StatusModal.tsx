import React from 'react';
import { Award, Cloud, Home, Pause, Play, RotateCcw, Settings, ShoppingBag, Trophy } from 'lucide-react';
import { getObstacleCounterTip, getObstacleDisplayName } from '../game/rules';
import type { GameState, RunSummary } from '../game/types';

interface StatusModalProps {
  gameState: GameState;
  summary: RunSummary | null;
  coinsBank: number;
  isOnlineSynced?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onOpenLeaderboard: () => void;
  onTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  gameState,
  summary,
  coinsBank,
  isOnlineSynced,
  onResume,
  onRestart,
  onOpenShop,
  onOpenSettings,
  onOpenLeaderboard,
  onTitle,
}) => {
  if (gameState !== 'paused' && gameState !== 'gameover') return null;

  const isPaused = gameState === 'paused';
  const isNewRecord = !isPaused && Boolean(summary?.isNewBest);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden rounded-[28px] bg-[#0f172a] border-[3px] border-amber-400 text-white shadow-[0_24px_60px_rgba(2,6,23,0.85)]"
      >
        {/* Crest Banner */}
        <div
          className="relative overflow-hidden border-b border-white/10 px-6 pt-6 pb-5 text-center"
          style={{
            background: isNewRecord
              ? 'linear-gradient(145deg, #422006 0%, #1e293b 70%, #0f172a 100%)'
              : 'linear-gradient(145deg, #172554 0%, #1e293b 70%, #0f172a 100%)',
          }}
        >
          <svg
            viewBox="0 0 400 40"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-6 w-full opacity-35"
            aria-hidden="true"
          >
            <path d="M0 40 L0 26 L65 10 L130 28 L205 6 L285 26 L345 12 L400 22 L400 40 Z" fill="#0f172a" />
          </svg>

          <div className="relative mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a]">
            {isPaused ? (
              <Pause className="h-7 w-7 fill-slate-950" aria-hidden="true" />
            ) : (
              <Award className="h-7 w-7" aria-hidden="true" />
            )}
          </div>

          <h2 id="modal-heading" className="relative font-display text-3xl font-extrabold tracking-tight text-white">
            {isPaused
              ? 'Run Paused'
              : isNewRecord
              ? 'New World Record!'
              : summary?.causeOfEnd === 'chasm'
              ? 'Fell in Chasm!'
              : summary?.lastHitObstacleKind
              ? `Hit a ${getObstacleDisplayName(summary.lastHitObstacleKind)}!`
              : 'Run Complete'}
          </h2>

          <p className="relative mt-1 text-sm font-medium text-sky-200/90">
            {isPaused
              ? 'One bump costs a heart — watch traffic horns, chasm bridges & pick up shields!'
              : summary?.causeOfEnd === 'chasm'
              ? `Missed the wooden bridge at ${summary.lastHitSpeedKmh ?? 0} km/h. Align early and jump before the edge!`
              : summary?.lastHitObstacleKind
              ? `Lost your final life at ${summary.lastHitSpeedKmh ?? 0} km/h. Tip: ${getObstacleCounterTip(summary.lastHitObstacleKind)}`
              : 'Watch oncoming traffic and mountain obstacles ahead.'}
          </p>
        </div>

        {/* Hairline-Divided Tabular Telemetry (Zero Nested Card Clutter) */}
        {!isPaused && summary && (
          <div className="border-b border-white/10 bg-slate-900/70">
            <div className="grid grid-cols-3 divide-x divide-white/10 py-4 text-center">
              <div className="px-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Distance</div>
                <div className="mt-1 font-mono-num text-xl sm:text-2xl font-extrabold text-white">
                  {summary.distance}m
                </div>
              </div>
              <div className="px-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Coins</div>
                <div className="mt-1 font-mono-num text-xl sm:text-2xl font-extrabold text-amber-300">
                  +{summary.coins}
                </div>
                {(summary.diamonds ?? 0) > 0 && (
                  <div className="mt-0.5 font-mono-num text-[11px] font-extrabold text-cyan-300">
                    +{summary.diamonds} ♦
                  </div>
                )}
              </div>
              <div className="px-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Best</div>
                <div className="mt-1 font-mono-num text-xl sm:text-2xl font-extrabold text-sky-300">
                  {summary.bestDistance}m
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 py-2.5 text-center bg-slate-950/35">
              <div className="px-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Max Combo</div>
                <div className="mt-0.5 font-mono-num text-sm font-extrabold text-amber-200">x{summary.maxCombo}</div>
              </div>
              <div className="px-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Close Shaves</div>
                <div className="mt-0.5 font-mono-num text-sm font-extrabold text-emerald-300">{summary.nearMissCount}</div>
              </div>
              <div className="px-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Top Speed</div>
                <div className="mt-0.5 font-mono-num text-sm font-extrabold text-sky-200">{summary.topSpeedKmh ?? 0} km/h</div>
              </div>
            </div>
          </div>
        )}

        {/* Action Stack */}
        <div className="p-6 flex flex-col gap-3">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="touch-manipulation flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-95 py-3.5 font-display text-lg font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a] transition-transform"
            >
              <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
              <span>Resume Run</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="touch-manipulation flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-95 py-3.5 font-display text-lg font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a] transition-transform"
            >
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              <span>Play Again</span>
            </button>
          )}

          {!isPaused && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="gameover-shop"
                onClick={onOpenShop}
                className="touch-manipulation flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl bg-sky-400 hover:bg-sky-300 active:scale-95 py-3 px-2 font-display text-sm sm:text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a] transition-transform cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span>Shop ({coinsBank})</span>
              </button>
              <button
                type="button"
                data-testid="gameover-leaderboard"
                onClick={onOpenLeaderboard}
                className="touch-manipulation flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 active:scale-95 py-3 px-2 font-display text-sm sm:text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a] transition-transform cursor-pointer whitespace-nowrap"
              >
                <Trophy className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span>Leaderboard</span>
              </button>
            </div>
          )}

          {!isPaused && isOnlineSynced && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-300">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Score & coins synced online</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {isPaused ? (
              <button
                type="button"
                onClick={onRestart}
                className="touch-manipulation flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 py-3 text-sm font-bold text-white border border-white/15 transition-transform whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Restart</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="gameover-settings"
                onClick={onOpenSettings}
                className="touch-manipulation flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 py-3 text-sm font-bold text-white border border-white/15 transition-transform whitespace-nowrap"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Settings</span>
              </button>
            )}

            <button
              type="button"
              onClick={onTitle}
              className="touch-manipulation flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-800/80 hover:bg-slate-800 active:scale-95 py-3 text-sm font-bold text-slate-200 border border-white/10 transition-transform whitespace-nowrap"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Title Menu</span>
            </button>
          </div>

          {isPaused && (
            <button
              type="button"
              data-testid="pause-settings"
              onClick={onOpenSettings}
              className="touch-manipulation flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 py-2.5 text-sm font-bold text-amber-200 border border-amber-400/35 transition-transform whitespace-nowrap"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Settings (Music & Display)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
