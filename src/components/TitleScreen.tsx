import React from 'react';
import { Play, ShoppingBag, Volume2, VolumeX } from 'lucide-react';
import { SHOP_CHARACTERS, SHOP_LOCATIONS } from '../game/rules';
import type { BiomeType, CharacterId } from '../game/types';
import { AnimalPortrait } from './ShopModal';

interface TitleScreenProps {
  bestDistance: number;
  bestScore: number;
  coinsBank: number;
  selectedCharacter: CharacterId;
  selectedLocation: BiomeType;
  muted: boolean;
  onStart: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
}

const PETALS = [
  { left: '8%', delay: '0s', duration: '6.8s', color: '#f472b6', size: 14 },
  { left: '22%', delay: '1.6s', duration: '7.4s', color: '#fb7185', size: 12 },
  { left: '37%', delay: '0.8s', duration: '6.4s', color: '#fde047', size: 11 },
  { left: '64%', delay: '2.2s', duration: '7.8s', color: '#f9a8d4', size: 14 },
  { left: '79%', delay: '0.4s', duration: '6.9s', color: '#fb923c', size: 12 },
  { left: '91%', delay: '3.1s', duration: '7.2s', color: '#fda4af', size: 13 },
];

const CharacterStickerArt: React.FC<{ id: CharacterId }> = ({ id }) => (
  <div className="relative flex items-center justify-center w-14 h-14 sm:w-[68px] sm:h-[68px] rounded-full bg-sky-500 border-[3px] border-slate-950 shadow-[0_6px_14px_rgba(15,23,42,0.5)]">
    <div className="absolute inset-1 rounded-full border-2 border-dashed border-amber-300 pointer-events-none" />
    <AnimalPortrait id={id} className="relative w-10 h-10 sm:w-12 sm:h-12 drop-shadow" />
    <svg viewBox="0 0 24 24" className="absolute -top-1.5 -right-1.5 w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
      <path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="#fde047" stroke="#0f172a" strokeWidth="2" />
    </svg>
  </div>
);

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestDistance,
  bestScore,
  coinsBank,
  selectedCharacter,
  selectedLocation,
  muted,
  onStart,
  onOpenShop,
  onToggleMute,
}) => {
  const charLabel = SHOP_CHARACTERS.find((c) => c.id === selectedCharacter)?.name ?? 'Luna Bunny';
  const locLabel = SHOP_LOCATIONS.find((l) => l.id === selectedLocation)?.name ?? 'Phewa Lake';

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden pointer-events-none px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(0.9rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-6 sm:pb-6">
      {/* Animated Drifting Himalayan Blossoms & Golden Sparkles across Title Sky */}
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

      {/* Top Perimeter: Coin Bank, Centered Prayer Flags + Mascot Crest Medallion & Mute Toggle */}
      <div className="relative flex items-start justify-between gap-2">
        <div
          className="flex items-center gap-2 font-mono-num text-base sm:text-lg font-extrabold text-amber-300 hud-stroke-sm"
          aria-label={`Saved coins: ${coinsBank}`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 drop-shadow" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.4" />
            <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#78350f" />
          </svg>
          <span data-testid="title-coins">{coinsBank}</span>
        </div>

        {/* Centered Top Stack: Nepali Prayer-Flag Garland + Animated Mascot Medallion */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 320 34"
            className="w-[180px] sm:w-[290px] h-auto -mt-1 drop-shadow-[0_3px_5px_rgba(15,23,42,0.35)]"
            aria-hidden="true"
          >
            <path d="M4 4 Q160 20 316 4" fill="none" stroke="#1e293b" strokeWidth="2.2" />
            {[
              { x: 24, y: 8, c: '#2563eb', d: '0s' },
              { x: 56, y: 11, c: '#f8fafc', d: '0.2s' },
              { x: 88, y: 13, c: '#dc2626', d: '0.4s' },
              { x: 120, y: 14, c: '#16a34a', d: '0.15s' },
              { x: 152, y: 14.5, c: '#facc15', d: '0.35s' },
              { x: 184, y: 14, c: '#2563eb', d: '0.5s' },
              { x: 216, y: 13, c: '#f8fafc', d: '0.1s' },
              { x: 248, y: 11, c: '#dc2626', d: '0.3s' },
              { x: 280, y: 8, c: '#16a34a', d: '0.45s' },
            ].map((f, i) => (
              <rect
                key={i}
                x={f.x}
                y={f.y}
                width="20"
                height="15"
                rx="2"
                fill={f.c}
                stroke="#0f172a"
                strokeWidth="1.5"
                className="anim-ks-flag"
                style={{ animationDelay: f.d }}
              />
            ))}
          </svg>

          <button
            type="button"
            data-testid="title-hero-badge"
            aria-label={`Selected racer ${charLabel} — open shop`}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="pointer-events-auto touch-manipulation cursor-pointer mt-1 sm:mt-1.5 bg-transparent p-0 border-0 active:scale-95 transition-transform"
          >
            <div className="anim-ks-sticker">
              <CharacterStickerArt id={selectedCharacter} />
            </div>
          </button>
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="pointer-events-auto touch-manipulation flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900/75 text-white border border-white/20 shadow-md hover:bg-slate-900/90 active:scale-95 transition-transform"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Bottom-Anchored Centered Animated Title Lockup + Animated CTA Buttons */}
      <div className="relative mt-auto flex flex-col items-center text-center">
        <div className="relative flex items-center justify-center">
          <svg
            viewBox="0 0 520 228"
            className="w-[275px] sm:w-[375px] md:w-[405px] h-auto drop-shadow-[0_8px_18px_rgba(15,23,42,0.55)]"
            role="img"
            aria-label="Kharayo Surf — World Tour Nepal"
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

            {/* Animated Twinkling Sparkle Stars & Splatter */}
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

            {/* Animated Top Line: KHARAYO */}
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

            {/* Animated Big Sweeping Second Line: SURF */}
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

            {/* WORLD TOUR Ribbon Line */}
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

            {/* Animated Crimson Framed Plaque: NEPAL */}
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
                  fontSize="28"
                  fontWeight="800"
                  letterSpacing="5.5"
                  fill="#ffffff"
                  stroke="#450a0a"
                  strokeWidth="2.5"
                  paintOrder="stroke fill"
                >
                  NEPAL
                </text>
              </g>
            </g>
          </svg>
        </div>

        {/* Active Hero & Region + Optional Best Run */}
        <p
          className="mt-1 text-xs sm:text-sm font-bold text-amber-100 hud-stroke-sm"
          data-testid="active-loadout"
        >
          {charLabel} · {locLabel}
          {bestDistance > 0 && (
            <span className="font-mono-num text-white/95">
              {' '}· Best {bestDistance}m ({bestScore.toLocaleString()} pts)
            </span>
          )}
        </p>

        {/* Animated Primary PLAY & Shop Buttons */}
        <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="pointer-events-auto touch-manipulation cursor-pointer bg-transparent p-0 border-0 active:scale-95 transition-transform"
          >
            <span className="anim-ks-play relative overflow-hidden inline-flex items-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 px-8 py-3 sm:px-10 sm:py-3.5 font-display text-xl sm:text-2xl font-extrabold tracking-wide text-slate-950 border-[3px] border-slate-950">
              <span
                aria-hidden="true"
                className="anim-ks-shine pointer-events-none absolute inset-y-0 left-0 w-10 bg-white/45"
              />
              <Play className="anim-ks-nudge h-6 w-6 fill-slate-950 stroke-slate-950" aria-hidden="true" />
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
            <span className="anim-ks-shop relative overflow-hidden inline-flex items-center gap-2 rounded-2xl bg-sky-400 hover:bg-sky-300 px-5 py-3 sm:px-6 sm:py-3.5 font-display text-lg sm:text-xl font-extrabold tracking-wide text-slate-950 border-[3px] border-slate-950 shadow-[0_5px_0_#0f172a]">
              <span
                aria-hidden="true"
                className="anim-ks-shine pointer-events-none absolute inset-y-0 left-0 w-9 bg-white/40"
                style={{ animationDelay: '0.9s' }}
              />
              <ShoppingBag className="anim-ks-bag h-5 w-5" aria-hidden="true" />
              <span className="relative">Shop</span>
            </span>
          </button>
        </div>

        {/* Single-Line Flat Control Hint in Bottom Safe Margin */}
        <div className="mt-2.5">
          <p className="sm:hidden text-xs font-semibold text-white/95 hud-stroke-sm tracking-wide text-center">
            Slide Finger to Steer · Swipe Up or Tap JUMP
          </p>
          <p className="hidden sm:block text-sm font-semibold text-white/95 hud-stroke-sm tracking-wide text-center">
            Drag or A / D to Steer · Tap or Space to Jump · P to Pause
          </p>
        </div>
      </div>
    </div>
  );
};
