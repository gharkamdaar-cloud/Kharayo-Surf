import React from 'react';
import { CloudRain, LogIn, Play, Settings, ShoppingBag, Sun, Trophy, Volume2, VolumeX, Wind } from 'lucide-react';
import { getCharacterPowerProfile, SHOP_CHARACTERS, SHOP_LOCATIONS, WEATHER_LABELS } from '../game/rules';
import type { BiomeType, CharacterId, WeatherType } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import heroDesktopImg from '../assets/images/title_hero_desktop_1797696936402.jpg';
import heroMobileImg from '../assets/images/title_hero_mobile_1797696937440.jpg';
import heroDesktopWebp from '../assets/images/title_hero_desktop.webp';
import heroMobileWebp from '../assets/images/title_hero_mobile.webp';

interface TitleScreenProps {
  bestDistance: number;
  bestScore: number;
  coinsBank: number;
  diamondsBank: number;
  selectedCharacter: CharacterId;
  selectedLocation: BiomeType;
  weather: WeatherType;
  autoWeather: boolean;
  showControlHints: boolean;
  muted: boolean;
  playerName: string | null;
  playerPhotoUrl: string | null;
  playerRank: number | null;
  isGuest?: boolean;
  onStart: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onOpenLeaderboard: () => void;
  onOpenAccount: () => void;
  onToggleMute: () => void;
  onCycleWeather: () => void;
}

