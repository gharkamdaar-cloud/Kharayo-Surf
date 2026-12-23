import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Clock,
  Compass,
  Gem,
  LifeBuoy,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { CHARACTER_IMAGES } from '../game/characterImages';
import { LOCATION_IMAGES } from '../game/locationImages';
import {
  DIAMOND_SHOP_PACKS,
  formatNpr,
  getBiomeGameplayProfile,
  getCharacterPowerProfile,
  SHOP_CHARACTERS,
  SHOP_LOCATIONS,
  SHOP_TUBES,
} from '../game/rules';
import type {
  BiomeType,
  CharacterId,
  DiamondPackItem,
  PaymentOrderRecord,
  PlayerProgress,
  TubeId,
} from '../game/types';

interface ShopModalProps {
  open: boolean;
  progress: PlayerProgress;
  isSignedIn: boolean;
  isAdmin: boolean;
  orders: PaymentOrderRecord[];
  ordersLoading: boolean;
  onClose: () => void;
  onSelectCharacter: (characterId: CharacterId) => void;
  onSelectTube: (tubeId: TubeId) => void;
  onSelectLocation: (locationId: BiomeType, currency?: 'coins' | 'diamonds') => void;
  onOpenDiamondCheckout: (pack: DiamondPackItem) => void;
  onRefreshOrders: () => void;
  onReviewOrder: (order: PaymentOrderRecord, decision: 'approved' | 'rejected') => Promise<void>;
}

const CoinIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4 shrink-0' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.4" />
    <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#78350f" />
  </svg>
);

const DiamondGemSvg: React.FC<{ className?: string; variant?: 'single' | 'pouch' | 'bag' | 'chest' | 'vault' }> = ({
  className = 'h-4 w-4 shrink-0',
  variant = 'single',
}) => {
  if (variant === 'single') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M6 4h12l4 5.5L12 21 2 9.5 6 4z"
          fill="#22d3ee"
          stroke="#0f172a"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path d="M6 4l3 5.5L12 21 15 9.5 18 4" fill="none" stroke="#cffafe" strokeWidth="1.2" opacity="0.85" />
        <path d="M2 9.5h20" fill="none" stroke="#0e7490" strokeWidth="1.2" />
        <path d="M9 9.5L12 4l3 5.5" fill="#a5f3fc" opacity="0.7" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`gemGlow-${variant}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={variant === 'vault' ? '#c084fc' : '#22d3ee'} stopOpacity="0.48" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`gemMain-${variant}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ecfeff" />
          <stop offset="35%" stopColor={variant === 'vault' ? '#c084fc' : variant === 'chest' ? '#818cf8' : '#22d3ee'} />
          <stop offset="100%" stopColor={variant === 'vault' ? '#6d28d9' : variant === 'chest' ? '#4338ca' : '#0284c7'} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="34" r="28" fill={`url(#gemGlow-${variant})`} />
      {(variant === 'bag' || variant === 'chest' || variant === 'vault') && (
        <g transform="translate(8, 20) rotate(-18 12 12) scale(0.85)">
          <path d="M5 3h14l4 6-11 13L1 9l4-6z" fill="#38bdf8" stroke="#0f172a" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M1 9h22" stroke="#e0f2fe" strokeWidth="1.4" />
        </g>
      )}
      {(variant === 'chest' || variant === 'vault') && (
        <g transform="translate(36, 18) rotate(16 12 12) scale(0.85)">
          <path d="M5 3h14l4 6-11 13L1 9l4-6z" fill="#a78bfa" stroke="#0f172a" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M1 9h22" stroke="#f3e8ff" strokeWidth="1.4" />
        </g>
      )}
      <g transform="translate(11, 13) scale(1.75)">
        <path
          d="M6 4h12l4 5.5L12 21 2 9.5 6 4z"
          fill={`url(#gemMain-${variant})`}
          stroke="#0f172a"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M6 4l3 5.5L12 21 15 9.5 18 4" fill="none" stroke="#ffffff" strokeWidth="0.95" opacity="0.8" />
        <path d="M2 9.5h20" fill="none" stroke="#0f172a" strokeWidth="0.8" opacity="0.45" />
        <path d="M9 9.5L12 4l3 5.5Z" fill="#ffffff" opacity="0.65" />
      </g>
      {variant === 'vault' && (
        <path d="M32 4l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" fill="#fef08a" stroke="#0f172a" strokeWidth="1.5" strokeLinejoin="round" />
      )}
    </svg>
  );
};

const AnimalFallbackAvatar: React.FC<{ id: CharacterId; className: string }> = ({ id, className }) => {
  const charMeta = SHOP_CHARACTERS.find((c) => c.id === id);
  return (
    <div
      className={`flex items-center justify-center font-display font-extrabold text-white ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 30%, ${charMeta?.accent ?? '#38bdf8'}aa, #0f172a 90%)`,
      }}
      aria-hidden="true"
    >
      {(charMeta?.name ?? id).charAt(0).toUpperCase()}
    </div>
  );
};

export const AnimalPortrait: React.FC<{
  id: CharacterId;
  name?: string;
  className?: string;
}> = ({ id, name, className = 'h-full w-full' }) => {
  const [failedId, setFailedId] = useState<CharacterId | null>(null);
  const src = CHARACTER_IMAGES[id];
  const label = name ?? SHOP_CHARACTERS.find((c) => c.id === id)?.name ?? id;

  if (!src || failedId === id) {
    return <AnimalFallbackAvatar id={id} className={className} />;
  }

  return (
    <img
      src={src}
      alt={label}
      loading="eager"
      decoding="async"
      fetchPriority="high"
      referrerPolicy="no-referrer"
      onError={() => setFailedId(id)}
      className={`block object-cover object-top select-none ${className}`}
    />
  );
};

