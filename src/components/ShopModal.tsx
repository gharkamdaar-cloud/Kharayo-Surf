import React, { useMemo, useState } from 'react';
import { Check, Compass, Lock, MapPin, ShoppingBag, Users, X } from 'lucide-react';
import { SHOP_CHARACTERS, SHOP_LOCATIONS } from '../game/rules';
import type { BiomeType, CharacterId, PlayerProgress } from '../game/types';

interface ShopModalProps {
  open: boolean;
  progress: PlayerProgress;
  onClose: () => void;
  onSelectCharacter: (characterId: CharacterId) => void;
  onSelectLocation: (locationId: BiomeType) => void;
}

export const AnimalPortrait: React.FC<{ id: CharacterId; className?: string }> = ({
  id,
  className = 'h-12 w-12 shrink-0',
}) => {
  switch (id) {
    case 'mouse':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="15" cy="17" r="12" fill="#7b8089" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="49" cy="17" r="12" fill="#7b8089" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="15" cy="17" r="7.5" fill="#f9a8d4" />
          <circle cx="49" cy="17" r="7.5" fill="#f9a8d4" />
          <circle cx="32" cy="36" r="18.5" fill="#7b8089" stroke="#0f172a" strokeWidth="2.5" />
          <ellipse cx="32" cy="42" rx="11" ry="8" fill="#e8e4df" />
          <circle cx="24" cy="32" r="3.2" fill="#0f172a" />
          <circle cx="40" cy="32" r="3.2" fill="#0f172a" />
          <circle cx="23" cy="30.8" r="1.1" fill="#ffffff" />
          <circle cx="39" cy="30.8" r="1.1" fill="#ffffff" />
          <ellipse cx="20" cy="39" rx="3.5" ry="2" fill="#fda4af" opacity="0.75" />
          <ellipse cx="44" cy="39" rx="3.5" ry="2" fill="#fda4af" opacity="0.75" />
          <ellipse cx="32" cy="40" rx="3.6" ry="2.6" fill="#f43f7a" />
          <path d="M27 45 Q32 49 37 45" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M12 31 L16 8 L29 21 Z" fill="#f49338" stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M52 31 L48 8 L35 21 Z" fill="#f49338" stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M15 14 L16 8 L21 13 Z" fill="#9a3412" />
          <path d="M49 14 L48 8 L43 13 Z" fill="#9a3412" />
          <path d="M16 26 L18.5 14 L26 22 Z" fill="#fda4af" />
          <path d="M48 26 L45.5 14 L38 22 Z" fill="#fda4af" />
          <circle cx="32" cy="37" r="19" fill="#f49338" stroke="#0f172a" strokeWidth="2.5" />
          <ellipse cx="32" cy="44" rx="10" ry="7" fill="#fff4e0" />
          <path d="M28 21 L28 26 M32 19 L32 26 M36 21 L36 26" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14 36 L19 37 M14 40 L19 40 M50 36 L45 37 M50 40 L45 40" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="35" r="3.8" fill="#34d399" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="40" cy="35" r="3.8" fill="#34d399" stroke="#0f172a" strokeWidth="1.2" />
          <ellipse cx="24" cy="35" rx="1.2" ry="2.8" fill="#0f172a" />
          <ellipse cx="40" cy="35" rx="1.2" ry="2.8" fill="#0f172a" />
          <polygon points="32,42 29,39 35,39" fill="#f43f7a" />
          <path d="M27 45 Q32 49 37 45" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'penguin':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="37" r="19" fill="#162235" stroke="#0f172a" strokeWidth="2.5" />
          <path d="M19 41 C19 28 27 26 32 32 C37 26 45 28 45 41 C45 50 39 54 32 54 C25 54 19 50 19 41 Z" fill="#fafcff" />
          <path d="M16 26 C18 11 46 11 48 26 Z" fill="#dc2626" stroke="#0f172a" strokeWidth="2.2" />
          <rect x="14" y="23" width="36" height="6" rx="3" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
          <circle cx="32" cy="10" r="5" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
          <path d="M16 29 L12 24 M48 29 L52 24" stroke="#facc15" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24.5" cy="37" r="3" fill="#0f172a" />
          <circle cx="39.5" cy="37" r="3" fill="#0f172a" />
          <circle cx="23.5" cy="35.8" r="1" fill="#ffffff" />
          <circle cx="38.5" cy="35.8" r="1" fill="#ffffff" />
          <polygon points="32,46 26,40 38,40" fill="#f97316" stroke="#0f172a" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'dog':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="12" cy="35" rx="7" ry="14" transform="rotate(14 12 35)" fill="#5c3012" stroke="#0f172a" strokeWidth="2.5" />
          <ellipse cx="52" cy="35" rx="7" ry="14" transform="rotate(-14 52 35)" fill="#5c3012" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="32" cy="35" r="19" fill="#d4833b" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="24" cy="26" r="2.6" fill="#fff3db" />
          <circle cx="40" cy="26" r="2.6" fill="#fff3db" />
          <ellipse cx="32" cy="43" rx="11.5" ry="8.5" fill="#fff3db" />
          <circle cx="24" cy="32" r="3.2" fill="#0f172a" />
          <circle cx="40" cy="32" r="3.2" fill="#0f172a" />
          <circle cx="23" cy="30.8" r="1.1" fill="#ffffff" />
          <circle cx="39" cy="30.8" r="1.1" fill="#ffffff" />
          <ellipse cx="32" cy="39.5" rx="4.4" ry="3" fill="#1c120c" />
          <ellipse cx="33" cy="49" rx="3.2" ry="4" fill="#ef6c84" stroke="#0f172a" strokeWidth="1.4" />
          <path d="M27 44 Q32 48 37 44" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cow':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M18 19 Q13 9 22 11" fill="#fef3c7" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M46 19 Q51 9 42 11" fill="#fef3c7" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="11" cy="27" rx="7.5" ry="4.2" transform="rotate(-16 11 27)" fill="#1f2937" stroke="#0f172a" strokeWidth="2.2" />
          <rect x="8" y="29" width="4" height="5" rx="1" fill="#fbbf24" stroke="#0f172a" strokeWidth="1" />
          <ellipse cx="53" cy="27" rx="7.5" ry="4.2" transform="rotate(16 53 27)" fill="#1f2937" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="32" cy="34" r="19" fill="#fffdf8" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="40" cy="30" r="7" fill="#1f2937" />
          <circle cx="23.5" cy="31" r="3" fill="#0f172a" />
          <circle cx="40.5" cy="31" r="3" fill="#ffffff" />
          <circle cx="40.5" cy="31" r="1.8" fill="#0f172a" />
          <ellipse cx="32" cy="43.5" rx="14" ry="8.5" fill="#fbcfe8" stroke="#0f172a" strokeWidth="2" />
          <circle cx="26.5" cy="42.5" r="1.8" fill="#3a1019" />
          <circle cx="37.5" cy="42.5" r="1.8" fill="#3a1019" />
        </svg>
      );
    case 'red_panda':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="16" cy="20" r="9" fill="#fff8ef" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="48" cy="20" r="9" fill="#fff8ef" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="16" cy="20" r="5" fill="#231611" />
          <circle cx="48" cy="20" r="5" fill="#231611" />
          <circle cx="32" cy="36" r="19" fill="#c94212" stroke="#0f172a" strokeWidth="2.5" />
          <ellipse cx="22" cy="41" rx="7.5" ry="5.5" fill="#fff8ef" />
          <ellipse cx="42" cy="41" rx="7.5" ry="5.5" fill="#fff8ef" />
          <ellipse cx="32" cy="43" rx="7" ry="5.5" fill="#fff8ef" />
          <path d="M23 36 L21 44 M41 36 L43 44" stroke="#231611" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="24" cy="26" r="2.5" fill="#fff8ef" />
          <circle cx="40" cy="26" r="2.5" fill="#fff8ef" />
          <circle cx="24" cy="34" r="3" fill="#0f172a" />
          <circle cx="40" cy="34" r="3" fill="#0f172a" />
          <circle cx="23" cy="32.8" r="1" fill="#ffffff" />
          <circle cx="39" cy="32.8" r="1" fill="#ffffff" />
          <ellipse cx="32" cy="41" rx="3.2" ry="2.4" fill="#18110e" />
        </svg>
      );
    case 'rabbit':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse cx="23" cy="17" rx="5.5" ry="13" transform="rotate(-10 23 17)" fill="#fffdfb" stroke="#0f172a" strokeWidth="2.4" />
          <ellipse cx="41" cy="17" rx="5.5" ry="13" transform="rotate(10 41 17)" fill="#fffdfb" stroke="#0f172a" strokeWidth="2.4" />
          <ellipse cx="23" cy="18" rx="2.8" ry="8.5" transform="rotate(-10 23 18)" fill="#f9a8d4" />
          <ellipse cx="41" cy="18" rx="2.8" ry="8.5" transform="rotate(10 41 18)" fill="#f9a8d4" />
          <circle cx="32" cy="40" r="18" fill="#fffdfb" stroke="#0f172a" strokeWidth="2.5" />
          <circle cx="24" cy="37" r="3.2" fill="#0f172a" />
          <circle cx="40" cy="37" r="3.2" fill="#0f172a" />
          <circle cx="23" cy="35.8" r="1.1" fill="#ffffff" />
          <circle cx="39" cy="35.8" r="1.1" fill="#ffffff" />
          <ellipse cx="20" cy="43" rx="3.4" ry="2" fill="#fda4af" opacity="0.85" />
          <ellipse cx="44" cy="43" rx="3.4" ry="2" fill="#fda4af" opacity="0.85" />
          <ellipse cx="32" cy="42" rx="3" ry="2" fill="#f47292" />
          <path d="M27 46 Q32 50 37 46" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};

