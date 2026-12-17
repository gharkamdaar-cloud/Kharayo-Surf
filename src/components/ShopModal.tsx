import React, { useState } from 'react';
import { Check, Lock, MapPin, Sparkles, X } from 'lucide-react';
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
          {/* Crimson winter beanie + white brim + pom-pom */}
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

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  progress,
  onClose,
  onSelectCharacter,
  onSelectLocation,
}) => {
  const [tab, setTab] = useState<'characters' | 'locations'>('characters');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-heading"
        className="flex w-full max-w-3xl max-h-[88dvh] flex-col overflow-hidden rounded-3xl bg-[#162231] border-2 border-amber-400/80 text-white shadow-2xl"
      >
        {/* Sticky Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 id="shop-heading" className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
              Himalayan Shop
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-1.5 rounded-xl bg-slate-900/90 px-3 py-1.5 border border-amber-400/40"
              aria-label={`Coins balance: ${progress.coinsBank}`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="2.4" />
                <rect x="9.5" y="9.5" width="5" height="5" transform="rotate(45 12 12)" fill="#78350f" />
              </svg>
              <span data-testid="shop-coins" className="font-mono-num text-sm font-extrabold text-amber-300">
                {progress.coinsBank}
              </span>
            </div>

            <button
              type="button"
              aria-label="Close Shop"
              onClick={onClose}
              className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 border border-white/15"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div role="tablist" aria-label="Shop Categories" className="grid grid-cols-2 gap-2 px-4 pt-3 sm:px-6">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'characters'}
            onClick={() => setTab('characters')}
            className={`touch-manipulation rounded-xl py-2.5 font-display text-sm sm:text-base font-bold transition-colors ${
              tab === 'characters'
                ? 'bg-amber-500 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            Cute Animals ({progress.unlockedCharacters.length}/{SHOP_CHARACTERS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'locations'}
            onClick={() => setTab('locations')}
            className={`touch-manipulation rounded-xl py-2.5 font-display text-sm sm:text-base font-bold transition-colors ${
              tab === 'locations'
                ? 'bg-amber-500 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-white/10'
            }`}
          >
            Nepal Locations ({progress.unlockedLocations.length}/{SHOP_LOCATIONS.length})
          </button>
        </div>

        {/* Scrollable Grid */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {tab === 'characters' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHOP_CHARACTERS.map((char) => {
                const unlocked = progress.unlockedCharacters.includes(char.id);
                const equipped = progress.selectedCharacter === char.id;
                const affordable = progress.coinsBank >= char.cost;

                return (
                  <div
                    key={char.id}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl p-3 border transition-colors ${
                      equipped
                        ? 'bg-sky-950/60 border-sky-400'
                        : 'bg-slate-900/75 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="flex h-12 w-12 sm:h-13 sm:w-13 shrink-0 items-center justify-center rounded-2xl border border-white/15"
                        style={{ backgroundColor: `${char.accent}28` }}
                      >
                        <AnimalPortrait id={char.id} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-[15px] sm:text-base font-extrabold text-white leading-tight">
                          {char.name}
                        </div>
                        <div className="text-xs text-slate-300 leading-snug">{char.subtitle}</div>
                      </div>
                    </div>

                    {equipped ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-sky-500/25 border border-sky-400/60 px-2.5 py-1.5 text-xs font-extrabold text-sky-200">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Equipped
                      </span>
                    ) : unlocked ? (
                      <button
                        type="button"
                        aria-label={`Equip ${char.name}`}
                        onClick={() => onSelectCharacter(char.id)}
                        className="touch-manipulation shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 px-3 py-1.5 text-xs font-extrabold text-slate-950 border border-slate-950"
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
                        className={`touch-manipulation shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-extrabold border ${
                          affordable
                            ? 'bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 border-slate-950'
                            : 'bg-slate-800 text-slate-400 border-white/10 cursor-not-allowed'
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHOP_LOCATIONS.map((loc) => {
                const unlocked = progress.unlockedLocations.includes(loc.id);
                const equipped = progress.selectedLocation === loc.id;
                const affordable = progress.coinsBank >= loc.cost;

                return (
                  <div
                    key={loc.id}
                    className={`flex items-center justify-between gap-2.5 rounded-2xl p-3 border transition-colors ${
                      equipped
                        ? 'bg-sky-950/60 border-sky-400'
                        : 'bg-slate-900/75 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15"
                        style={{ backgroundColor: `${loc.accent}33` }}
                      >
                        <MapPin className="h-6 w-6" style={{ color: loc.accent }} aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-[15px] sm:text-base font-extrabold text-white leading-tight">
                          {loc.name}
                        </div>
                        <div className="text-xs text-slate-300 leading-snug">{loc.subtitle}</div>
                      </div>
                    </div>

                    {equipped ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-sky-500/25 border border-sky-400/60 px-2.5 py-1.5 text-xs font-extrabold text-sky-200">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Active
                      </span>
                    ) : unlocked ? (
                      <button
                        type="button"
                        aria-label={`Select ${loc.name}`}
                        onClick={() => onSelectLocation(loc.id)}
                        className="touch-manipulation shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 px-3 py-1.5 text-xs font-extrabold text-slate-950 border border-slate-950"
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
                        className={`touch-manipulation shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-extrabold border ${
                          affordable
                            ? 'bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 border-slate-950'
                            : 'bg-slate-800 text-slate-400 border-white/10 cursor-not-allowed'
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
