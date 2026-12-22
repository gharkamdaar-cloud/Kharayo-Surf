import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Clock,
  Compass,
  Gem,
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
  SHOP_CHARACTERS,
  SHOP_LOCATIONS,
} from '../game/rules';
import type {
  BiomeType,
  CharacterId,
  DiamondPackItem,
  PaymentOrderRecord,
  PlayerProgress,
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

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  progress,
  isSignedIn,
  isAdmin,
  orders,
  ordersLoading,
  onClose,
  onSelectCharacter,
  onSelectLocation,
  onOpenDiamondCheckout,
  onRefreshOrders,
  onReviewOrder,
}) => {
  const [tab, setTab] = useState<'characters' | 'locations' | 'diamonds'>('characters');
  const [showOrders, setShowOrders] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const activeChar = useMemo(
    () => SHOP_CHARACTERS.find((c) => c.id === progress.selectedCharacter) ?? SHOP_CHARACTERS[0],
    [progress.selectedCharacter]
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
              <span className="font-display font-bold text-white truncate block">{activeChar.name}</span>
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

        {/* 3 Category Tabs */}
        <div role="tablist" aria-label="Shop Categories" className="grid shrink-0 grid-cols-3 gap-1.5 sm:gap-2.5 px-3 pt-3 sm:px-6">
          <button
            type="button"
            role="tab"
            data-testid="shop-tab-characters"
            aria-selected={tab === 'characters'}
            onClick={() => setTab('characters')}
            className={`touch-manipulation flex items-center justify-center gap-1 sm:gap-2 rounded-xl py-2.5 px-1.5 sm:px-3 font-display text-[11px] sm:text-sm md:text-base font-extrabold transition-colors whitespace-nowrap ${
              tab === 'characters'
                ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
            <span>
              Racers <span className="font-mono-num">({progress.unlockedCharacters.length}/{SHOP_CHARACTERS.length})</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-locations"
            aria-selected={tab === 'locations'}
            onClick={() => setTab('locations')}
            className={`touch-manipulation flex items-center justify-center gap-1 sm:gap-2 rounded-xl py-2.5 px-1.5 sm:px-3 font-display text-[11px] sm:text-sm md:text-base font-extrabold transition-colors whitespace-nowrap ${
              tab === 'locations'
                ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            <Compass className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
            <span>
              Routes <span className="font-mono-num">({progress.unlockedLocations.length}/{SHOP_LOCATIONS.length})</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="shop-tab-diamonds"
            aria-selected={tab === 'diamonds'}
            onClick={() => setTab('diamonds')}
            className={`touch-manipulation flex items-center justify-center gap-1 sm:gap-2 rounded-xl py-2.5 px-1.5 sm:px-3 font-display text-[11px] sm:text-sm md:text-base font-extrabold transition-colors whitespace-nowrap ${
              tab === 'diamonds'
                ? 'bg-cyan-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-cyan-200 hover:bg-slate-800 border border-cyan-500/25'
            }`}
          >
            <Gem className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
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

                return (
                  <div
                    key={char.id}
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

                    <div className="flex items-center gap-3.5 min-w-0">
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
                        <div className="mt-0.5 text-xs text-slate-300 leading-snug">{char.subtitle}</div>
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