export const LocationEmblem: React.FC<{ id: BiomeType; accent: string }> = ({ id, accent }) => {
  if (id === 'china') {
    return (
      <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
        <path d="M9 17 Q24 10 39 17 L35 20 H13 Z" fill="#065f46" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
        <rect x="15" y="20" width="18" height="8" fill="#dc2626" stroke="#0f172a" strokeWidth="1.8" />
        <path d="M7 28 Q24 22 41 28 L37 31 H11 Z" fill="#065f46" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
        <rect x="13" y="31" width="22" height="10" fill="#dc2626" stroke="#0f172a" strokeWidth="1.8" />
        <rect x="20" y="34" width="8" height="7" fill="#fbbf24" />
        <circle cx="24" cy="9" r="2.2" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.4" />
      </svg>
    );
  }
  if (id === 'america') {
    return (
      <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
        <path d="M12 10 H36 L39 17 L34 37 L24 42 L14 37 L9 17 Z" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M11 16 H37 L38 11 H10 Z" fill="#1d4ed8" />
        <rect x="14" y="21" width="20" height="3.5" fill="#dc2626" />
        <rect x="16" y="27" width="16" height="3.5" fill="#dc2626" />
        <text x="24" y="36" textAnchor="middle" fontSize="8" fontWeight="900" fill="#0f172a">66</text>
      </svg>
    );
  }
  if (id === 'india') {
    return (
      <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
        <line x1="24" y1="6" x2="24" y2="11" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M16 23 C16 14 21 11 24 10 C27 11 32 14 32 23 Z" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
        <rect x="13" y="23" width="22" height="16" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
        <path d="M20 39 V31 C20 28.5 28 28.5 28 31 V39 Z" fill="#334155" />
        <rect x="7" y="17" width="4" height="22" rx="1" fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.8" />
        <rect x="37" y="17" width="4" height="22" rx="1" fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.8" />
        <rect x="5" y="38" width="38" height="4" rx="1" fill="#d97706" stroke="#0f172a" strokeWidth="1.5" />
      </svg>
    );
  }
  return <MapPin className="h-7 w-7" style={{ color: accent }} aria-hidden="true" />;
};

