import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        data-testid="pwa-install-btn"
        aria-label="Install Kharayo Surf App"
        onClick={(e) => {
          e.currentTarget.blur();
          void handleClick();
        }}
        className="pointer-events-auto touch-manipulation inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 px-2.5 py-1 text-xs font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_2px_0_#0f172a] transition-transform"
      >
        <Download className="h-3.5 w-3.5 stroke-[2.6]" aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-slate-950/75 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install Kharayo Surf"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 text-left text-white border-2 border-slate-700 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="Kharayo Surf icon"
                  className="h-11 w-11 rounded-xl border-2 border-slate-700"
                />
                <div>
                  <h3 className="font-display text-lg font-extrabold leading-tight">
                    Install Kharayo Surf
                  </h3>
                  <p className="text-xs text-slate-300">Play offline anytime on your device</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-2 rounded-xl bg-slate-800/80 p-3.5 text-xs text-slate-200">
                <p className="flex items-center gap-2 font-semibold text-white">
                  <Share className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>1. Tap the Share icon in Safari.</span>
                </p>
                <p className="flex items-center gap-2 font-semibold text-white">
                  <Smartphone className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>2. Scroll down and tap Add to Home Screen.</span>
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2 rounded-xl bg-slate-800/80 p-3.5 text-xs text-slate-200">
                <p className="font-semibold text-white">
                  1. Open your browser menu or click the Install icon in the address bar.
                </p>
                <p className="font-semibold text-white">
                  2. Choose Install Kharayo Surf or Add to Home Screen.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl bg-amber-400 hover:bg-amber-300 py-2.5 font-display text-sm font-extrabold text-slate-950 border-2 border-slate-950 shadow-[0_3px_0_#0f172a]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      data-testid="offline-indicator"
      className="fixed bottom-3 left-3 z-40 pointer-events-none flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 border border-slate-950 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Offline Mode</span>
    </div>
  );
};
