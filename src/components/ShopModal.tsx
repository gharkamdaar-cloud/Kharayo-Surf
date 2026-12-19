import React, { useMemo, useState } from 'react';
import { Check, Compass, Lock, ShoppingBag, Users, X } from 'lucide-react';
import { CHARACTER_IMAGES } from '../game/characterImages';
import { LOCATION_IMAGES } from '../game/locationImages';
import { SHOP_CHARACTERS, SHOP_LOCATIONS } from '../game/rules';
import type { BiomeType, CharacterId, PlayerProgress } from '../game/types';

interface ShopModalProps {
  open: boolean;
  progress: PlayerProgress;
  onClose: () => void;
  onSelectCharacter: (characterId: CharacterId) => void;
  onSelectLocation: (locationId: BiomeType) => void;
}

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
      loading="lazy"
      decoding="async"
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
    loading="lazy"
    className={className}
  />
);

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  progress,
  onClose,
  onSelectCharacter,
  onSelectLocation,
}) => {
  const [tab, setTab] = useState<'characters' | 'locations'>('characters');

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

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]">
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 id="shop-heading" className="font-display text-lg sm:text-2xl font-extrabold tracking-tight leading-tight text-white">
                  World Tour Market
                </h2>
                <p className="mt-0.5 text-[11px] sm:text-xs font-medium text-sky-200/90 truncate">
                  Unlock racers &amp; global tracks
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div
                className="flex items-center gap-2 rounded-xl bg-slate-950/85 px-3.5 py-2 border border-amber-400/50"
                aria-label={`Coins balance: ${progress.coinsBank}`}
              >
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 shrink-0" aria-hidden="true">
                  <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.4" />
                  <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#78350f" />
                </svg>
                <span data-testid="shop-coins" className="font-mono-num text-sm sm:text-base font-extrabold text-amber-300">
                  {progress.coinsBank}
                </span>
              </div>

              <button
                type="button"
                aria-label="Close Shop"
                onClick={onClose}
                className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/90 hover:bg-slate-800 active:scale-95 text-slate-200 border border-white/20 transition-transform"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Active Loadout Strip (Unboxed Hairline Summary) */}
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

        {/* Category Tabs */}
        <div role="tablist" aria-label="Shop Categories" className="grid shrink-0 grid-cols-2 gap-2 sm:gap-2.5 px-4 pt-3 sm:px-6">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'characters'}
            onClick={() => setTab('characters')}
            className={`touch-manipulation flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl py-2.5 px-2 sm:px-3 font-display text-xs sm:text-base font-extrabold transition-colors whitespace-nowrap ${
              tab === 'characters'
                ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Racers <span className="font-mono-num">({progress.unlockedCharacters.length}/{SHOP_CHARACTERS.length})</span>
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'locations'}
            onClick={() => setTab('locations')}
            className={`touch-manipulation flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl py-2.5 px-2 sm:px-3 font-display text-xs sm:text-base font-extrabold transition-colors whitespace-nowrap ${
              tab === 'locations'
                ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <span className="sm:hidden">Routes</span>
              <span className="hidden sm:inline">World Routes</span>{' '}
              <span className="font-mono-num">({progress.unlockedLocations.length}/{SHOP_LOCATIONS.length})</span>
            </span>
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
                    {/* Top Hairline Accent */}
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
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {SHOP_LOCATIONS.map((loc) => {
                const unlocked = progress.unlockedLocations.includes(loc.id);
                const equipped = progress.selectedLocation === loc.id;
                const affordable = progress.coinsBank >= loc.cost;

                return (
                  <div
                    key={loc.id}
                    className={`relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl p-3.5 border-2 transition-colors ${
                      equipped
                        ? 'bg-[#172554] border-sky-400 shadow-[0_4px_0_#0c4a6e]'
                        : 'bg-[#162235] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* Regional Scenic Top Accent */}
                    <div
                      className="pointer-events-none absolute inset-x-0 top-0 h-1"
                      style={{ backgroundColor: loc.accent }}
                      aria-hidden="true"
                    />

                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className="h-14 w-18 sm:h-[68px] sm:w-24 shrink-0 overflow-hidden rounded-xl border-2 border-slate-950 bg-slate-950 shadow-md">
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
                        onClick={() => onSelectLocation(loc.id)}
                        className="touch-manipulation shrink-0 min-h-[40px] rounded-xl bg-emerald-400 hover:bg-emerald-300 active:scale-95 px-3.5 py-2 text-xs font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] whitespace-nowrap transition-transform"
                      >
                        Travel
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!affordable}
                        aria-label={
                          affordable
                            ? `Unlock ${loc.name} for ${loc.cost} coins`
                            : `${loc.name} requires ${loc.cost} coins`
                        }
                        onClick={() => onSelectLocation(loc.id)}
                        className={`touch-manipulation shrink-0 min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold border-2 whitespace-nowrap transition-transform ${
                          affordable
                            ? 'bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                            : 'bg-slate-800/90 text-slate-400 border-slate-700 cursor-not-allowed'
                        }`}
                      >
                        {!affordable && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span className="font-mono-num">{affordable ? `Buy ${loc.cost}` : `${loc.cost}`}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
