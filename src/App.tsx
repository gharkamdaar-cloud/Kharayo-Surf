import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthGateModal } from './components/AuthGateModal';
import { DiamondCheckoutModal } from './components/DiamondCheckoutModal';
import { GameHud } from './components/GameHud';
import { LeaderboardModal, type OnlineModalTab } from './components/LeaderboardModal';
import { LoadingScreen } from './components/LoadingScreen';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import heroDesktopWebp from './assets/images/dragon_menu_desktop_1798132292654.jpg';
import heroMobileWebp from './assets/images/dragon_menu_mobile_1798132293631.jpg';
import type { MusicPlaybackStatus } from './game/audio';
import { preloadCharacterImages } from './game/characterImages';
import { KharayoGameEngine } from './game/engine';
import { preloadLocationImages } from './game/locationImages';
import {
  canStartGame,
  computePlayerRank,
  GUEST_MODE_STORAGE_KEY,
  isAdminEmail,
  shouldShowEntryGate,
  type CloudRunRecord,
  type CloudUserProfile,
  type LeaderboardEntryData,
} from './game/onlineRules';
import {
  addCoinsToBank,
  addDiamondsToBank,
  AUTO_WEATHER_INTERVAL_MS,
  DEMON_CLOSE_DURATION_SEC,
  getDiamondPackById,
  getNextWeather,
  loadGameSettings,
  loadPlayerProgress,
  MAX_HEARTS,
  purchaseOrSelectCharacter,
  purchaseOrSelectLocation,
  purchaseOrSelectTube,
  saveGameSettings,
  savePlayerProgress,
} from './game/rules';
import type {
  BiomeType,
  CharacterId,
  DiamondPackItem,
  GamePromptEvent,
  GameSettings,
  GameState,
  HudSnapshot,
  PaymentGatewayConfig,
  PaymentMethod,
  PaymentOrderRecord,
  PlayerProgress,
  RunSummary,
  TubeId,
  WeatherType,
} from './game/types';
import { auth } from './lib/firebase';
import {
  claimMilestoneDiamond,
  fetchAdminPaymentOrders,
  fetchPaymentGatewayConfig,
  fetchRecentRuns,
  fetchUserPaymentOrders,
  initiateEsewaCheckout,
  recordCompletedRun,
  reviewPaymentOrder,
  saveCloudSettings,
  signInWithGoogle,
  signOutPlayer,
  submitPaymentOrder,
  subscribeLeaderboard,
  subscribeUserDiamonds,
  syncOnSignIn,
  syncProfileAndShop,
} from './lib/onlineService';