export const LocationEmblem: React.FC<{
  id: BiomeType;
  name?: string;
  className?: string;
}> = ({ id, name, className = 'h-full w-full object-cover' }) => (
  <img
    src={LOCATION_IMAGES[id]}
    alt={name ?? id}
    loading="eager"
    decoding="async"
    fetchPriority="high"
    className={className}
  />
);

const TubePreviewSvg: React.FC<{ id: TubeId; className?: string }> = ({ id, className = 'h-16 w-16' }) => {
  const uid = React.useId().replace(/:/g, '');
  const palette: Record<TubeId, { c0: string; c1: string; c2: string; rim: string; hole: string; accent: string }> = {
    classic: { c0: '#7dd3fc', c1: '#0ea5e9', c2: '#0369a1', rim: '#f8fafc', hole: '#0b3957', accent: '#ef4444' },
    lotus: { c0: '#fdf2f8', c1: '#ec4899', c2: '#9d174d', rim: '#fde68a', hole: '#831843', accent: '#fde047' },
    tiger: { c0: '#fed7aa', c1: '#f97316', c2: '#9a3412', rim: '#fdba74', hole: '#431407', accent: '#18181b' },
    rainbow: { c0: '#fbcfe8', c1: '#f472b6', c2: '#db2777', rim: '#fbbf24', hole: '#78350f', accent: '#38bdf8' },
    glacier: { c0: '#ecfeff', c1: '#06b6d4', c2: '#0c4a6e', rim: '#e0f2fe', hole: '#082f49', accent: '#67e8f9' },
    dragon: { c0: '#fef08a', c1: '#eab308', c2: '#7f1d1d', rim: '#fef08a', hole: '#450a0a', accent: '#dc2626' },
    racing: { c0: '#475569', c1: '#1e293b', c2: '#020617', rim: '#ef4444', hole: '#090f1a', accent: '#38bdf8' },
    galaxy: { c0: '#a78bfa', c1: '#6d28d9', c2: '#0e7490', rim: '#22d3ee', hole: '#1e1b4b', accent: '#f0abfc' },
  };
  const p = palette[id];
  const gradId = `tube-grad-${id}-${uid}`;
  const glowId = `tube-glow-${id}-${uid}`;

  return (
    <svg viewBox="0 0 84 84" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor={p.c0} />
          <stop offset="55%" stopColor={p.c1} />
          <stop offset="100%" stopColor={p.c2} />
        </radialGradient>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="65%" stopColor={id === 'galaxy' ? '#c084fc' : id === 'glacier' ? '#67e8f9' : '#facc15'} stopOpacity="0.48" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {(id === 'glacier' || id === 'dragon' || id === 'galaxy') && (
        <circle cx="42" cy="42" r="40" fill={`url(#${glowId})`} />
      )}

      {/* Outer Under-Layers */}
      {id === 'lotus' && (
        <g>
          <circle cx="42" cy="43" r="35" fill="#15803d" stroke="#052e16" strokeWidth="1.8" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse key={`lo-${deg}`} cx="42" cy="11" rx="7.5" ry="12" fill="#ec4899" stroke="#831843" strokeWidth="1.3" transform={`rotate(${deg} 42 42)`} />
          ))}
          {[30, 90, 150, 210, 270, 330].map((deg) => (
            <ellipse key={`li-${deg}`} cx="42" cy="15" rx="5.5" ry="9" fill="#fce7f3" stroke="#be185d" strokeWidth="1.1" transform={`rotate(${deg} 42 42)`} />
          ))}
        </g>
      )}
      {id === 'dragon' && (
        <g>
          {/* Multi-blade wings */}
          <polygon points="2,28 19,40 12,56" fill="#facc15" stroke="#450a0a" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="5,39 20,45 14,61" fill="#dc2626" stroke="#450a0a" strokeWidth="1.4" strokeLinejoin="round" />
          <polygon points="82,28 65,40 72,56" fill="#facc15" stroke="#450a0a" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="79,39 64,45 70,61" fill="#dc2626" stroke="#450a0a" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Curved gold horns */}
          <path d="M29 14 Q23 5 29 3" fill="none" stroke="#fef08a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M55 14 Q61 5 55 3" fill="none" stroke="#fef08a" strokeWidth="3.2" strokeLinecap="round" />
          {/* Rear crimson spines */}
          <polygon points="36,79 42,67 48,79" fill="#dc2626" stroke="#450a0a" strokeWidth="1.2" />
        </g>
      )}
      {id === 'glacier' && (
        <g>
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg, idx) => (
            <polygon
              key={deg}
              points={idx % 2 === 0 ? '42,3 47,18 37,18' : '42,9 46,19 38,19'}
              fill={idx % 2 === 0 ? '#a5f3fc' : '#0284c7'}
              stroke="#082f49"
              strokeWidth="1.2"
              transform={`rotate(${deg} 42 42)`}
            />
          ))}
        </g>
      )}
      {id === 'tiger' && (
        <g>
          <circle cx="24" cy="18" r="7" fill="#f97316" stroke="#18181b" strokeWidth="2" />
          <circle cx="24" cy="18" r="3.5" fill="#ffedd5" />
          <circle cx="60" cy="18" r="7" fill="#f97316" stroke="#18181b" strokeWidth="2" />
          <circle cx="60" cy="18" r="3.5" fill="#ffedd5" />
          <path d="M46 69 Q60 77 56 64" fill="none" stroke="#f97316" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="56" cy="64" r="2.8" fill="#18181b" />
        </g>
      )}
      {id === 'galaxy' && (
        <g>
          <ellipse cx="42" cy="42" rx="39" ry="18" fill="none" stroke="#38bdf8" strokeWidth="3.5" opacity="0.55" transform="rotate(-18 42 42)" />
          <circle cx="42" cy="42" r="35" fill="none" stroke="#22d3ee" strokeWidth="2" strokeDasharray="5 4" opacity="0.9" />
          <polygon points="15,60 22,55 24,69" fill="#9333ea" stroke="#22d3ee" strokeWidth="1" />
          <polygon points="69,60 62,55 60,69" fill="#9333ea" stroke="#22d3ee" strokeWidth="1" />
        </g>
      )}

      {/* Main Inflatable Tube Torus Body */}
      <circle cx="42" cy="42" r="28" fill={`url(#${gradId})`} stroke="#0f172a" strokeWidth="3" />
      {id === 'rainbow' && (
        <circle cx="42" cy="42" r="27" fill="none" stroke="#fbbf24" strokeWidth="4" strokeDasharray="11 2" opacity="0.9" />
      )}
      {/* Chamber seam ticks */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line
          key={`seam-${deg}`}
          x1="42"
          y1="15"
          x2="42"
          y2="20"
          stroke="#0f172a"
          strokeWidth="1.2"
          opacity="0.32"
          transform={`rotate(${deg} 42 42)`}
        />
      ))}
      <circle
        cx="42"
        cy="42"
        r="21"
        fill="none"
        stroke={p.rim}
        strokeWidth={id === 'racing' ? '4.2' : '3'}
        strokeDasharray={id === 'racing' ? '5 4' : id === 'classic' ? '14 8' : undefined}
        opacity={id === 'lotus' || id === 'glacier' ? 0.92 : 0.85}
      />

      {/* Tube-Specific Surface Artwork */}
      {id === 'classic' && (
        <g>
          <circle cx="42" cy="18" r="4.5" fill="#d97706" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="42" cy="18" r="2.8" fill="#f8fafc" />
          <polygon points="42,15.6 43.2,18.2 40.8,18.2" fill="#ef4444" />
        </g>
      )}
      {id === 'lotus' && (
        <g fill="#fde047">
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <circle key={`st-${deg}`} cx="42" cy="27" r="1.4" transform={`rotate(${deg} 42 42)`} />
          ))}
        </g>
      )}
      {id === 'tiger' && (
        <g stroke="#18181b" strokeWidth="3.2" strokeLinecap="round">
          <path d="M18 30 L28 34" />
          <path d="M16 46 L26 44" />
          <path d="M66 30 L56 34" />
          <path d="M68 46 L58 44" />
          <path d="M42 62 L42 69" />
          <ellipse cx="42" cy="16" rx="4" ry="2.6" fill="#fb7185" stroke="none" />
        </g>
      )}
      {id === 'rainbow' && (
        <g>
          {[
            [26, 24, '#38bdf8', 25],
            [42, 18, '#fde047', 110],
            [58, 28, '#4ade80', 48],
            [61, 46, '#ffffff', 142],
            [50, 60, '#c084fc', 16],
            [30, 60, '#fb923c', 74],
            [21, 44, '#67e8f9', 156],
          ].map(([cx, cy, fill, rot], i) => (
            <rect
              key={i}
              x={Number(cx) - 4.2}
              y={Number(cy) - 1.9}
              width="8.4"
              height="3.8"
              rx="1.9"
              fill={String(fill)}
              stroke="#0f172a"
              strokeWidth="0.6"
              transform={`rotate(${rot} ${cx} ${cy})`}
            />
          ))}
          <circle cx="57" cy="60" r="4.8" fill="#e11d48" stroke="#0f172a" strokeWidth="1.2" />
          <path d="M57 55 Q60 50 64 51" fill="none" stroke="#16a34a" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {id === 'dragon' && (
        <g>
          <path d="M22 36 Q28 24 42 22 Q56 24 62 36" fill="none" stroke="#fef08a" strokeWidth="2" strokeDasharray="3 3" />
          <circle cx="34" cy="18" r="2.2" fill="#fef08a" stroke="#450a0a" strokeWidth="0.8" />
          <circle cx="50" cy="18" r="2.2" fill="#fef08a" stroke="#450a0a" strokeWidth="0.8" />
        </g>
      )}
      {id === 'racing' && (
        <g>
          <rect x="20" y="61" width="44" height="7" rx="2" fill="#ef4444" stroke="#0f172a" strokeWidth="1.6" />
          <rect x="22" y="13" width="40" height="4" rx="1.5" fill="#0f172a" stroke="#ef4444" strokeWidth="1" />
          <circle cx="31" cy="70" r="3.8" fill="#0f172a" stroke="#ef4444" strokeWidth="1.4" />
          <circle cx="31" cy="70" r="2" fill="#38bdf8" />
          <circle cx="53" cy="70" r="3.8" fill="#0f172a" stroke="#ef4444" strokeWidth="1.4" />
          <circle cx="53" cy="70" r="2" fill="#38bdf8" />
        </g>
      )}
      {id === 'galaxy' && (
        <g>
          <circle cx="23" cy="26" r="2.2" fill="#f0abfc" />
          <circle cx="60" cy="26" r="2" fill="#67e8f9" />
          <circle cx="56" cy="58" r="2.4" fill="#fef08a" />
          <circle cx="24" cy="54" r="1.9" fill="#ffffff" />
          <path d="M29 19 L30.5 22 L33.5 23 L30.5 24 L29 27 L27.5 24 L24.5 23 L27.5 22 Z" fill="#ffffff" />
        </g>
      )}

      {/* Cockpit Seat Hole & Glossy Specular Highlight */}
      <circle cx="42" cy="42" r="13.5" fill={p.hole} stroke="#0f172a" strokeWidth="2.6" />
      <circle cx="42" cy="42" r="10.2" fill="none" stroke={p.accent} strokeWidth="1.3" opacity="0.55" />
      <path d="M24 29 A21 21 0 0 1 39 19" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" opacity="0.72" />
      {/* Side Grab Handles */}
      <rect x="12" y="37" width="4.5" height="10" rx="2" fill={p.accent} stroke="#0f172a" strokeWidth="1.1" />
      <rect x="67.5" y="37" width="4.5" height="10" rx="2" fill={p.accent} stroke="#0f172a" strokeWidth="1.1" />
    </svg>
  );
};

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  progress,
  isSignedIn,
  isAdmin,
  orders,
  ordersLoading,
  onClose,
  onSelectCharacter,
  onSelectTube,
  onSelectLocation,
  onOpenDiamondCheckout,
  onRefreshOrders,
  onReviewOrder,
}) => {
  const [tab, setTab] = useState<'characters' | 'tubes' | 'locations' | 'diamonds'>('characters');
  const [showOrders, setShowOrders] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const activeChar = useMemo(
    () => SHOP_CHARACTERS.find((c) => c.id === progress.selectedCharacter) ?? SHOP_CHARACTERS[0],
    [progress.selectedCharacter]
  );
  const activeCharPower = useMemo(
    () => getCharacterPowerProfile(activeChar.id),
    [activeChar.id]
  );
  const activeTube = useMemo(
    () => SHOP_TUBES.find((t) => t.id === progress.selectedTube) ?? SHOP_TUBES[0],
    [progress.selectedTube]
  );
  const activeLoc = useMemo(
    () => SHOP_LOCATIONS.find((l) => l.id === progress.selectedLocation) ?? SHOP_LOCATIONS[0],
    [progress.selectedLocation]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-heading"
        className="flex w-full max-w-4xl max-h-[90dvh] flex-col overflow-hidden rounded-[28px] bg-[#0f172a] border-[3px] border-amber-400 text-white shadow-[0_24px_64px_rgba(2,6,23,0.85)]"
      >
        {/* Expedition Market Header with Himalayan Skyline */}
        <div
          className="relative shrink-0 overflow-hidden border-b border-white/10 px-4 pt-3.5 pb-4 sm:px-6 sm:pt-5 sm:pb-6"
          style={{
            background: 'linear-gradient(135deg, #172554 0%, #1e293b 55%, #312e81 100%)',
          }}
        >
          {/* Decorative Mountain Silhouette Trim */}
          <svg
            viewBox="0 0 800 54"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-7 w-full opacity-35"
            aria-hidden="true"
          >
            <path
              d="M0 54 L0 36 L85 16 L160 38 L255 8 L345 34 L435 12 L520 35 L615 6 L710 30 L800 18 L800 54 Z"
              fill="#0f172a"
            />
          </svg>

          <div className="relative flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]">
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 id="shop-heading" className="font-display text-base sm:text-2xl font-extrabold tracking-tight leading-tight text-white whitespace-nowrap">
                  <span className="sm:hidden">Market</span>
                  <span className="hidden sm:inline">World Tour Market</span>
                </h2>
                <p className="mt-0.5 hidden sm:block text-xs font-medium text-sky-200/90 truncate">
                  Unlock racers, global tracks &amp; diamond packs
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div
                className="flex items-center gap-1.5 rounded-xl bg-slate-950/85 px-2.5 sm:px-3 py-1.5 sm:py-2 border border-amber-400/50"
                aria-label={`Coins balance: ${progress.coinsBank}`}
              >
                <CoinIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" />
                <span data-testid="shop-coins" className="font-mono-num text-xs sm:text-base font-extrabold text-amber-300">
                  {progress.coinsBank}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setTab('diamonds')}
                title="Open Diamond Shop"
                aria-label={`Diamonds balance: ${progress.diamondsBank}. Open Diamond Shop`}
                className="touch-manipulation flex items-center gap-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-900 px-2.5 sm:px-3 py-1.5 sm:py-2 border border-cyan-400/55 active:scale-95 transition-transform"
              >
                <DiamondGemSvg className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" />
                <span data-testid="shop-diamonds" className="font-mono-num text-xs sm:text-base font-extrabold text-cyan-300">
                  {progress.diamondsBank}
                </span>
              </button>

              <button
                type="button"
                aria-label="Close Shop"
                onClick={onClose}
                className="touch-manipulation flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-slate-900/90 hover:bg-slate-800 active:scale-95 text-slate-200 border border-white/20 transition-transform"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Active Loadout Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 bg-slate-900/90 border-b border-white/10 px-4 py-2.5 sm:px-6 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border-2 border-sky-400/70 bg-slate-950 shadow-sm">
              <AnimalPortrait id={activeChar.id} name={activeChar.name} className="h-full w-full" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
                Active Racer
              </span>
              <span className="font-display font-bold text-white truncate block">
                {activeChar.name}{' '}
                <span className="text-[11px] font-extrabold uppercase tracking-wide" style={{ color: activeCharPower.accentHex }}>
                  · {activeCharPower.powerName}
                </span>
              </span>
            </div>
          </div>

          <div className="hidden sm:block h-6 w-px bg-white/10" aria-hidden="true" />

          <div className="flex items-center gap-2 min-w-0">
            <div className="h-9 w-9 shrink-0 rounded-full border border-white/25 bg-slate-950 flex items-center justify-center shadow-sm">
              <TubePreviewSvg id={activeTube.id} className="h-8 w-8" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
                Active Tube
              </span>
              <span className="font-display font-bold text-white truncate block" style={{ color: activeTube.accent }}>
                {activeTube.name}
              </span>
            </div>
          </div>

          <div className="hidden sm:block h-6 w-px bg-white/10" aria-hidden="true" />

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-12 shrink-0 overflow-hidden rounded-lg border border-white/25 bg-slate-950 shadow-sm">
              <LocationEmblem id={activeLoc.id} name={activeLoc.name} />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none">
                Start Route
              </span>
              <span className="font-display font-bold text-amber-200 truncate block">
                {activeLoc.country} · {activeLoc.name}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Category Tabs */}
        <div role="tablist" aria-label="Shop Categories" className="grid shrink-0 grid-cols-4 gap-1 sm:gap-2 px-3 pt-3 sm:px-6">
          <button
            type="button"
            role="tab"
            data-testid="shop-tab-characters"
            aria-selected={tab === 'characters'}
            onClick={() => setTab('characters')}
            className={`touch-manipulation flex items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl py-2.5 px-0.5 sm:px-2.5 font-display text-[10px] sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
              tab === 'characters'
                ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            <Users className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Racers <span className="hidden md:inline font-mono-num">({progress.unlockedCharacters.length}/{SHOP_CHARACTERS.length})</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-tubes"
            aria-selected={tab === 'tubes'}
            onClick={() => setTab('tubes')}
            className={`touch-manipulation flex items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl py-2.5 px-0.5 sm:px-2.5 font-display text-[10px] sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
              tab === 'tubes'
                ? 'bg-pink-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-pink-200 hover:bg-slate-800 border border-pink-400/25'
            }`}
          >
            <LifeBuoy className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Tubes <span className="hidden md:inline font-mono-num">({progress.unlockedTubes.length}/{SHOP_TUBES.length})</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-locations"
            aria-selected={tab === 'locations'}
            onClick={() => setTab('locations')}
            className={`touch-manipulation flex items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl py-2.5 px-0.5 sm:px-2.5 font-display text-[10px] sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
              tab === 'locations'
                ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            <Compass className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Routes <span className="hidden md:inline font-mono-num">({progress.unlockedLocations.length}/{SHOP_LOCATIONS.length})</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-diamonds"
            aria-selected={tab === 'diamonds'}
            onClick={() => setTab('diamonds')}
            className={`touch-manipulation flex items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl py-2.5 px-0.5 sm:px-2.5 font-display text-[10px] sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
              tab === 'diamonds'
                ? 'bg-cyan-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-cyan-200 hover:bg-slate-800 border border-cyan-500/25'
            }`}
          >
            <Gem className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
            <span>Diamonds</span>
          </button>
        </div>

        {/* Scrollable Showcase Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {tab === 'characters' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {SHOP_CHARACTERS.map((char) => {
                const unlocked = progress.unlockedCharacters.includes(char.id);
                const equipped = progress.selectedCharacter === char.id;
                const affordable = progress.coinsBank >= char.cost;
                const power = getCharacterPowerProfile(char.id);

                return (
                  <div
                    key={char.id}
                    data-testid={`shop-char-${char.id}`}
                    className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl p-3.5 border-2 transition-colors ${
                      equipped
                        ? 'bg-[#172554] border-sky-400 shadow-[0_4px_0_#0c4a6e]'
                        : 'bg-[#162235] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 h-1"
                      style={{ backgroundColor: char.accent }}
                      aria-hidden="true"
                    />

                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-[74px] w-[74px] sm:h-[86px] sm:w-[86px] shrink-0 overflow-hidden rounded-2xl border-2 border-slate-950 bg-slate-950 shadow-[0_4px_12px_rgba(2,6,23,0.45)]"
                        style={{
                          boxShadow: `0 0 0 2px ${char.accent}66, 0 4px 12px rgba(2,6,23,0.45)`,
                        }}
                      >
                        <AnimalPortrait id={char.id} name={char.name} className="h-full w-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-base font-extrabold text-white leading-tight truncate">
                          {char.name}
                        </div>
                        <div className="mt-0.5 text-[11px] sm:text-xs text-slate-300 leading-snug">
                          {char.subtitle}
                        </div>
                        <div
                          data-testid={`char-power-${char.id}`}
                          className="mt-1.5 text-[10px] font-display font-extrabold uppercase tracking-[0.12em] leading-none"
                          style={{ color: power.accentHex }}
                        >
                          {power.powerName}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-sky-100/90 leading-snug">
                          {power.summary}
                        </div>
                      </div>
                    </div>

                    {equipped ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-sky-300 whitespace-nowrap">
                        <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                        Equipped
                      </span>
                    ) : unlocked ? (
                      <button
                        type="button"
                        aria-label={`Equip ${char.name}`}
                        onClick={() => onSelectCharacter(char.id)}
                        className="touch-manipulation shrink-0 min-h-[40px] rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-95 px-3.5 py-2 text-xs font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] whitespace-nowrap transition-transform"
                      >
                        Equip
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!affordable}
                        aria-label={
                          affordable
                            ? `Unlock ${char.name} for ${char.cost} coins`
                            : `${char.name} requires ${char.cost} coins`
                        }
                        onClick={() => onSelectCharacter(char.id)}
                        className={`touch-manipulation shrink-0 min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold border-2 whitespace-nowrap transition-transform ${
                          affordable
                            ? 'bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                            : 'bg-slate-800/90 text-slate-400 border-slate-700 cursor-not-allowed'
                        }`}
                      >
                        {!affordable && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span className="font-mono-num">{affordable ? `Buy ${char.cost}` : `${char.cost}`}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : tab === 'tubes' ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-0.5">
                <span>
                  Starter tubes use <strong className="text-amber-300">Coins</strong> · Premium detailed tubes unlock with{' '}
                  <strong className="text-cyan-300">Diamonds</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => setTab('diamonds')}
                  className="touch-manipulation inline-flex items-center gap-1 font-display font-bold text-cyan-300 hover:text-cyan-200 transition-colors"
                >
                  <span>Need diamonds? Open Shop</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {SHOP_TUBES.map((tube) => {
                  const unlocked = progress.unlockedTubes.includes(tube.id);
                  const equipped = progress.selectedTube === tube.id;
                  const isDiamondTube = tube.diamondCost > 0;
                  const affordable = isDiamondTube
                    ? progress.diamondsBank >= tube.diamondCost
                    : progress.coinsBank >= tube.cost;

                  return (
                    <div
                      key={tube.id}
                      data-testid={`shop-tube-${tube.id}`}
                      className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl p-3.5 border-2 transition-colors ${
                        equipped
                          ? 'bg-[#172554] border-pink-400 shadow-[0_4px_0_#831843]'
                          : isDiamondTube
                          ? 'bg-[#142038] border-cyan-500/35 hover:border-cyan-400/60'
                          : 'bg-[#162235] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
                        style={{
                          background: `linear-gradient(90deg, ${tube.accent}, ${tube.secondaryAccent})`,
                        }}
                        aria-hidden="true"
                      />

                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-[78px] w-[78px] sm:h-[88px] sm:w-[88px] shrink-0 flex items-center justify-center rounded-2xl border-2 border-slate-950 bg-slate-950/90 shadow-md"
                          style={{
                            boxShadow: isDiamondTube
                              ? `0 0 0 2px ${tube.accent}77, 0 0 18px ${tube.accent}28`
                              : `0 0 0 2px ${tube.accent}55`,
                          }}
                        >
                          <TubePreviewSvg id={tube.id} className="h-[72px] w-[72px] sm:h-[80px] sm:w-[80px]" />
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`text-[10px] font-display font-extrabold uppercase tracking-[0.14em] leading-none mb-1 ${
                              isDiamondTube ? 'text-cyan-300' : tube.tier === 'starter' ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {isDiamondTube ? 'Diamond Edition' : tube.tier === 'starter' ? 'Starter' : 'Classic'}
                          </div>
                          <div className="font-display text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                            {tube.name}
                          </div>
                          <div className="mt-0.5 text-[11px] sm:text-xs text-slate-300 leading-snug">
                            {tube.subtitle}
                          </div>
                          <div className="mt-1 text-[10px] font-semibold text-sky-200/80 leading-snug">
                            {tube.detailSpec}
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span
                              className="h-3 w-3 rounded-full border border-white/45"
                              style={{ backgroundColor: tube.accent }}
                              aria-hidden="true"
                            />
                            <span
                              className="h-3 w-3 rounded-full border border-white/45"
                              style={{ backgroundColor: tube.secondaryAccent }}
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                      </div>

                      {equipped ? (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-pink-300 whitespace-nowrap">
                          <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                          Equipped
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          aria-label={`Equip ${tube.name}`}
                          onClick={() => onSelectTube(tube.id)}
                          className="touch-manipulation shrink-0 min-h-[40px] rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-95 px-3.5 py-2 text-xs font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] whitespace-nowrap transition-transform"
                        >
                          Equip
                        </button>
                      ) : isDiamondTube ? (
                        <button
                          type="button"
                          disabled={!affordable}
                          data-testid={`buy-tube-${tube.id}-diamonds`}
                          aria-label={
                            affordable
                              ? `Unlock ${tube.name} for ${tube.diamondCost} diamonds`
                              : `${tube.name} requires ${tube.diamondCost} diamonds`
                          }
                          onClick={() => onSelectTube(tube.id)}
                          className={`touch-manipulation shrink-0 min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold border-2 whitespace-nowrap transition-transform ${
                            affordable
                              ? 'bg-cyan-400 hover:bg-cyan-300 active:scale-95 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                              : 'bg-slate-800/90 text-cyan-200/60 border-cyan-500/30 cursor-not-allowed'
                          }`}
                        >
                          {!affordable && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                          <DiamondGemSvg className="h-3.5 w-3.5 shrink-0" />
                          <span className="font-mono-num">{tube.diamondCost}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!affordable}
                          data-testid={`buy-tube-${tube.id}-coins`}
                          aria-label={
                            affordable
                              ? `Unlock ${tube.name} for ${tube.cost} coins`
                              : `${tube.name} requires ${tube.cost} coins`
                          }
                          onClick={() => onSelectTube(tube.id)}
                          className={`touch-manipulation shrink-0 min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold border-2 whitespace-nowrap transition-transform ${
                            affordable
                              ? 'bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                              : 'bg-slate-800/90 text-slate-400 border-slate-700 cursor-not-allowed'
                          }`}
                        >
                          {!affordable && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                          <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="font-mono-num">{tube.cost}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : tab === 'locations' ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-0.5">
                <span>Unlock any country with either <strong className="text-amber-300">Coins</strong> or <strong className="text-cyan-300">Diamonds</strong>.</span>
                <button
                  type="button"
                  onClick={() => setTab('diamonds')}
                  className="touch-manipulation inline-flex items-center gap-1 font-display font-bold text-cyan-300 hover:text-cyan-200 transition-colors"
                >
                  <span>Need diamonds? Open Shop</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {SHOP_LOCATIONS.map((loc) => {
                  const unlocked = progress.unlockedLocations.includes(loc.id);
                  const equipped = progress.selectedLocation === loc.id;
                  const canAffordCoins = progress.coinsBank >= loc.cost;
                  const canAffordDiamonds = progress.diamondsBank >= loc.diamondCost;
                  const profile = getBiomeGameplayProfile(loc.id);

                  return (
                    <div
                      key={loc.id}
                      className={`relative flex flex-col gap-3 overflow-hidden rounded-2xl p-3.5 border-2 transition-colors ${
                        equipped
                          ? 'bg-[#172554] border-sky-400 shadow-[0_4px_0_#0c4a6e]'
                          : 'bg-[#162235] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-1"
                        style={{ backgroundColor: loc.accent }}
                        aria-hidden="true"
                      />

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <div className="h-14 w-20 sm:h-[68px] sm:w-24 shrink-0 overflow-hidden rounded-xl border-2 border-slate-950 bg-slate-950 shadow-md">
                            <LocationEmblem id={loc.id} name={loc.name} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-amber-300 leading-none mb-1">
                              {loc.country}
                            </div>
                            <div className="font-display text-sm sm:text-base font-extrabold text-white leading-tight">
                              {loc.name}
                            </div>
                            <div className="mt-0.5 text-[11px] sm:text-xs text-slate-300 leading-snug">{loc.subtitle}</div>
                            <div
                              className="mt-1 text-[10px] font-display font-extrabold uppercase tracking-[0.12em] leading-none"
                              style={{ color: profile.accentHex }}
                            >
                              {profile.tagline}
                            </div>
                          </div>
                        </div>

                        {equipped ? (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-sky-300 whitespace-nowrap">
                            <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                            Active
                          </span>
                        ) : unlocked ? (
                          <button
                            type="button"
                            aria-label={`Select ${loc.name}`}
                            onClick={() => onSelectLocation(loc.id, 'coins')}
                            className="touch-manipulation shrink-0 min-h-[40px] rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-95 px-3.5 py-2 text-xs font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] whitespace-nowrap transition-transform"
                          >
                            Travel
                          </button>
                        ) : null}
                      </div>

                      {!unlocked && (
                        <div className="grid grid-cols-2 gap-2 pt-0.5 border-t border-white/10">
                          <button
                            type="button"
                            disabled={!canAffordCoins}
                            data-testid={`unlock-${loc.id}-coins`}
                            aria-label={
                              canAffordCoins
                                ? `Unlock ${loc.name} for ${loc.cost} coins`
                                : `${loc.name} requires ${loc.cost} coins`
                            }
                            onClick={() => onSelectLocation(loc.id, 'coins')}
                            className={`touch-manipulation min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold border-2 whitespace-nowrap transition-transform ${
                              canAffordCoins
                                ? 'bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                                : 'bg-slate-800/90 text-slate-400 border-slate-700 cursor-not-allowed'
                            }`}
                          >
                            {!canAffordCoins && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                            <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="font-mono-num">{loc.cost}</span>
                          </button>

                          <button
                            type="button"
                            disabled={!canAffordDiamonds}
                            data-testid={`unlock-${loc.id}-diamonds`}
                            aria-label={
                              canAffordDiamonds
                                ? `Unlock ${loc.name} for ${loc.diamondCost} diamonds`
                                : `${loc.name} requires ${loc.diamondCost} diamonds`
                            }
                            onClick={() => onSelectLocation(loc.id, 'diamonds')}
                            className={`touch-manipulation min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-extrabold border-2 whitespace-nowrap transition-transform ${
                              canAffordDiamonds
                                ? 'bg-cyan-400 hover:bg-cyan-300 active:scale-95 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                                : 'bg-slate-800/90 text-slate-400 border-slate-700 cursor-not-allowed'
                            }`}
                          >
                            {!canAffordDiamonds && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                            <DiamondGemSvg className="h-3.5 w-3.5 shrink-0" />
                            <span className="font-mono-num">{loc.diamondCost}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div className="space-y-0.5">
                  <p className="text-xs sm:text-sm text-sky-100/95 leading-snug">
                    Earn <strong className="text-cyan-300">1 Diamond every 1000m</strong> — or buy more with <strong className="text-emerald-300">real money (NPR)</strong>.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 text-[#7ad660]">
                      <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                      eSewa
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-300">
                      <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Bank Transfer
                    </span>
                    {!isSignedIn && (
                      <span className="text-amber-300">· Google Sign-In required</span>
                    )}
                  </div>
                </div>

                {isSignedIn && (
                  <button
                    type="button"
                    data-testid="toggle-orders-btn"
                    onClick={() => {
                      const next = !showOrders;
                      setShowOrders(next);
                      if (next) onRefreshOrders();
                    }}
                    className="touch-manipulation inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 px-3 py-1.5 text-xs font-bold text-cyan-200 transition-colors"
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showOrders ? 'Hide Orders' : isAdmin ? 'Review Orders' : 'My Orders'}</span>
                  </button>
                )}
              </div>

              {showOrders && isSignedIn ? (
                <div className="space-y-2.5">
                  {ordersLoading ? (
                    <div className="py-8 text-center text-xs text-slate-300">Loading orders...</div>
                  ) : orders.length === 0 ? (
                    <div className="rounded-2xl bg-slate-900/80 border border-white/10 py-8 px-4 text-center text-xs text-slate-400">
                      No diamond payment orders yet.
                    </div>
                  ) : (
                    orders.map((order) => (
                      <div
                        key={order.orderId}
                        className="rounded-2xl bg-[#162235] border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display font-extrabold text-white text-sm">
                              {order.packName} (+{order.diamonds} ♦)
                            </span>
                            <span className="font-mono-num font-bold text-emerald-300">
                              {formatNpr(order.amountNpr)}
                            </span>
                            <span
                              className={`font-bold uppercase text-[10px] tracking-wider ${
                                order.status === 'approved'
                                  ? 'text-emerald-300'
                                  : order.status === 'rejected'
                                  ? 'text-rose-300'
                                  : 'text-amber-300'
                              }`}
                            >
                              {order.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-slate-300 font-mono-num truncate">
                            {order.paymentMethod === 'esewa' ? 'eSewa' : 'Bank'} · Ref: {order.referenceId}
                            {isAdmin ? ` · ${order.userName}` : ''}
                          </div>
                          {order.senderInfo && (
                            <div className="text-slate-400 truncate">Sender: {order.senderInfo}</div>
                          )}
                        </div>

                        {isAdmin && order.status === 'pending_verification' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={reviewingId === order.orderId}
                              onClick={() => {
                                setReviewingId(order.orderId);
                                void onReviewOrder(order, 'approved').finally(() => setReviewingId(null));
                              }}
                              className="touch-manipulation inline-flex items-center gap-1 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 px-3 py-1.5 text-xs font-extrabold text-slate-950 border-2 border-slate-950"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              disabled={reviewingId === order.orderId}
                              onClick={() => {
                                setReviewingId(order.orderId);
                                void onReviewOrder(order, 'rejected').finally(() => setReviewingId(null));
                              }}
                              className="touch-manipulation rounded-xl bg-rose-500/20 hover:bg-rose-500/35 disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-rose-200 border border-rose-400/40"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {DIAMOND_SHOP_PACKS.map((pack) => {
                    const variant =
                      pack.id === 'vault' ? 'vault' : pack.id === 'chest' ? 'chest' : pack.id === 'bag' ? 'bag' : 'pouch';

                    return (
                      <div
                        key={pack.id}
                        className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl p-3.5 bg-[#162235] border-2 border-slate-800 hover:border-cyan-500/45 transition-colors"
                      >
                        <div
                          className="pointer-events-none absolute inset-x-0 top-0 h-1"
                          style={{ backgroundColor: pack.accent }}
                          aria-hidden="true"
                        />

                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <div className="flex h-14 w-14 sm:h-[74px] sm:w-[74px] shrink-0 items-center justify-center rounded-2xl bg-slate-950/85 border-2 border-slate-950 shadow-inner">
                            <DiamondGemSvg variant={variant} className="h-11 w-11 sm:h-15 sm:w-15" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                              <span className="font-mono-num font-display text-lg sm:text-xl font-extrabold text-cyan-300 leading-none whitespace-nowrap">
                                +{pack.diamonds}
                              </span>
                              {pack.bonusLabel && (
                                <span className="font-display text-[10px] font-extrabold uppercase tracking-wider text-amber-300 whitespace-nowrap">
                                  {pack.bonusLabel}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-display text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                              {pack.name}
                            </div>
                            <div className="mt-0.5 text-[11px] sm:text-xs text-slate-300 leading-snug">
                              {pack.subtitle}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`buy-diamond-${pack.id}`}
                          aria-label={`Buy ${pack.diamonds} diamonds for ${formatNpr(pack.priceNpr)} via eSewa or Bank Transfer`}
                          onClick={() => onOpenDiamondCheckout(pack)}
                          className="touch-manipulation shrink-0 min-h-[42px] inline-flex flex-col items-center justify-center rounded-xl px-3 py-1.5 bg-emerald-400 hover:bg-emerald-300 active:scale-95 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] whitespace-nowrap transition-transform"
                        >
                          <span className="font-mono-num text-xs sm:text-sm font-extrabold leading-none">
                            {formatNpr(pack.priceNpr)}
                          </span>
                          <span className="text-[9px] font-extrabold uppercase tracking-wider opacity-85 leading-none mt-0.5">
                            eSewa / Bank
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
