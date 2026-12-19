import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LeaderboardModal, type OnlineModalTab } from './components/LeaderboardModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import type { MusicPlaybackStatus } from './game/audio';
import { KharayoGameEngine } from './game/engine';
import {
  computePlayerRank,
  type CloudRunRecord,
  type CloudUserProfile,
  type LeaderboardEntryData,
} from './game/onlineRules';
import {
  addCoinsToBank,
  AUTO_WEATHER_INTERVAL_MS,
  getNextWeather,
  loadGameSettings,
  loadPlayerProgress,
  MAX_HEARTS,
  purchaseOrSelectCharacter,
  purchaseOrSelectLocation,
  saveGameSettings,
  savePlayerProgress,
} from './game/rules';
import type {
  BiomeType,
  CharacterId,
  GameSettings,
  GameState,
  HudSnapshot,
  PlayerProgress,
  RunSummary,
  WeatherType,
} from './game/types';
import { auth } from './lib/firebase';
import {
  fetchRecentRuns,
  recordCompletedRun,
  saveCloudSettings,
  signInWithGoogle,
  signOutPlayer,
  subscribeLeaderboard,
  syncOnSignIn,
  syncProfileAndShop,
} from './lib/onlineService';

const INITIAL_HUD: HudSnapshot = {
  distance: 0,
  bestDistance: 0,
  coins: 0,
  combo: 1,
  hearts: MAX_HEARTS,
  maxHearts: MAX_HEARTS,
  boostCharge: 1,
  isBoosting: false,
  boostRemainingSec: 0,
  boostDurationSec: 4,
  isRocketFlying: false,
  rocketRemainingSec: 0,
  rocketDurationSec: 6.5,
  isMagnetActive: false,
  magnetRemainingSec: 0,
  magnetDurationSec: 8.5,
  hasShield: false,
  shieldRemainingSec: 0,
  shieldDurationSec: 10,
  biome: 'lake',
  weather: 'sunny',
  score: 0,
  bestScore: 0,
  nearMissCount: 0,
  speedKmh: 48,
};

function resolveInitialWeather(): WeatherType {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('weather');
    if (param === 'sunny' || param === 'windy' || param === 'rainy') {
      return param;
    }
  }
  return 'sunny';
}