const PETALS = [
  { left: '10%', delay: '0s', duration: '7.4s', color: '#f9a8d4', size: 12 },
  { left: '28%', delay: '2.1s', duration: '8.2s', color: '#fbcfe8', size: 10 },
  { left: '72%', delay: '1.2s', duration: '7.8s', color: '#f472b6', size: 11 },
  { left: '89%', delay: '3.0s', duration: '8.5s', color: '#fda4af', size: 12 },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestDistance,
  bestScore,
  coinsBank,
  diamondsBank,
  selectedCharacter,
  selectedLocation,
  weather,
  autoWeather,
  showControlHints,
  muted,
  playerName,
  playerPhotoUrl,
  playerRank,
  isGuest = false,
  onStart,
  onOpenShop,
  onOpenSettings,
  onOpenLeaderboard,
  onOpenAccount,
  onToggleMute,
  onCycleWeather,
}) => {
  const charLabel = SHOP_CHARACTERS.find((c) => c.id === selectedCharacter)?.name ?? 'Luna Bunny';
  const charPower = getCharacterPowerProfile(selectedCharacter);
  const locMeta = SHOP_LOCATIONS.find((l) => l.id === selectedLocation);
  const locLabel = locMeta?.name ?? 'Pokhara';
  const countryUpper = (locMeta?.country ?? 'Nepal').toUpperCase();
  const weatherMeta = WEATHER_LABELS[weather];

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden pointer-events-none bg-[#0c2d4d]"
      data-testid="title-screen"
    >
      {/* Responsive Cover Key-Art Background (replaces live 3D scene while on Title Screen) */}
      <picture aria-hidden="true" className="pointer-events-none absolute inset-0 block h-full w-full">
        <source media="(min-width: 640px)" srcSet={heroDesktopWebp} type="image/webp" />
        <source media="(min-width: 640px)" srcSet={heroDesktopImg} type="image/jpeg" />
        <source srcSet={heroMobileWebp} type="image/webp" />
        <img
          src={heroMobileImg}
          alt=""
          decoding="sync"
          fetchPriority="high"
          className="h-full w-full object-cover object-[50%_40%] sm:object-[50%_38%] select-none"
        />
      </picture>

      {/* Subtle Top Gradient Scrim so HUD controls stay sharp over bright sky/clouds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[24%]"
        style={{
          background: 'linear-gradient(to bottom, rgba(2,6,23,0.48) 0%, rgba(2,6,23,0.16) 58%, rgba(2,6,23,0) 100%)',
        }}
      />

      {/* Subtle Bottom Horizon Gradient Scrim for Crisp Logo & Button Contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%]"
        style={{
          background: 'linear-gradient(to top, rgba(2,6,23,0.68) 0%, rgba(2,6,23,0.24) 56%, rgba(2,6,23,0) 100%)',
        }}
      />

      {/* Animated Drifting Himalayan Blossoms */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {PETALS.map((p, idx) => (
          <svg
            key={idx}
            viewBox="0 0 20 20"
            className="anim-ks-petal absolute -top-6"
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          >
            <path
              d="M10 2 C15 4 17 10 10 18 C3 10 5 4 10 2 Z"
              fill={p.color}
              stroke="#0f172a"
              strokeWidth="1.2"
              opacity="0.9"
            />
          </svg>
        ))}
      </div>

      {/* Top Navigation Bar */}
      <div className="relative flex flex-col gap-1.5 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-8 sm:pt-6">
        <div className="relative flex items-start justify-between gap-2">
          {/* Top Left Expedition HUD Deck: Coins + Auto Weather + Sign In + PWA Install */}
          <div className="flex flex-col items-start gap-1.5 min-w-0">
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-slate-950/80 border-2 border-slate-900 px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-[0_4px_0_#0f172a]">
              <div
                className="flex items-center gap-1 pr-2 border-r border-white/15 font-mono-num text-xs sm:text-base font-extrabold text-amber-300"
                aria-label={`Saved coins: ${coinsBank}`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true">
                  <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.4" />
                  <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#78350f" />
                </svg>
                <span data-testid="title-coins">{coinsBank}</span>
              </div>

              <div
                className="flex items-center gap-1 pr-2 border-r border-white/15 font-mono-num text-xs sm:text-base font-extrabold text-cyan-300"
                aria-label={`Saved diamonds: ${diamondsBank}`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true">
                  <path
                    d="M6 4h12l4 5.5L12 21 2 9.5 6 4z"
                    fill="#22d3ee"
                    stroke="#0f172a"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M2 9.5h20" fill="none" stroke="#0e7490" strokeWidth="1.2" />
                </svg>
                <span data-testid="title-diamonds">{diamondsBank}</span>
              </div>

              <button
                type="button"
                tabIndex={-1}
                data-testid="weather-toggle"
                aria-label={`Weather: ${weatherMeta.title}. Tap to change weather`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleWeather();
                }}
                className="pointer-events-auto touch-manipulation inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-white hover:text-amber-200 active:scale-95 transition-transform whitespace-nowrap"
              >
                {weather === 'sunny' ? (
                  <Sun className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                ) : weather === 'windy' ? (
                  <Wind className="h-3.5 w-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                ) : (
                  <CloudRain className="h-3.5 w-3.5 text-blue-300 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{autoWeather ? `Auto: ${weatherMeta.title}` : weatherMeta.title}</span>
                <span className="sm:hidden">{weatherMeta.title}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                tabIndex={-1}
                data-testid="title-account-btn"
                aria-label={
                  playerName
                    ? `Online profile: ${playerName}`
                    : isGuest
                    ? 'Playing as Guest. Sign in with Google'
                    : 'Sign in online'
                }
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenAccount();
                }}
                className="pointer-events-auto touch-manipulation inline-flex items-center gap-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 border-2 border-emerald-400/50 px-2.5 py-1 text-[11px] sm:text-xs font-bold text-white shadow-[0_3px_0_#0f172a] active:scale-95 transition-transform cursor-pointer max-w-[175px]"
              >
                {playerName ? (
                  <>
                    {playerPhotoUrl ? (
                      <img
                        src={playerPhotoUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-4.5 w-4.5 rounded-full object-cover shrink-0 border border-emerald-300"
                      />
                    ) : (
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{playerName.split(' ')[0]}</span>
                    {playerRank ? (
                      <span className="font-mono-num text-[10px] font-extrabold text-amber-300 shrink-0">
                        #{playerRank}
                      </span>
                    ) : null}
                  </>
                ) : isGuest ? (
                  <>
                    <LogIn className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">Guest · Sign In</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-3.5 w-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">Sign In</span>
                  </>
                )}
              </button>
              <PWAInstallButton />
            </div>
          </div>

          {/* Centered Desktop Nepali Prayer-Flag Garland (kept compact so hero art stays unobstructed) */}
          <div className="hidden sm:flex flex-col items-center absolute left-1/2 -translate-x-1/2 top-0 pointer-events-none">
            <svg
              viewBox="0 0 320 30"
              className="w-[260px] h-auto -mt-1 drop-shadow-[0_3px_5px_rgba(15,23,42,0.35)]"
              aria-hidden="true"
            >
              <path d="M4 4 Q160 18 316 4" fill="none" stroke="#1e293b" strokeWidth="2.2" />
              {[
                { x: 24, y: 7, c: '#2563eb', d: '0s' },
                { x: 56, y: 10, c: '#f8fafc', d: '0.2s' },
                { x: 88, y: 12, c: '#dc2626', d: '0.4s' },
                { x: 120, y: 13, c: '#16a34a', d: '0.15s' },
                { x: 152, y: 13.5, c: '#facc15', d: '0.35s' },
                { x: 184, y: 13, c: '#2563eb', d: '0.5s' },
                { x: 216, y: 12, c: '#f8fafc', d: '0.1s' },
                { x: 248, y: 10, c: '#dc2626', d: '0.3s' },
                { x: 280, y: 7, c: '#16a34a', d: '0.45s' },
              ].map((f, i) => (
                <rect
                  key={i}
                  x={f.x}
                  y={f.y}
                  width="18"
                  height="13"
                  rx="2"
                  fill={f.c}
                  stroke="#0f172a"
                  strokeWidth="1.4"
                  className="anim-ks-flag"
                  style={{ animationDelay: f.d }}
                />
              ))}
            </svg>
          </div>

          {/* Top Right Leaderboard, Settings & Mute Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              data-testid="open-leaderboard"
              aria-label="Open Global Leaderboard"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLeaderboard();
              }}
              className="pointer-events-auto touch-manipulation flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-slate-950/80 text-amber-300 border-2 border-amber-400/50 shadow-[0_4px_0_#0f172a] hover:bg-slate-900 active:scale-95 transition-transform cursor-pointer"
            >
              <Trophy className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="open-settings"
              aria-label="Open Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="pointer-events-auto touch-manipulation flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-slate-950/80 text-white border-2 border-white/20 shadow-[0_4px_0_#0f172a] hover:bg-slate-900 active:scale-95 transition-transform cursor-pointer"
            >
              <Settings className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="title-mute-toggle"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="pointer-events-auto touch-manipulation flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-slate-950/80 text-white border-2 border-white/20 shadow-[0_4px_0_#0f172a] hover:bg-slate-900 active:scale-95 transition-transform cursor-pointer"
            >
              {muted ? <VolumeX className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <Volume2 className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile-only centered prayer flags + compact hero medallion row below top controls */}
        <div className="flex sm:hidden flex-col items-center pointer-events-none">
          <svg
            viewBox="0 0 320 26"
            className="w-[210px] h-auto drop-shadow-[0_2px_4px_rgba(15,23,42,0.35)]"
            aria-hidden="true"
          >
            <path d="M4 3 Q160 15 316 3" fill="none" stroke="#1e293b" strokeWidth="2.2" />
            {[
              { x: 24, y: 6, c: '#2563eb' },
              { x: 56, y: 9, c: '#f8fafc' },
              { x: 88, y: 11, c: '#dc2626' },
              { x: 120, y: 11.5, c: '#16a34a' },
              { x: 152, y: 12, c: '#facc15' },
              { x: 184, y: 11.5, c: '#2563eb' },
              { x: 216, y: 11, c: '#f8fafc' },
              { x: 248, y: 9, c: '#dc2626' },
              { x: 280, y: 6, c: '#16a34a' },
            ].map((f, i) => (
              <rect key={i} x={f.x} y={f.y} width="18" height="12" rx="2" fill={f.c} stroke="#0f172a" strokeWidth="1.4" />
            ))}
          </svg>
        </div>
      </div>

      {/* Bottom Launch Console */}
      <div className="relative mt-auto flex flex-col items-center text-center px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] sm:px-8 sm:pb-5">
        <div className="relative flex items-center justify-center">
          <svg
            viewBox="0 0 520 228"
            className="w-[248px] sm:w-[325px] md:w-[355px] h-auto drop-shadow-[0_10px_20px_rgba(15,23,42,0.65)]"
            role="img"
            aria-label={`Kharayo Surf — World Tour ${countryUpper}`}
          >
            <defs>
              <linearGradient id="ksGoldTop" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fffbeb" />
                <stop offset="28%" stopColor="#fde047" />
                <stop offset="72%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <linearGradient id="ksGoldBig" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="24%" stopColor="#facc15" />
                <stop offset="68%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ea580c" />
              </linearGradient>
              <linearGradient id="ksTourGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef3c7" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <linearGradient id="ksNepalRed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#dc2626" />
                <stop offset="55%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </linearGradient>
            </defs>

            <g aria-hidden="true">
              <circle cx="86" cy="54" r="5" fill="#fde047" stroke="#0f172a" strokeWidth="2.5" className="anim-ks-twinkle" />
              <circle cx="432" cy="48" r="4.5" fill="#fb923c" stroke="#0f172a" strokeWidth="2.5" className="anim-ks-twinkle" style={{ animationDelay: '0.5s' }} />
              <path
                d="M446 92 L451 103 L462 108 L451 113 L446 124 L441 113 L430 108 L441 103 Z"
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="2.2"
                strokeLinejoin="round"
                className="anim-ks-twinkle"
                style={{ animationDelay: '0.25s' }}
              />
              <path
                d="M68 96 L72 104 L80 108 L72 112 L68 120 L64 112 L56 108 L64 104 Z"
                fill="#fef08a"
                stroke="#0f172a"
                strokeWidth="2"
                strokeLinejoin="round"
                className="anim-ks-twinkle"
                style={{ animationDelay: '0.85s' }}
              />
            </g>

            <g transform="translate(260, 62)">
              <g className="anim-ks-top">
                <text
                  x="0"
                  y="6"
                  textAnchor="middle"
                  className="font-display"
                  fontSize="60"
                  fontWeight="800"
                  letterSpacing="1.5"
                  fill="#0f172a"
                  stroke="#0f172a"
                  strokeWidth="13"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  KHARAYO
                </text>
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  className="font-display"
                  fontSize="60"
                  fontWeight="800"
                  letterSpacing="1.5"
                  fill="url(#ksGoldTop)"
                  stroke="#0f172a"
                  strokeWidth="10"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  KHARAYO
                </text>
                <text
                  x="0"
                  y="-2"
                  textAnchor="middle"
                  className="font-display"
                  fontSize="60"
                  fontWeight="800"
                  letterSpacing="1.5"
                  fill="none"
                  stroke="#fef9c3"
                  strokeWidth="1.2"
                  opacity="0.65"
                >
                  KHARAYO
                </text>
              </g>
            </g>

            <g transform="translate(260, 134)">
              <g className="anim-ks-surf">
                <text
                  x="0"
                  y="8"
                  textAnchor="middle"
                  className="font-display"
                  fontSize="82"
                  fontWeight="800"
                  letterSpacing="3"
                  fill="#0f172a"
                  stroke="#0f172a"
                  strokeWidth="16"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  SURF
                </text>
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  className="font-display"
                  fontSize="82"
                  fontWeight="800"
                  letterSpacing="3"
                  fill="url(#ksGoldBig)"
                  stroke="#0f172a"
                  strokeWidth="12"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  SURF
                </text>
                <text
                  x="0"
                  y="-2.5"
                  textAnchor="middle"
                  className="font-display"
                  fontSize="82"
                  fontWeight="800"
                  letterSpacing="3"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  opacity="0.55"
                >
                  SURF
                </text>
              </g>
            </g>

            <text
              x="260"
              y="162"
              textAnchor="middle"
              className="font-display"
              fontSize="16"
              fontWeight="800"
              letterSpacing="6.5"
              fill="url(#ksTourGold)"
              stroke="#0f172a"
              strokeWidth="5"
              strokeLinejoin="round"
              paintOrder="stroke fill"
            >
              WORLD TOUR
            </text>

            <g transform="translate(135, 169)">
              <g className="anim-ks-plaque">
                <rect x="0" y="4" width="250" height="49" rx="11" fill="#0f172a" />
                <rect
                  x="0"
                  y="0"
                  width="250"
                  height="49"
                  rx="11"
                  fill="url(#ksNepalRed)"
                  stroke="#0f172a"
                  strokeWidth="4"
                />
                <rect
                  x="5"
                  y="5"
                  width="240"
                  height="39"
                  rx="7.5"
                  fill="none"
                  stroke="#fef2f2"
                  strokeWidth="2.4"
                />
                <path d="M22 33 L32 17 L39 27 L45 19 L54 33 Z" fill="#fecaca" opacity="0.85" />
                <path d="M196 33 L206 17 L213 27 L219 19 L228 33 Z" fill="#fecaca" opacity="0.85" />
                <text
                  x="125"
                  y="34"
                  textAnchor="middle"
                  className="font-display"
                  fontSize={countryUpper.length > 6 ? '24' : '28'}
                  fontWeight="800"
                  letterSpacing={countryUpper.length > 6 ? '4' : '5.5'}
                  fill="#ffffff"
                  stroke="#450a0a"
                  strokeWidth="2.5"
                  paintOrder="stroke fill"
                >
                  {countryUpper}
                </text>
              </g>
            </g>
          </svg>
        </div>

        {/* Expedition Route & Best Record Strip */}
        <div
          className="mt-1 inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-xl bg-slate-950/75 border border-white/15 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-amber-100"
          data-testid="active-loadout"
        >
          <span>{charLabel}</span>
          <span className="text-white/40" aria-hidden="true">·</span>
          <span className="font-display font-extrabold text-[11px] sm:text-xs uppercase tracking-wider" style={{ color: charPower.accentHex }}>
            {charPower.powerName}
          </span>
          <span className="text-white/40" aria-hidden="true">·</span>
          <span className="text-sky-200">{locLabel}</span>
          {bestDistance > 0 && (
            <>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span className="font-mono-num text-amber-300">
                Best {bestDistance}m ({bestScore.toLocaleString()} pts)
              </span>
            </>
          )}
        </div>

        {/* Animated Primary PLAY & Shop Buttons */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="pointer-events-auto touch-manipulation cursor-pointer bg-transparent p-0 border-0 active:scale-95 transition-transform"
          >
            <span className="anim-ks-play relative overflow-hidden inline-flex items-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 px-8 py-3 sm:px-10 sm:py-3.5 font-display text-xl sm:text-2xl font-extrabold tracking-wide text-slate-950 border-[3px] border-slate-950 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="anim-ks-shine pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45"
              />
              <Play className="anim-ks-nudge h-6 w-6 fill-slate-950 stroke-slate-950 shrink-0" aria-hidden="true" />
              <span className="relative">PLAY</span>
            </span>
          </button>

          <button
            type="button"
            data-testid="open-shop"
            aria-label="Open Shop"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="pointer-events-auto touch-manipulation cursor-pointer bg-transparent p-0 border-0 active:scale-95 transition-transform"
          >
            <span className="anim-ks-shop relative overflow-hidden inline-flex items-center gap-2 rounded-2xl bg-sky-400 hover:bg-sky-300 px-5 py-3 sm:px-6 sm:py-3.5 font-display text-lg sm:text-xl font-extrabold tracking-wide text-slate-950 border-[3px] border-slate-950 shadow-[0_5px_0_#0f172a] whitespace-nowrap">
              <span
                aria-hidden="true"
                className="anim-ks-shine pointer-events-none absolute inset-y-0 left-0 w-9 bg-white/40"
                style={{ animationDelay: '0.9s' }}
              />
              <ShoppingBag className="anim-ks-bag h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="relative">Shop</span>
            </span>
          </button>
        </div>

        {/* Single-Line Control Hint */}
        {showControlHints && (
          <div className="mt-2.5" data-testid="control-hints">
            <p className="sm:hidden text-xs font-semibold text-white/95 hud-stroke-sm tracking-wide text-center">
              Slide to Steer · Tap to Jump · Double-Tap to Boost
            </p>
            <p className="hidden sm:block text-sm font-semibold text-white/95 hud-stroke-sm tracking-wide text-center">
              Drag or A / D to Steer · Tap / Space Jump · Double-Tap Boost
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