const COUNTRY_FILTERS = ['All', 'Nepal', 'China', 'America', 'India'] as const;
type CountryFilter = (typeof COUNTRY_FILTERS)[number];

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  progress,
  onClose,
  onSelectCharacter,
  onSelectLocation,
}) => {
  const [tab, setTab] = useState<'characters' | 'locations'>('characters');
  const [countryFilter, setCountryFilter] = useState<CountryFilter>('All');

  const activeChar = useMemo(
    () => SHOP_CHARACTERS.find((c) => c.id === progress.selectedCharacter) ?? SHOP_CHARACTERS[0],
    [progress.selectedCharacter]
  );
  const activeLoc = useMemo(
    () => SHOP_LOCATIONS.find((l) => l.id === progress.selectedLocation) ?? SHOP_LOCATIONS[0],
    [progress.selectedLocation]
  );
  const filteredLocations = useMemo(
    () => (countryFilter === 'All' ? SHOP_LOCATIONS : SHOP_LOCATIONS.filter((l) => l.country === countryFilter)),
    [countryFilter]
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
          className="relative overflow-hidden border-b border-white/10 px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6"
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
                <h2 id="shop-heading" className="font-display text-xl sm:text-2xl font-extrabold tracking-tight leading-none text-white">
                  World Tour Market
                </h2>
                <p className="mt-1 text-xs font-medium text-sky-200/90 truncate">
                  Unlock animal racers &amp; scenic global tracks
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
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border-b border-white/10 px-4 py-2.5 sm:px-6 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-500/20 border border-sky-400/40">
              <AnimalPortrait id={activeChar.id} className="h-6 w-6" />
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
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15"
              style={{ backgroundColor: `${activeLoc.accent}33` }}
            >
              <LocationEmblem id={activeLoc.id} accent={activeLoc.accent} />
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
        <div role="tablist" aria-label="Shop Categories" className="grid grid-cols-2 gap-2.5 px-4 pt-3.5 sm:px-6">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'characters'}
            onClick={() => setTab('characters')}
            className={`touch-manipulation flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 font-display text-sm sm:text-base font-extrabold transition-colors whitespace-nowrap ${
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
            className={`touch-manipulation flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 font-display text-sm sm:text-base font-extrabold transition-colors whitespace-nowrap ${
              tab === 'locations'
                ? 'bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              World Routes <span className="font-mono-num">({progress.unlockedLocations.length}/{SHOP_LOCATIONS.length})</span>
            </span>
          </button>
        </div>

        {/* Region Filter Sub-nav for World Routes */}
        {tab === 'locations' && (
          <div className="flex items-center gap-4 overflow-x-auto border-b border-white/10 px-4 pt-2.5 sm:px-6">
            {COUNTRY_FILTERS.map((country) => {
              const active = countryFilter === country;
              return (
                <button
                  key={country}
                  type="button"
                  onClick={() => setCountryFilter(country)}
                  className={`touch-manipulation shrink-0 pb-2 text-xs sm:text-sm font-bold border-b-2 transition-colors whitespace-nowrap ${
                    active
                      ? 'border-amber-400 text-amber-300'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {country}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Showcase Grid */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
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

                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-slate-950 shadow-inner"
                        style={{
                          background: `radial-gradient(circle at 30% 30%, ${char.accent}66, #0f172a 85%)`,
                        }}
                      >
                        <AnimalPortrait id={char.id} className="h-11 w-11" />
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
              {filteredLocations.map((loc) => {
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

                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-950 shadow-inner"
                        style={{
                          background: `radial-gradient(circle at 30% 30%, ${loc.accent}55, #0f172a 85%)`,
                        }}
                      >
                        <LocationEmblem id={loc.id} accent={loc.accent} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 leading-none mb-1">
                          {loc.country}
                        </div>
                        <div className="font-display text-base font-extrabold text-white leading-tight truncate">
                          {loc.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-300 leading-snug">{loc.subtitle}</div>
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