function resolveInitialLocation(fallback: BiomeType): BiomeType {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('location');
    if (param === 'lake' || param === 'city' || param === 'china' || param === 'india' || param === 'america') {
      return param;
    }
  }
  return fallback;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KharayoGameEngine | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(() => {
    const loaded = loadPlayerProgress();
    return {
      ...loaded,
      selectedLocation: resolveInitialLocation(loaded.selectedLocation),
    };
  });
  const [weather, setWeather] = useState<WeatherType>(() => resolveInitialWeather());
  const [weatherResetTick, setWeatherResetTick] = useState(0);
  const [shopOpen, setShopOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const resumeAfterSettingsRef = useRef(false);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [musicStatus, setMusicStatus] = useState<MusicPlaybackStatus>({
    externalMissing: false,
    customTrackName: null,
  });
  const [gameState, setGameState] = useState<GameState>('title');
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initial = loadPlayerProgress();
    return {
      ...INITIAL_HUD,
      bestDistance: initial.bestDistance,
      bestScore: initial.bestScore,
      biome: resolveInitialLocation(initial.selectedLocation),
      weather: resolveInitialWeather(),
    };
  });
  const [summary, setSummary] = useState<RunSummary | null>(null);

  // Online / Firebase state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CloudUserProfile | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [onlineModalOpen, setOnlineModalOpen] = useState(false);
  const [onlineModalTab, setOnlineModalTab] = useState<OnlineModalTab>('leaderboard');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntryData[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [recentRuns, setRecentRuns] = useState<CloudRunRecord[]>([]);
  const [runsLoading, setRunsLoading] = useState(false);

  const userRef = useRef<User | null>(null);
  const profileRef = useRef<CloudUserProfile | null>(null);
  const progressRef = useRef<PlayerProgress>(progress);
  const settingsRef = useRef<GameSettings>(settings);
  const settingsSyncTimerRef = useRef<number | null>(null);
  const lastRunBiomeRef = useRef<BiomeType>(progress.selectedLocation);
  const lastRunCharRef = useRef<CharacterId>(progress.selectedCharacter);
  const lastRunCoinsRef = useRef<number>(0);

  userRef.current = user;
  profileRef.current = profile;
  progressRef.current = progress;
  settingsRef.current = settings;

  // Live Global Leaderboard subscription (bounded to top 25, zero PII)
  useEffect(() => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    const unsub = subscribeLeaderboard(
      25,
      (rows) => {
        setLeaderboard(rows);
        setLeaderboardLoading(false);
      },
      (err) => {
        setLeaderboardError(err.message);
        setLeaderboardLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Auth Readiness Gate + Automatic Cloud Sync on Sign-In
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);
      if (!nextUser) {
        setProfile(null);
        setRecentRuns([]);
        return;
      }

      setCloudSyncing(true);
      void syncOnSignIn(nextUser, progressRef.current, settingsRef.current)
        .then((synced) => {
          setProfile(synced.profile);
          savePlayerProgress(synced.progress);
          setProgress(synced.progress);
          const cleanSettings = saveGameSettings(synced.settings);
          setSettings(cleanSettings);
          engineRef.current?.applySettings(cleanSettings);
        })
        .catch((err) => {
          console.error('Cloud sync on sign-in failed:', err);
          setAuthError('Could not sync cloud save right now.');
        })
        .finally(() => {
          setCloudSyncing(false);
        });
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    return () => {
      if (settingsSyncTimerRef.current !== null) {
        window.clearTimeout(settingsSyncTimerRef.current);
      }
    };
  }, []);

  const queueCloudSettingsSync = useCallback((nextSettings: GameSettings) => {
    if (!userRef.current || !profileRef.current) return;
    if (settingsSyncTimerRef.current !== null) {
      window.clearTimeout(settingsSyncTimerRef.current);
    }
    settingsSyncTimerRef.current = window.setTimeout(() => {
      const currentUser = userRef.current;
      if (!currentUser || !profileRef.current) return;
      void saveCloudSettings(currentUser, nextSettings).catch((err) => {
        console.error('Cloud settings sync failed:', err);
      });
    }, 1500);
  }, []);

  const refreshRecentRuns = useCallback(() => {
    const currentUser = userRef.current;
    if (!currentUser) return;
    setRunsLoading(true);
    void fetchRecentRuns(currentUser.uid, 20)
      .then((rows) => setRecentRuns(rows))
      .catch((err) => console.error('Failed to load recent runs:', err))
      .finally(() => setRunsLoading(false));
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = loadPlayerProgress();
    const initialLoc = resolveInitialLocation(initial.selectedLocation);
    const engine = new KharayoGameEngine(
      container,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onStateChange: (nextState, runSummary) => {
          setGameState(nextState);
          if (runSummary) {
            setSummary(runSummary);
            const updatedProgress: PlayerProgress = {
              ...progressRef.current,
              bestDistance: Math.max(progressRef.current.bestDistance, runSummary.bestDistance),
              bestScore: Math.max(progressRef.current.bestScore, runSummary.bestScore),
            };
            savePlayerProgress(updatedProgress);
            setProgress(updatedProgress);

            const activeUser = userRef.current;
            const activeProfile = profileRef.current;
            if (activeUser && activeProfile) {
              const earnedDelta = lastRunCoinsRef.current;
              lastRunCoinsRef.current = 0;
              setCloudSyncing(true);
              const baseProfile: CloudUserProfile = {
                ...activeProfile,
                totalCoinsEarned: activeProfile.totalCoinsEarned + Math.max(0, earnedDelta),
              };
              void recordCompletedRun(
                activeUser,
                baseProfile,
                runSummary,
                lastRunBiomeRef.current,
                lastRunCharRef.current,
                updatedProgress
              )
                .then((nextProf) => setProfile(nextProf))
                .catch((err) => console.error('Failed to sync completed run:', err))
                .finally(() => setCloudSyncing(false));
            }
          }
        },
        onCoinsEarned: (earned) => {
          lastRunCoinsRef.current += Math.max(0, Math.round(earned));
          setProgress((prev) => savePlayerProgress(addCoinsToBank(prev, earned)));
        },
        onMuteChange: (nextMuted) => {
          setSettings((prev) => saveGameSettings({ ...prev, muted: nextMuted }));
        },
        onMusicStatusChange: (status) => {
          setMusicStatus(status);
        },
      },
      {
        initialCharacter: initial.selectedCharacter,
        initialLocation: initialLoc,
        initialWeather: weather,
        initialSettings: settings,
      }
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startRun();
      if (params.get('rocket') === '1') {
        engine.activateRocketFlight();
      }
      if (params.get('magnet') === '1') {
        engine.activateMagnet();
      }
      if (params.get('shield') === '1') {
        engine.activateShield();
      }
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    setShopOpen(false);
    setOnlineModalOpen(false);
    lastRunBiomeRef.current = progressRef.current.selectedLocation;
    lastRunCharRef.current = progressRef.current.selectedCharacter;
    lastRunCoinsRef.current = 0;
    engineRef.current?.startRun();
  };

  const handlePause = () => {
    engineRef.current?.pauseGame();
  };

  const handleResume = () => {
    engineRef.current?.resumeGame();
  };

  const handleTitle = () => {
    setShopOpen(false);
    engineRef.current?.returnToTitle();
  };

  const handleToggleMute = () => {
    if (!engineRef.current) return;
    const nextMuted = engineRef.current.toggleMute();
    setSettings((prev) => saveGameSettings({ ...prev, muted: nextMuted }));
  };

  const handleSettingsChange = (next: GameSettings) => {
    const clean = saveGameSettings(next);
    setSettings(clean);
    engineRef.current?.applySettings(clean);
    queueCloudSettingsSync(clean);
  };

  const handleOpenSettings = () => {
    engineRef.current?.playUiClick();
    if (gameState === 'playing') {
      resumeAfterSettingsRef.current = true;
      engineRef.current?.pauseGame();
    } else {
      resumeAfterSettingsRef.current = false;
    }
    setSettingsOpen(true);
  };

  const handleCloseSettings = () => {
    engineRef.current?.playUiClick();
    setSettingsOpen(false);
    if (resumeAfterSettingsRef.current) {
      resumeAfterSettingsRef.current = false;
      engineRef.current?.resumeGame();
    }
  };

  const handleSelectWeather = (nextWeather: WeatherType) => {
    engineRef.current?.playUiClick();
    setWeather(nextWeather);
    setWeatherResetTick((t) => t + 1);
  };

  const handlePreviewSfx = () => {
    engineRef.current?.previewSfx();
  };

  const handleUploadMusic = (file: File) => {
    if (!engineRef.current) return;
    void engineRef.current.loadCustomMusicFile(file).then(() => {
      const next = saveGameSettings({ ...settings, muted: false, musicTrack: 'coastal' });
      setSettings(next);
      engineRef.current?.applySettings(next);
    });
  };

  useEffect(() => {
    engineRef.current?.setCharacter(progress.selectedCharacter);
  }, [progress.selectedCharacter]);

  useEffect(() => {
    engineRef.current?.setStartLocation(progress.selectedLocation);
  }, [progress.selectedLocation]);

  const handleSelectCharacter = (characterId: CharacterId) => {
    const wasUnlocked = progress.unlockedCharacters.includes(characterId);
    const res = purchaseOrSelectCharacter(progress, characterId);
    if (!res.ok) return;
    savePlayerProgress(res.progress);
    setProgress(res.progress);
    engineRef.current?.setCharacter(characterId);
    engineRef.current?.playShopFeedback(wasUnlocked ? 'equip' : 'unlock');
    if (userRef.current && profileRef.current) {
      setCloudSyncing(true);
      void syncProfileAndShop(userRef.current, profileRef.current, res.progress)
        .then((nextProf) => setProfile(nextProf))
        .catch((err) => console.error('Shop character sync failed:', err))
        .finally(() => setCloudSyncing(false));
    }
  };

  const handleSelectLocation = (locationId: BiomeType) => {
    const wasUnlocked = progress.unlockedLocations.includes(locationId);
    const res = purchaseOrSelectLocation(progress, locationId);
    if (!res.ok) return;
    savePlayerProgress(res.progress);
    setProgress(res.progress);
    engineRef.current?.setStartLocation(locationId);
    engineRef.current?.playShopFeedback(wasUnlocked ? 'equip' : 'unlock');
    if (userRef.current && profileRef.current) {
      setCloudSyncing(true);
      void syncProfileAndShop(userRef.current, profileRef.current, res.progress)
        .then((nextProf) => setProfile(nextProf))
        .catch((err) => console.error('Shop location sync failed:', err))
        .finally(() => setCloudSyncing(false));
    }
  };

  const handleOpenOnline = (tab: OnlineModalTab) => {
    engineRef.current?.playUiClick();
    setOnlineModalTab(tab);
    setOnlineModalOpen(true);
  };

  const handleCloseOnline = () => {
    engineRef.current?.playUiClick();
    setOnlineModalOpen(false);
  };

  const handleGoogleSignIn = () => {
    setAuthBusy(true);
    setAuthError(null);
    void signInWithGoogle()
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
        if (!msg.includes('popup-closed-by-user')) {
          setAuthError('Google sign-in failed. Please allow popups and try again.');
        }
      })
      .finally(() => {
        setAuthBusy(false);
      });
  };

  const handleGoogleSignOut = () => {
    setAuthBusy(true);
    void signOutPlayer()
      .catch((err) => console.error('Sign-out failed:', err))
      .finally(() => setAuthBusy(false));
  };

  const handleRenamePlayer = async (newName: string) => {
    if (!userRef.current || !profileRef.current) return;
    setCloudSyncing(true);
    try {
      const nextProf = await syncProfileAndShop(
        userRef.current,
        profileRef.current,
        progressRef.current,
        { displayNameOverride: newName }
      );
      setProfile(nextProf);
    } finally {
      setCloudSyncing(false);
    }
  };

  useEffect(() => {
    engineRef.current?.setWeather(weather);
  }, [weather]);

  useEffect(() => {
    if (!settings.autoWeather || (gameState !== 'title' && gameState !== 'playing')) return;
    const intervalMs =
      typeof window !== 'undefined' &&
      Number(new URLSearchParams(window.location.search).get('weatherIntervalMs')) >= 500
        ? Number(new URLSearchParams(window.location.search).get('weatherIntervalMs'))
        : AUTO_WEATHER_INTERVAL_MS;

    const timerId = window.setInterval(() => {
      setWeather((prev) => getNextWeather(prev));
    }, intervalMs);

    return () => window.clearInterval(timerId);
  }, [gameState, weatherResetTick, settings.autoWeather]);

  const handleCycleWeather = () => {
    engineRef.current?.playUiClick();
    setWeather((prev) => getNextWeather(prev));
    setWeatherResetTick((t) => t + 1);
  };

  const handleOpenShop = () => {
    engineRef.current?.playUiClick();
    setShopOpen(true);
  };

  const handleCloseShop = () => {
    engineRef.current?.playUiClick();
    setShopOpen(false);
  };

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden select-none touch-none bg-[#1c2f42]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 h-full w-full touch-none"
      />
      {/* Subtle cinematic vignette framing (pure CSS, zero GPU blur cost) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(7,20,38,0.28)_100%)]"
      />

      {gameState === 'title' && (
        <TitleScreen
          bestDistance={progress.bestDistance}
          bestScore={progress.bestScore}
          coinsBank={progress.coinsBank}
          selectedCharacter={progress.selectedCharacter}
          selectedLocation={progress.selectedLocation}
          weather={weather}
          autoWeather={settings.autoWeather}
          showControlHints={settings.showControlHints}
          muted={settings.muted}
          playerName={profile?.displayName ?? user?.displayName ?? null}
          playerPhotoUrl={profile?.photoURL ?? user?.photoURL ?? null}
          playerRank={computePlayerRank(leaderboard, profile?.userId)}
          onStart={handleStart}
          onOpenShop={handleOpenShop}
          onOpenSettings={handleOpenSettings}
          onOpenLeaderboard={() => handleOpenOnline('leaderboard')}
          onOpenAccount={() => handleOpenOnline('account')}
          onToggleMute={handleToggleMute}
          onCycleWeather={handleCycleWeather}
        />
      )}

      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          onPause={handlePause}
          onRestart={handleStart}
          onToggleMute={handleToggleMute}
          onOpenSettings={handleOpenSettings}
          onCycleWeather={handleCycleWeather}
        />
      )}

      {(gameState === 'paused' || gameState === 'gameover') && !shopOpen && !settingsOpen && !onlineModalOpen && (
        <StatusModal
          gameState={gameState}
          summary={summary}
          coinsBank={progress.coinsBank}
          isOnlineSynced={Boolean(user && profile)}
          onResume={handleResume}
          onRestart={handleStart}
          onOpenShop={handleOpenShop}
          onOpenSettings={handleOpenSettings}
          onOpenLeaderboard={() => handleOpenOnline('leaderboard')}
          onTitle={handleTitle}
        />
      )}

      <ShopModal
        open={shopOpen}
        progress={progress}
        onClose={handleCloseShop}
        onSelectCharacter={handleSelectCharacter}
        onSelectLocation={handleSelectLocation}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        weather={weather}
        musicStatus={musicStatus}
        onClose={handleCloseSettings}
        onChange={handleSettingsChange}
        onSelectWeather={handleSelectWeather}
        onPreviewSfx={handlePreviewSfx}
        onUploadMusic={handleUploadMusic}
      />

      <LeaderboardModal
        open={onlineModalOpen}
        initialTab={onlineModalTab}
        authReady={authReady}
        isSignedIn={Boolean(user)}
        userEmail={user?.email ?? null}
        profile={profile}
        cloudSyncing={cloudSyncing}
        authBusy={authBusy}
        authError={authError}
        leaderboard={leaderboard}
        leaderboardLoading={leaderboardLoading}
        leaderboardError={leaderboardError}
        recentRuns={recentRuns}
        runsLoading={runsLoading}
        onClose={handleCloseOnline}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onRename={handleRenamePlayer}
        onRefreshRuns={refreshRecentRuns}
      />

      <OfflineIndicator />
    </main>
  );
}
