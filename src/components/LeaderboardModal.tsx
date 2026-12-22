import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  History,
  Loader2,
  LogIn,
  LogOut,
  Pencil,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  computePlayerRank,
  formatRelativeTime,
  MAX_DISPLAY_NAME_LENGTH,
  type CloudRunRecord,
  type CloudUserProfile,
  type LeaderboardEntryData,
} from '../game/onlineRules';
import { BIOME_LABELS, SHOP_CHARACTERS, SHOP_LOCATIONS } from '../game/rules';
import { AnimalPortrait } from './ShopModal';

export type OnlineModalTab = 'leaderboard' | 'history' | 'account';

interface LeaderboardModalProps {
  open: boolean;
  initialTab: OnlineModalTab;
  authReady: boolean;
  isSignedIn: boolean;
  userEmail: string | null;
  profile: CloudUserProfile | null;
  cloudSyncing: boolean;
  authBusy: boolean;
  authError: string | null;
  leaderboard: LeaderboardEntryData[];
  leaderboardLoading: boolean;
  leaderboardError: string | null;
  recentRuns: CloudRunRecord[];
  runsLoading: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onRename: (newName: string) => Promise<void>;
  onRefreshRuns: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  initialTab,
  authReady,
  isSignedIn,
  userEmail,
  profile,
  cloudSyncing,
  authBusy,
  authError,
  leaderboard,
  leaderboardLoading,
  leaderboardError,
  recentRuns,
  runsLoading,
  onClose,
  onSignIn,
  onSignOut,
  onRename,
  onRefreshRuns,
}) => {
  const [tab, setTab] = useState<OnlineModalTab>(initialTab);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setEditingName(false);
      setNameDraft(profile?.displayName ?? '');
    }
  }, [open, initialTab, profile?.displayName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  useEffect(() => {
    if (open && tab === 'history' && isSignedIn) {
      onRefreshRuns();
    }
  }, [open, tab, isSignedIn]);

  if (!open) return null;

  const myRank = computePlayerRank(leaderboard, profile?.userId);

  const handleSaveName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setSavingName(true);
    try {
      await onRename(trimmed);
      setEditingName(false);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="online-modal-title"
        data-testid="online-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-[28px] bg-[#0f172a] border-[3px] border-amber-400 text-white shadow-[0_24px_60px_rgba(2,6,23,0.88)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3 bg-gradient-to-r from-[#172554] via-[#1e293b] to-[#0f172a]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="online-modal-title" className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                Online Hub
              </h2>
              <p className="flex items-center gap-1.5 text-xs text-sky-200/90 truncate">
                {isSignedIn ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span>{cloudSyncing ? 'Syncing cloud save...' : 'Cloud save connected'}</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">Global rankings · Sign in to sync</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-online"
            aria-label="Close Online Hub"
            onClick={onClose}
            className="touch-manipulation flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-white/15 active:scale-95 transition-transform cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 px-5 py-2 border-b border-white/10 bg-slate-900/50">
          {[
            { id: 'leaderboard' as OnlineModalTab, label: 'Global Top', Icon: Trophy },
            { id: 'history' as OnlineModalTab, label: 'My Runs', Icon: History },
            { id: 'account' as OnlineModalTab, label: 'Account', Icon: UserIcon },
          ].map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`online-tab-${id}`}
                onClick={() => setTab(id)}
                className={`touch-manipulation flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs sm:text-sm font-extrabold border-2 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-slate-950 shadow-[0_3px_0_#0f172a]'
                    : 'bg-slate-800/80 text-slate-200 border-white/10 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5">
          {tab === 'leaderboard' && (
            <>
              {/* Signed-in Rank Strip */}
              {isSignedIn && profile && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-sky-500/12 border border-sky-400/35 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                      Your Global Standing
                    </div>
                    <div className="text-sm font-extrabold text-white truncate">
                      {profile.displayName}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-base font-extrabold text-amber-300">
                      {myRank ? `#${myRank}` : 'Unranked'}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-300">
                      {profile.bestScore.toLocaleString()} pts
                    </div>
                  </div>
                </div>
              )}

              {leaderboardLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-300">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-400" aria-hidden="true" />
                  <span>Loading global rankings...</span>
                </div>
              ) : leaderboardError ? (
                <div className="rounded-2xl bg-rose-500/12 border border-rose-400/35 px-4 py-6 text-center text-sm text-rose-200">
                  Could not load rankings right now. Please check your connection.
                </div>
              ) : leaderboard.length === 0 ? (
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-8 text-center space-y-3">
                  <Trophy className="mx-auto h-9 w-9 text-amber-400/80" aria-hidden="true" />
                  <div className="font-display text-lg font-extrabold text-white">Be the First #1 Racer!</div>
                  <p className="text-xs text-slate-400">
                    Sign in with Google and complete a run to claim the top spot worldwide.
                  </p>
                  {!isSignedIn && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={authBusy}
                      className="touch-manipulation inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-sm font-extrabold text-slate-950 border-2 border-slate-950 cursor-pointer"
                    >
                      <LogIn className="h-4 w-4" aria-hidden="true" />
                      <span>Sign in with Google</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5" data-testid="leaderboard-list">
                  {leaderboard.map((entry, idx) => {
                    const rank = idx + 1;
                    const isMe = profile?.userId === entry.userId;
                    const rankBadgeClass =
                      rank === 1
                        ? 'bg-amber-400 text-slate-950 border-slate-950'
                        : rank === 2
                        ? 'bg-slate-200 text-slate-950 border-slate-950'
                        : rank === 3
                        ? 'bg-orange-400 text-slate-950 border-slate-950'
                        : 'bg-slate-800 text-slate-200 border-white/15';

                    return (
                      <div
                        key={entry.userId}
                        className={`flex items-center gap-3 rounded-2xl px-3 py-2 border transition-colors ${
                          isMe
                            ? 'bg-amber-400/15 border-amber-400/70'
                            : 'bg-slate-900/90 border-white/10'
                        }`}
                      >
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono-num text-xs font-extrabold ${rankBadgeClass}`}
                        >
                          {rank}
                        </div>

                        {entry.photoURL ? (
                          <img
                            src={entry.photoURL}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 shrink-0 rounded-full object-cover border border-white/20"
                          />
                        ) : (
                          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-slate-800 border border-white/20">
                            <AnimalPortrait id={entry.selectedCharacter} className="h-full w-full" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-extrabold text-white truncate">
                              {entry.displayName}
                            </span>
                            {isMe && (
                              <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {BIOME_LABELS[entry.selectedLocation] ?? 'Pokhara'}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono-num text-sm font-extrabold text-amber-300">
                            {entry.bestScore.toLocaleString()}
                          </div>
                          <div className="font-mono-num text-[11px] text-sky-300">
                            {entry.bestDistance}m
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!isSignedIn && leaderboard.length > 0 && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={authBusy}
                    className="touch-manipulation inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 border-2 border-slate-950 cursor-pointer"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>Sign in to Join Leaderboard</span>
                  </button>
                </div>
              )}
            </>
          )}

          {tab === 'history' && (
            <>
              {!isSignedIn ? (
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-8 text-center space-y-3">
                  <History className="mx-auto h-9 w-9 text-sky-300" aria-hidden="true" />
                  <div className="font-display text-lg font-extrabold text-white">Cloud Run History</div>
                  <p className="text-xs text-slate-400">
                    Sign in with Google to save every run and view your history on any device.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={authBusy}
                    className="touch-manipulation inline-flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-sm font-extrabold text-slate-950 border-2 border-slate-950 cursor-pointer"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>Sign in with Google</span>
                  </button>
                </div>
              ) : runsLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-300">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-400" aria-hidden="true" />
                  <span>Loading your recent runs...</span>
                </div>
              ) : recentRuns.length === 0 ? (
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-8 text-center text-sm text-slate-300">
                  No cloud runs recorded yet. Complete a run to see your history here!
                </div>
              ) : (
                <div className="space-y-1.5">
                  {recentRuns.map((run) => (
                    <div
                      key={run.runId}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-white/10 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-slate-800 border border-white/15">
                          <AnimalPortrait id={run.character} className="h-full w-full" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-white truncate">
                            {run.distance}m · {BIOME_LABELS[run.biome] ?? run.biome}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {run.coins} coins · {run.maxCombo}x combo · {formatRelativeTime(run.createdAtMs)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-sm font-extrabold text-amber-300">
                          {run.score.toLocaleString()}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400">pts</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'account' && (
            <>
              {!authReady ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-300">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-400" aria-hidden="true" />
                  <span>Connecting to online services...</span>
                </div>
              ) : !isSignedIn ? (
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-5 py-7 text-center space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/20 border-2 border-sky-400/50 text-sky-300">
                    <Cloud className="h-7 w-7" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-xl font-extrabold text-white">
                      Play Completely Online
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Sign in with Google to sync your coins, unlocked racers, countries, settings, and compete live on the global leaderboard across all devices.
                    </p>
                  </div>
                  {authError && (
                    <p className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
                      {authError}
                    </p>
                  )}
                  <button
                    type="button"
                    data-testid="google-signin-btn"
                    onClick={onSignIn}
                    disabled={authBusy}
                    className="touch-manipulation inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 px-5 py-3 font-display text-base font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_4px_0_#0f172a] cursor-pointer"
                  >
                    {authBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <LogIn className="h-5 w-5" aria-hidden="true" />
                    )}
                    <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                profile && (
                  <div className="space-y-3">
                    {/* Profile Card */}
                    <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-4 flex items-center gap-3.5">
                      {profile.photoURL ? (
                        <img
                          src={profile.photoURL}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-14 w-14 shrink-0 rounded-2xl object-cover border-2 border-amber-400"
                        />
                      ) : (
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-slate-800 border-2 border-amber-400">
                          <AnimalPortrait id={profile.selectedCharacter} className="h-full w-full" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        {editingName ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={nameDraft}
                              maxLength={MAX_DISPLAY_NAME_LENGTH}
                              onChange={(e) => setNameDraft(e.target.value)}
                              className="w-full rounded-lg bg-slate-800 border border-amber-400/60 px-2.5 py-1.5 text-sm font-bold text-white outline-none"
                              aria-label="Racer display name"
                            />
                            <button
                              type="button"
                              disabled={savingName}
                              onClick={() => void handleSaveName()}
                              aria-label="Save racer name"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-slate-950 cursor-pointer"
                            >
                              {savingName ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <Check className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="font-display text-lg font-extrabold text-white truncate">
                              {profile.displayName}
                            </span>
                            <button
                              type="button"
                              aria-label="Edit display name"
                              onClick={() => {
                                setNameDraft(profile.displayName);
                                setEditingName(true);
                              }}
                              className="rounded-lg bg-slate-800 hover:bg-slate-700 p-1 text-slate-300 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        {userEmail && (
                          <div className="text-xs text-slate-400 truncate mt-0.5">{userEmail}</div>
                        )}
                      </div>
                    </div>

                    {/* Lifetime Cloud Stats */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Best Score
                        </div>
                        <div className="mt-0.5 font-mono-num text-xl font-extrabold text-amber-300">
                          {profile.bestScore.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Best Distance
                        </div>
                        <div className="mt-0.5 font-mono-num text-xl font-extrabold text-sky-300">
                          {profile.bestDistance}m
                        </div>
                      </div>
                      <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Cloud Runs
                        </div>
                        <div className="mt-0.5 font-mono-num text-xl font-extrabold text-white">
                          {profile.totalRuns}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Unlocked
                        </div>
                        <div className="mt-0.5 font-mono-num text-sm font-extrabold text-emerald-300">
                          {profile.unlockedCharacters.length}/{SHOP_CHARACTERS.length} Racers ·{' '}
                          {profile.unlockedLocations.length}/{SHOP_LOCATIONS.length} Maps
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="google-signout-btn"
                      onClick={onSignOut}
                      disabled={authBusy}
                      className="touch-manipulation inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/15 px-4 py-2.5 text-sm font-bold text-slate-200 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-slate-950/70 px-5 py-2.5">
          <div className="text-[11px] text-slate-400">
            {leaderboard.length} player{leaderboard.length === 1 ? '' : 's'} ranked online
          </div>
          <button
            type="button"
            data-testid="done-online"
            onClick={onClose}
            className="touch-manipulation inline-flex items-center justify-center rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a] px-6 py-2 font-display text-sm sm:text-base font-extrabold active:scale-95 transition-transform cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
