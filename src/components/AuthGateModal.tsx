import React from 'react';
import { Loader2, Trophy, UserRound } from 'lucide-react';

interface AuthGateModalProps {
  open: boolean;
  authBusy: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onPlayAsGuest: () => void;
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  open,
  authBusy,
  authError,
  onGoogleSignIn,
  onPlayAsGuest,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-gate-title"
      data-testid="auth-gate-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
    >
      <div className="relative w-full max-w-sm rounded-3xl bg-slate-900/95 border-[3px] border-slate-950 shadow-[0_14px_36px_rgba(2,6,23,0.72),0_6px_0_#0f172a] p-6 text-center text-white">
        {/* Crisp top accent crest */}
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 border-[3px] border-slate-950 shadow-[0_4px_0_#0f172a]">
          <Trophy className="h-6 w-6 text-slate-950" aria-hidden="true" />
        </div>

        <h2
          id="auth-gate-title"
          className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-amber-300 hud-stroke-sm"
        >
          Ready to Surf?
        </h2>

        <p className="mt-1.5 text-sm font-medium text-sky-100/90 leading-snug">
          Sign in with Google to save coins &amp; climb the global leaderboard, or jump right in as a Guest.
        </p>

        {authError && (
          <div
            role="alert"
            className="mt-4 rounded-2xl bg-rose-500/20 border border-rose-400/50 px-3.5 py-2.5 text-xs font-semibold text-rose-100 text-left leading-snug"
          >
            {authError}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            disabled={authBusy}
            data-testid="auth-gate-google-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onGoogleSignIn();
            }}
            className="touch-manipulation w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-white hover:bg-slate-100 disabled:opacity-70 text-slate-950 font-display text-base sm:text-lg font-extrabold px-5 py-3.5 border-[3px] border-slate-950 shadow-[0_5px_0_#0f172a] active:translate-y-[2px] active:shadow-[0_3px_0_#0f172a] transition-all cursor-pointer"
          >
            {authBusy ? (
              <Loader2 className="h-5 w-5 animate-spin text-slate-700 shrink-0" aria-hidden="true" />
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
            )}
            <span>{authBusy ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            disabled={authBusy}
            data-testid="auth-gate-guest-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayAsGuest();
            }}
            className="touch-manipulation w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-400 hover:bg-sky-300 disabled:opacity-70 text-slate-950 font-display text-base sm:text-lg font-extrabold px-5 py-3 border-[3px] border-slate-950 shadow-[0_5px_0_#0f172a] active:translate-y-[2px] active:shadow-[0_3px_0_#0f172a] transition-all cursor-pointer"
          >
            <UserRound className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Play as Guest</span>
          </button>
        </div>

        <p className="mt-4 text-xs font-medium text-slate-300/85">
          Guest progress stays on this device only. You can sign in anytime.
        </p>
      </div>
    </div>
  );
};
