import React from 'react';
import { Home, Play, RotateCcw, ShoppingBag } from 'lucide-react';
import type { GameState, RunSummary } from '../game/types';

interface StatusModalProps {
  gameState: GameState;
  summary: RunSummary | null;
  coinsBank: number;
  onResume: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  gameState,
  summary,
  coinsBank,
  onResume,
  onRestart,
  onOpenShop,
  onTitle,
}) => {
  if (gameState !== 'paused' && gameState !== 'gameover') return null;

  const isPaused = gameState === 'paused';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#1f2937] border-2 border-amber-400/80 p-6 text-white shadow-2xl"
      >
        <div className="text-center">
          <h2 id="modal-heading" className="font-display text-3xl font-extrabold tracking-tight text-white">
            {isPaused ? 'Run Paused' : summary?.isNewBest ? 'New Nepal Record!' : 'Run Complete'}
          </h2>
          {!isPaused && summary && (
            <p className="mt-1 text-sm text-amber-200/90">
              {summary.causeOfEnd === 'chasm'
                ? 'Splash! Watch for the Himalayan river bridges.'
                : 'Your sled took too many mountain bumps.'}
            </p>
          )}
        </div>

        {!isPaused && summary && (
          <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl bg-slate-900/75 px-2.5 py-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Distance</div>
              <div className="mt-1 font-mono-num text-xl font-bold text-white">{summary.distance}m</div>
            </div>
            <div className="rounded-2xl bg-slate-900/75 px-2.5 py-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Coins</div>
              <div className="mt-1 font-mono-num text-xl font-bold text-amber-300">+{summary.coins}</div>
            </div>
            <div className="rounded-2xl bg-slate-900/75 px-2.5 py-3 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Best</div>
              <div className="mt-1 font-mono-num text-xl font-bold text-sky-300">{summary.bestDistance}m</div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="touch-manipulation flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-95 py-3.5 font-display text-lg font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a]"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="touch-manipulation flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-95 py-3.5 font-display text-lg font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a]"
            >
              <RotateCcw className="h-5 w-5" />
              <span>Play Again</span>
            </button>
          )}

          {!isPaused && (
            <button
              type="button"
              data-testid="gameover-shop"
              onClick={onOpenShop}
              className="touch-manipulation flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-400 hover:bg-sky-300 active:scale-95 py-3 font-display text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a]"
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              <span>Shop ({coinsBank} Coins)</span>
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onRestart}
              className="touch-manipulation flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-700 hover:bg-slate-600 active:scale-95 py-3 font-semibold text-white border border-white/15"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restart Run</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTitle}
            className="touch-manipulation flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 py-3 font-semibold text-slate-200 border border-white/10"
          >
            <Home className="h-4 w-4" />
            <span>Title Screen</span>
          </button>
        </div>
      </div>
    </div>
  );
};