const INITIAL_HUD: HudSnapshot = {
  distance: 0,
  bestDistance: 0,
  coins: 0,
  diamonds: 0,
  combo: 1,
  hearts: 2,
  maxHearts: 2,
  demonState: 'far',
  demonCloseSec: 0,
  demonCloseDurationSec: DEMON_CLOSE_DURATION_SEC,
  boostCharge: 0,
  isBoosting: false,
  boostRemainingSec: 0,
  boostDurationSec: 3.2,
  isRocketFlying: false,
  rocketRemainingSec: 0,
  rocketDurationSec: 6.0,
  isMagnetActive: false,
  magnetRemainingSec: 0,
  magnetDurationSec: 8.5,
  hasShield: false,
  shieldRemainingSec: 0,
  shieldDurationSec: 10,
  isWingsActive: false,
  wingsRemainingSec: 0,
  wingsDurationSec: 7.5,
  isOverdriveActive: false,
  overdriveRemainingSec: 0,
  overdriveDurationSec: 6.0,
  biome: 'lake',
  characterId: 'rabbit',
  weather: 'sunny',
  score: 0,
  bestScore: 0,
  nearMissCount: 0,
  speedKmh: 32,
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
  const isAutostart =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';
  const isLoadingPreview =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('loading') === '1';
  const [loadingVisible, setLoadingVisible] = useState(!isAutostart);
  const [loadingFading, setLoadingFading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(isAutostart ? 100 : 18);
  const [loadStage, setLoadStage] = useState(isAutostart ? 'Ready to surf!' : 'Preparing World Tour…');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    if (isAutostart) return true;
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(GUEST_MODE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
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
  const [checkoutPack, setCheckoutPack] = useState<DiamondPackItem | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentGatewayConfig>({
    esewaGatewayEnabled: false,
    esewaEnv: 'uat',
    esewaDisplayId: '',
    esewaAccountName: '',
    bankConfigured: false,
    bankName: '',
    bankAccountName: '',
    bankAccountNumber: '',
    bankBranch: '',
  });
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [milestoneNotice, setMilestoneNotice] = useState<string | null>(null);
  const [gamePrompt, setGamePrompt] = useState<GamePromptEvent | null>(null);
  const [damageFlashKey, setDamageFlashKey] = useState(0);

  const userRef = useRef<User | null>(null);
  const isGuestRef = useRef<boolean>(isGuest);
  const loadingVisibleRef = useRef<boolean>(loadingVisible);
  const profileRef = useRef<CloudUserProfile | null>(null);
  const progressRef = useRef<PlayerProgress>(progress);
  const settingsRef = useRef<GameSettings>(settings);
  const settingsSyncTimerRef = useRef<number | null>(null);
  const milestoneTimerRef = useRef<number | null>(null);
  const promptTimerRef = useRef<number | null>(null);
  const lastRunBiomeRef = useRef<BiomeType>(progress.selectedLocation);
  const lastRunCharRef = useRef<CharacterId>(progress.selectedCharacter);
  const lastRunCoinsRef = useRef<number>(0);

  userRef.current = user;
  isGuestRef.current = isGuest;
  loadingVisibleRef.current = loadingVisible;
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

      setIsGuest(false);
      try {
        window.localStorage.removeItem(GUEST_MODE_STORAGE_KEY);
      } catch {
        // ignore storage errors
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

  // Load public payment display configuration (eSewa / Bank Transfer)
  useEffect(() => {
    void fetchPaymentGatewayConfig().then((cfg) => setPaymentConfig(cfg));
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const payStatus = params.get('payment');
      if (payStatus === 'esewa_verified') {
        const ref = params.get('ref') || '';
        const packId = params.get('pack') || '';
        const pack = getDiamondPackById(packId);
        setPaymentNotice(
          `eSewa payment verified${ref ? ` (Ref: ${ref})` : ''}${pack ? ` for ${pack.name}` : ''}! Your order is ready for confirmation.`
        );
        window.history.replaceState({}, '', window.location.pathname);
      } else if (payStatus === 'esewa_failed') {
        setPaymentNotice('eSewa payment was cancelled or could not be verified. Please try again.');
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, []);

  // Keep verified real-money diamond balance synced in real time when signed in
  useEffect(() => {
    if (!user?.uid) return;
    return subscribeUserDiamonds(user.uid, (nextDiamonds) => {
      setProgress((prev) => {
        if (prev.diamondsBank === nextDiamonds) return prev;
        const updated = { ...prev, diamondsBank: nextDiamonds };
        savePlayerProgress(updated);
        return updated;
      });
    });
  }, [user?.uid]);

  useEffect(() => {
    return () => {
      if (settingsSyncTimerRef.current !== null) {
        window.clearTimeout(settingsSyncTimerRef.current);
      }
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
      if (promptTimerRef.current !== null) {
        window.clearTimeout(promptTimerRef.current);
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

    let cancelled = false;
    let engineInstance: KharayoGameEngine | null = null;
    let fadeTimer: number | null = null;
    let hideTimer: number | null = null;
    let bootTimer: number | null = null;

    const preloadImageUrl = (url: string, timeoutMs = 4000) =>
      new Promise<void>((resolve) => {
        if (typeof Image === 'undefined') {
          resolve();
          return;
        }
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(safetyTimer);
          resolve();
        };
        const safetyTimer = window.setTimeout(done, timeoutMs);
        const img = new Image();
        img.decoding = 'async';
        img.onload = done;
        img.onerror = done;
        img.src = url;
      });

    const mountEngine = () => {
      if (cancelled) return;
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
          onMilestoneDiamond: (earned, milestoneDistance) => {
            if (milestoneTimerRef.current !== null) {
              window.clearTimeout(milestoneTimerRef.current);
            }
            setMilestoneNotice(`+${earned} Diamond · ${milestoneDistance}m!`);
            milestoneTimerRef.current = window.setTimeout(() => {
              setMilestoneNotice(null);
            }, 3400);

            const activeUser = userRef.current;
            if (activeUser && profileRef.current) {
              // Credit optimistically in local view and persist via cooldown-guarded server rule
              setProgress((prev) => savePlayerProgress(addDiamondsToBank(prev, earned)));
              void claimMilestoneDiamond(activeUser);
            } else {
              setProgress((prev) => savePlayerProgress(addDiamondsToBank(prev, earned)));
            }
          },
          onGamePrompt: (prompt) => {
            if (promptTimerRef.current !== null) {
              window.clearTimeout(promptTimerRef.current);
              promptTimerRef.current = null;
            }
            if (prompt.tone === 'danger') {
              setDamageFlashKey((k) => k + 1);
            }
          },
          onMuteChange: (nextMuted) => {
            setSettings((prev) => saveGameSettings({ ...prev, muted: nextMuted }));
          },
          onMusicStatusChange: (status) => {
            setMusicStatus(status);
          },
          canStart: () => !loadingVisibleRef.current && canStartGame(Boolean(userRef.current), isGuestRef.current),
        },
        {
          initialCharacter: initial.selectedCharacter,
          initialTube: initial.selectedTube,
          initialLocation: initialLoc,
          initialWeather: weather,
          initialSettings: settings,
        }
      );
      engineInstance = engine;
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
        if (params.get('wings') === '1') {
          engine.activateWings();
        }
        if (params.get('overdrive') === '1') {
          engine.activateOverdrive();
        }
        if (params.get('diamond') === '1') {
          engine.spawnPreviewDiamond();
        }
        if (params.get('demon') === 'close') {
          engine.triggerDemonClosePreview();
        }
        if (params.get('demon') === 'caught') {
          engine.triggerDemonCaughtPreview();
        }
        setLoadingVisible(false);
        return;
      }

      document.body.dataset.state = 'title';
      if (params.get('loading') === '1') {
        setLoadProgress(68);
        setLoadStage('Building 3D world…');
        return;
      }

      setLoadProgress(88);
      setLoadStage('Warming graphics…');
      bootTimer = window.setTimeout(() => {
        if (cancelled) return;
        engine.warmUp();
        setLoadProgress(100);
        setLoadStage('Ready to surf!');
        fadeTimer = window.setTimeout(() => {
          if (cancelled) return;
          setLoadingFading(true);
          hideTimer = window.setTimeout(() => {
            if (!cancelled) setLoadingVisible(false);
          }, 520);
        }, 520);
      }, 60);
    };

    if (isAutostart) {
      mountEngine();
    } else if (isLoadingPreview) {
      const pctParam = Number(new URLSearchParams(window.location.search).get('pct'));
      const previewPct = Number.isFinite(pctParam) ? Math.max(0, Math.min(100, pctParam)) : 68;
      setLoadProgress(previewPct);
      setLoadStage(
        previewPct >= 95
          ? 'Ready to surf!'
          : previewPct >= 60
          ? 'Building 3D world…'
          : 'Loading racers & routes…'
      );
    } else {
      const startTime = performance.now();
      const heroUrl =
        typeof window !== 'undefined' && window.innerWidth >= 640 ? heroDesktopWebp : heroMobileWebp;
      setLoadProgress(36);
      setLoadStage('Loading racers & routes…');
      preloadCharacterImages();
      preloadLocationImages();
      void preloadImageUrl(heroUrl).then(() => {
        if (cancelled) return;
        setLoadProgress(68);
        setLoadStage('Building 3D world…');
        const elapsed = performance.now() - startTime;
        const waitMs = Math.max(40, 260 - elapsed);
        bootTimer = window.setTimeout(() => {
          window.requestAnimationFrame(mountEngine);
        }, waitMs);
      });
    }

    return () => {
      cancelled = true;
      if (bootTimer !== null) window.clearTimeout(bootTimer);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      engineInstance?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    if (loadingVisibleRef.current) {
      return;
    }
    if (!canStartGame(Boolean(userRef.current), isGuestRef.current)) {
      engineRef.current?.playUiClick();
      return;
    }
    setShopOpen(false);
    setOnlineModalOpen(false);
    lastRunBiomeRef.current = progressRef.current.selectedLocation;
    lastRunCharRef.current = progressRef.current.selectedCharacter;
    lastRunCoinsRef.current = 0;
    engineRef.current?.startRun();
  };

  const handlePlayAsGuest = () => {
    engineRef.current?.playUiClick();
    setAuthError(null);
    setIsGuest(true);
    try {
      window.localStorage.setItem(GUEST_MODE_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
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
    engineRef.current?.setTube(progress.selectedTube);
  }, [progress.selectedTube]);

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

  const handleSelectTube = (tubeId: TubeId) => {
    const wasUnlocked = progress.unlockedTubes.includes(tubeId);
    const res = purchaseOrSelectTube(progress, tubeId);
    if (!res.ok) return;
    savePlayerProgress(res.progress);
    setProgress(res.progress);
    engineRef.current?.setTube(tubeId);
    engineRef.current?.playShopFeedback(wasUnlocked ? 'equip' : 'unlock');
    if (userRef.current && profileRef.current) {
      setCloudSyncing(true);
      void syncProfileAndShop(userRef.current, profileRef.current, res.progress, {
        spentDiamonds: !wasUnlocked && res.currency === 'diamonds',
      })
        .then((nextProf) => setProfile(nextProf))
        .catch((err) => console.error('Shop tube sync failed:', err))
        .finally(() => setCloudSyncing(false));
    }
  };

  const handleSelectLocation = (locationId: BiomeType, currency: 'coins' | 'diamonds' = 'coins') => {
    const wasUnlocked = progress.unlockedLocations.includes(locationId);
    const res = purchaseOrSelectLocation(progress, locationId, currency);
    if (!res.ok) return;
    savePlayerProgress(res.progress);
    setProgress(res.progress);
    engineRef.current?.setStartLocation(locationId);
    engineRef.current?.playShopFeedback(wasUnlocked ? 'equip' : 'unlock');
    if (userRef.current && profileRef.current) {
      setCloudSyncing(true);
      void syncProfileAndShop(userRef.current, profileRef.current, res.progress, {
        spentDiamonds: !wasUnlocked && currency === 'diamonds',
      })
        .then((nextProf) => setProfile(nextProf))
        .catch((err) => console.error('Shop location sync failed:', err))
        .finally(() => setCloudSyncing(false));
    }
  };

  const isAdmin = isAdminEmail(user?.email, user?.emailVerified);

  const refreshPaymentOrders = useCallback(() => {
    const currentUser = userRef.current;
    if (!currentUser) return;
    setOrdersLoading(true);
    const req = isAdminEmail(currentUser.email, currentUser.emailVerified)
      ? fetchAdminPaymentOrders(30)
      : fetchUserPaymentOrders(currentUser.uid, 20);
    void req
      .then((rows) => setPaymentOrders(rows))
      .catch((err) => console.error('Failed to load payment orders:', err))
      .finally(() => setOrdersLoading(false));
  }, []);

  const handleOpenDiamondCheckout = (pack: DiamondPackItem) => {
    engineRef.current?.playUiClick();
    setCheckoutPack(pack);
  };

  const handleSubmitEsewaGateway = async (packId: string) => {
    const currentUser = userRef.current;
    if (!currentUser) throw new Error('Please sign in with Google first.');
    const init = await initiateEsewaCheckout(currentUser, packId);
    // Submit official signed eSewa ePay v2 POST form cleanly
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = init.formUrl;
    form.style.display = 'none';
    for (const [k, v] of Object.entries(init.fields)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = k;
      input.value = String(v);
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  };

  const handleSubmitManualOrder = async (
    packId: string,
    method: PaymentMethod,
    referenceId: string,
    senderInfo: string
  ) => {
    const currentUser = userRef.current;
    if (!currentUser) throw new Error('Please sign in with Google first.');
    const order = await submitPaymentOrder(
      currentUser,
      profileRef.current?.displayName || currentUser.displayName || 'Racer',
      packId,
      method,
      referenceId,
      senderInfo
    );
    setPaymentOrders((prev) => [order, ...prev]);
    engineRef.current?.playShopFeedback('unlock');
    return order;
  };

  const handleReviewPaymentOrder = async (order: PaymentOrderRecord, decision: 'approved' | 'rejected') => {
    const currentUser = userRef.current;
    if (!currentUser) return;
    await reviewPaymentOrder(currentUser, order, decision);
    refreshPaymentOrders();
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
      .catch((err: unknown) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code ?? '')
            : '';
        const msg = err instanceof Error ? err.message : '';
        if (
          code === 'auth/popup-closed-by-user' ||
          code === 'auth/cancelled-popup-request' ||
          msg.includes('popup-closed-by-user') ||
          msg.includes('cancelled-popup-request')
        ) {
          return;
        }
        if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
          setAuthError('Popup was blocked by your browser. Please allow popups for this site and try again.');
        } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
          setAuthError('Sign-in is not authorized for this domain yet. Please open the app from the official link.');
        } else if (
          code === 'auth/operation-not-supported-in-this-environment' ||
          code === 'auth/web-storage-unsupported'
        ) {
          setAuthError('Sign-in popups are not supported in this in-app browser. Please open the game in Chrome or Safari.');
        } else if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
          setAuthError('Network connection error. Please check your internet and try again.');
        } else {
          setAuthError('Google sign-in could not finish. Please try opening the game in Chrome or Safari, allow popups, and try again.');
        }
      })
      .finally(() => {
        setAuthBusy(false);
      });
  };

  const handleGoogleSignOut = () => {
    setAuthBusy(true);
    void signOutPlayer()
      .then(() => {
        setIsGuest(false);
        try {
          window.localStorage.removeItem(GUEST_MODE_STORAGE_KEY);
        } catch {
          // ignore storage errors
        }
        setOnlineModalOpen(false);
      })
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
        className={`absolute inset-0 h-full w-full touch-none transition-opacity duration-300 ${
          loadingVisible && !loadingFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      />
      {/* Subtle cinematic vignette framing (pure CSS, zero GPU blur cost) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(7,20,38,0.28)_100%)]"
      />

      {gameState === 'title' && (!loadingVisible || loadingFading) && (
        <TitleScreen
          bestDistance={progress.bestDistance}
          bestScore={progress.bestScore}
          coinsBank={progress.coinsBank}
          diamondsBank={progress.diamondsBank}
          selectedCharacter={progress.selectedCharacter}
          selectedLocation={progress.selectedLocation}
          weather={weather}
          autoWeather={settings.autoWeather}
          showControlHints={settings.showControlHints}
          muted={settings.muted}
          playerName={profile?.displayName ?? user?.displayName ?? null}
          playerPhotoUrl={profile?.photoURL ?? user?.photoURL ?? null}
          playerRank={computePlayerRank(leaderboard, profile?.userId)}
          isGuest={isGuest}
          onStart={handleStart}
          onOpenShop={handleOpenShop}
          onOpenSettings={handleOpenSettings}
          onOpenLeaderboard={() => handleOpenOnline('leaderboard')}
          onOpenAccount={() => handleOpenOnline('account')}
          onToggleMute={handleToggleMute}
          onCycleWeather={handleCycleWeather}
        />
      )}

      <LoadingScreen
        visible={loadingVisible}
        fadingOut={loadingFading}
        progress={loadProgress}
        stageLabel={loadStage}
        selectedCharacter={progress.selectedCharacter}
        selectedLocation={progress.selectedLocation}
      />

      <AuthGateModal
        open={
          !loadingVisible &&
          gameState === 'title' &&
          !shopOpen &&
          !settingsOpen &&
          !onlineModalOpen &&
          shouldShowEntryGate(authReady, Boolean(user), isGuest, isAutostart)
        }
        authBusy={authBusy}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onPlayAsGuest={handlePlayAsGuest}
      />

      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          milestoneNotice={milestoneNotice}
          gamePrompt={gamePrompt}
          damageFlashKey={damageFlashKey}
          showControlHints={settings.showControlHints}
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
        isSignedIn={Boolean(user)}
        isAdmin={isAdmin}
        orders={paymentOrders}
        ordersLoading={ordersLoading}
        onClose={handleCloseShop}
        onSelectCharacter={handleSelectCharacter}
        onSelectTube={handleSelectTube}
        onSelectLocation={handleSelectLocation}
        onOpenDiamondCheckout={handleOpenDiamondCheckout}
        onRefreshOrders={refreshPaymentOrders}
        onReviewOrder={handleReviewPaymentOrder}
      />

      <DiamondCheckoutModal
        open={Boolean(checkoutPack)}
        pack={checkoutPack}
        isSignedIn={Boolean(user)}
        paymentConfig={paymentConfig}
        authBusy={authBusy}
        onClose={() => setCheckoutPack(null)}
        onSignIn={handleGoogleSignIn}
        onSubmitEsewaGateway={handleSubmitEsewaGateway}
        onSubmitManualOrder={handleSubmitManualOrder}
      />

      {paymentNotice && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] flex items-center justify-between gap-3 rounded-2xl bg-slate-950/95 border-2 border-cyan-400 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-2xl"
        >
          <span>{paymentNotice}</span>
          <button
            type="button"
            onClick={() => setPaymentNotice(null)}
            className="text-cyan-300 hover:text-white font-extrabold shrink-0"
          >
            OK
          </button>
        </div>
      )}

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
