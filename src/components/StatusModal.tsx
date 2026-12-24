import React, { useState } from 'react';
import { Cloud, Home, Play, RotateCcw, Settings, ShoppingBag, Trophy } from 'lucide-react';
import { getObstacleCounterTip, getObstacleDisplayName } from '../game/rules';
import type { GameState, RunSummary } from '../game/types';
import gameoverSplashImg from '../assets/images/gameover_splash_banner_1798028124036.jpg';
import gameoverRecordImg from '../assets/images/gameover_record_banner_1798028128180.jpg';
import gameoverDemonImg from '../assets/images/dragon_caught_banner_1798132290214.jpg';
import pauseRestImg from '../assets/images/pause_rest_banner_1798028127959.jpg';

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
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (gameState !== 'paused' && gameState !== 'gameover') return null;

  const isPaused = gameState === 'paused';
  const isNewRecord = !isPaused && Boolean(summary?.isNewBest);
  const isDemonCatch = !isPaused && summary?.causeOfEnd === 'demon';

  const bannerSrc = isPaused
    ? pauseRestImg
    : isNewRecord
    ? gameoverRecordImg
    : isDemonCatch
    ? gameoverDemonImg
    : gameoverSplashImg;

  const bannerAlt = isPaused
    ? 'White bunny relaxing peacefully on a blue river tube on Pokhara lake below snowy Himalayas'
    : isNewRecord
    ? 'Happy white bunny celebrating a new record with golden coins and diamonds on the Pokhara river'
    : isDemonCatch
    ? 'Fierce crimson red dragon with glowing eyes and massive veined wings lunging behind a surprised white bunny on a blue river tube'
    : 'White bunny holding onto a tilting blue river tube amidst playful splashes and leaping fish';

  const kickerText = isPaused
    ? 'Run Paused'
    : isNewRecord
    ? 'New Best Distance'
    : isDemonCatch
    ? 'Caught by Demon'
    : 'Run Over';

  const headingText = isPaused
    ? 'Taking a Breather'
    : isNewRecord
    ? 'New World Record!'
    : isDemonCatch
    ? 'Roasted! Run Over'
    : summary?.causeOfEnd === 'chasm'
    ? 'Fell in Chasm!'
    : summary?.lastHitObstacleKind
    ? `Hit a ${getObstacleDisplayName(summary.lastHitObstacleKind)}!`
    : 'Splash! Run Over';

  const subtitleText = isPaused
    ? 'Stay clean when the dragon surges close — one extra hit and it blasts you with fire!'
    : isDemonCatch
    ? summary?.lastHitObstacleKind
      ? `The dragon roasted you with fire after hitting a ${getObstacleDisplayName(summary.lastHitObstacleKind)} at ${summary.lastHitSpeedKmh ?? 0} km/h · Tip: ${getObstacleCounterTip(summary.lastHitObstacleKind)}`
      : `The dragon closed in and blasted you with fire at ${summary?.lastHitSpeedKmh ?? 0} km/h! Dodge cleanly to escape.`
    : summary?.causeOfEnd === 'chasm'
    ? `Missed the bridge at ${summary.lastHitSpeedKmh ?? 0} km/h. Line up early and jump before the edge.`
    : summary?.lastHitObstacleKind
    ? `Last hit at ${summary.lastHitSpeedKmh ?? 0} km/h · Tip: ${getObstacleCounterTip(summary.lastHitObstacleKind)}`
    : 'Dodge oncoming traffic, river fish, and animals ahead — jump over them to keep going!';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/72 backdrop-blur-[2px] p-2 sm:p-4"
      data-testid={isPaused ? 'pause-modal-backdrop' : 'gameover-modal-backdrop'}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        data-testid={isPaused ? 'pause-modal' : 'gameover-modal'}
        className="w-full max-w-[440px] max-h-[calc(100dvh-16px)] flex flex-col overflow-y-auto overflow-x-hidden rounded-[22px] sm:rounded-[26px] bg-[#0f172a] border-2 border-amber-400/90 text-white shadow-[0_28px_72px_rgba(2,6,23,0.9)]"
      >
        {/* Illustrated Hero Artwork Banner */}
        <div
          className="relative shrink-0 h-[146px] sm:h-[224px] w-full overflow-hidden"
          style={{
            background: isNewRecord
              ? 'linear-gradient(145deg, #422006 0%, #1e293b 65%, #0f172a 100%)'
              : isPaused
              ? 'linear-gradient(145deg, #0c4a6e 0%, #1e293b 65%, #0f172a 100%)'
              : 'linear-gradient(145deg, #172554 0%, #1e293b 65%, #0f172a 100%)',
          }}
        >
          {failedSrc !== bannerSrc && (
            <img
              key={bannerSrc}
              src={bannerSrc}
              alt={bannerAlt}
              referrerPolicy="no-referrer"
              decoding="async"
              onError={() => setFailedSrc(bannerSrc)}
              className="h-full w-full object-cover object-[50%_28%] select-none"
            />
          )}

          {/* Compact bottom scrim keeps bunny, demon, and Himalayas bright while guaranteeing sharp text contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%]"
            style={{
              background:
                'linear-gradient(to top, #0f172a 0%, rgba(15,23,42,0.88) 38%, rgba(15,23,42,0.22) 76%, rgba(15,23,42,0) 100%)',
            }}
          />

          {/* Top subtle rim vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-10"
            style={{
              background: 'linear-gradient(to bottom, rgba(2,6,23,0.28) 0%, rgba(2,6,23,0) 100%)',
            }}
          />

          {/* Crisp overlay typography */}
          <div className="absolute inset-x-0 bottom-0 px-4 pb-1.5 sm:pb-2.5 pt-4 text-center">
            <div className="text-[10.5px] sm:text-[11px] font-bold tracking-wide text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {kickerText}
              {!isPaused && summary?.bestDistance ? (
                <>
                  <span className="mx-1.5 text-white/50" aria-hidden="true">·</span>
                  <span className="font-mono-num tabular-nums text-sky-200">Best {summary.bestDistance}m</span>
                </>
              ) : null}
            </div>
            <h2
              id="modal-heading"
              className="mt-0.5 font-display text-[22px] sm:text-[29px] font-extrabold leading-tight tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
            >
              {headingText}
            </h2>
          </div>
        </div>

        {/* Helpful Run Summary Line */}
        <div className="shrink-0 px-4 pt-1.5 pb-2 sm:px-5 sm:pt-2 sm:pb-2.5 text-center border-b border-white/10">
          <p className="text-[11.5px] sm:text-[13px] leading-tight sm:leading-snug font-medium text-sky-100/85 [text-wrap:balance] line-clamp-2">
            {subtitleText}
          </p>
        </div>

        {/* Hairline-Divided Tabular Run Stats */}
        {!isPaused && summary && (
          <div className="shrink-0 border-b border-white/10 bg-slate-900/55">
            <div className="grid grid-cols-3 divide-x divide-white/10 py-2 sm:py-3 text-center">
              <div className="px-1.5 sm:px-2">
                <div className="text-[10px] sm:text-[11px] font-semibold tracking-wide text-slate-400">Distance</div>
                <div className="mt-0.5 font-mono-num tabular-nums text-lg sm:text-2xl font-extrabold text-white leading-tight">
                  {summary.distance}m
                </div>
              </div>
              <div className="px-1.5 sm:px-2">
                <div className="text-[10px] sm:text-[11px] font-semibold tracking-wide text-slate-400">Coins</div>
                <div className="mt-0.5 font-mono-num tabular-nums text-lg sm:text-2xl font-extrabold text-amber-300 leading-tight">
                  +{summary.coins}
                </div>
                {(summary.diamonds ?? 0) > 0 && (
                  <div className="font-mono-num tabular-nums text-[10px] font-extrabold text-cyan-300">
                    +{summary.diamonds} ♦
                  </div>
                )}
              </div>
              <div className="px-1.5 sm:px-2">
                <div className="text-[10px] sm:text-[11px] font-semibold tracking-wide text-slate-400">Best</div>
                <div className="mt-0.5 font-mono-num tabular-nums text-lg sm:text-2xl font-extrabold text-sky-300 leading-tight">
                  {summary.bestDistance}m
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 py-1.5 sm:py-2 text-center bg-slate-950/35">
              <div className="px-1.5 sm:px-2">
                <div className="text-[9.5px] sm:text-[10px] font-semibold tracking-wide text-slate-400">Max Combo</div>
                <div className="font-mono-num tabular-nums text-xs sm:text-sm font-extrabold text-amber-200">
                  x{summary.maxCombo}
                </div>
              </div>
              <div className="px-1.5 sm:px-2">
                <div className="text-[9.5px] sm:text-[10px] font-semibold tracking-wide text-slate-400">Close Shaves</div>
                <div className="font-mono-num tabular-nums text-xs sm:text-sm font-extrabold text-emerald-300">
                  {summary.nearMissCount}
                </div>
              </div>
              <div className="px-1.5 sm:px-2">
                <div className="text-[9.5px] sm:text-[10px] font-semibold tracking-wide text-slate-400">Top Speed</div>
                <div className="font-mono-num tabular-nums text-xs sm:text-sm font-extrabold text-sky-200">
                  {summary.topSpeedKmh ?? 0} km/h
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Stack */}
        <div className="shrink-0 p-3 sm:p-4 flex flex-col gap-2 sm:gap-2.5">
          {isPaused ? (
            <button
              type="button"
              onClick={onResume}
              className="touch-manipulation flex min-h-[44px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] py-2 sm:py-2.5 font-display text-base sm:text-lg font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              <Play className="h-4.5 w-4.5 sm:h-5 sm:w-5 fill-slate-950" aria-hidden="true" />
              <span>Resume Run</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="touch-manipulation flex min-h-[44px] sm:min-h-[48px] w-full items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] py-2 sm:py-2.5 font-display text-base sm:text-lg font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              <RotateCcw className="h-4.5 w-4.5 sm:h-5 sm:w-5" aria-hidden="true" />
              <span>Play Again</span>
            </button>
          )}

          {!isPaused && (
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <button
                type="button"
                data-testid="gameover-shop"
                onClick={onOpenShop}
                className="touch-manipulation flex min-h-[40px] sm:min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-sky-400 hover:bg-sky-300 active:scale-[0.98] py-2 px-2 font-display text-[13px] sm:text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] transition-transform cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Shop ({coinsBank})</span>
              </button>
              <button
                type="button"
                data-testid="gameover-leaderboard"
                onClick={onOpenLeaderboard}
                className="touch-manipulation flex min-h-[40px] sm:min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-emerald-400 hover:bg-emerald-300 active:scale-[0.98] py-2 px-2 font-display text-[13px] sm:text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] transition-transform cursor-pointer whitespace-nowrap"
              >
                <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Leaderboard</span>
              </button>
            </div>
          )}

          {!isPaused && isOnlineSynced && (
            <div className="flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-emerald-300">
              <Cloud className="h-3 w-3" aria-hidden="true" />
              <span>Score &amp; coins synced online</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            {isPaused ? (
              <button
                type="button"
                onClick={onRestart}
                className="touch-manipulation flex min-h-[38px] sm:min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-white border border-white/15 transition-transform cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Restart</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="gameover-settings"
                onClick={onOpenSettings}
                className="touch-manipulation flex min-h-[38px] sm:min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-white border border-white/15 transition-transform cursor-pointer whitespace-nowrap"
              >
                <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Settings</span>
              </button>
            )}

            <button
              type="button"
              onClick={onTitle}
              className="touch-manipulation flex min-h-[38px] sm:min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-slate-800/80 hover:bg-slate-800 active:scale-[0.98] py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-slate-200 border border-white/10 transition-transform cursor-pointer whitespace-nowrap"
            >
              <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>Title Menu</span>
            </button>
          </div>

          {isPaused && (
            <button
              type="button"
              data-testid="pause-settings"
              onClick={onOpenSettings}
              className="touch-manipulation flex min-h-[38px] sm:min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl sm:rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-amber-200 border border-amber-400/35 transition-transform cursor-pointer whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>Settings (Music &amp; Display)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
