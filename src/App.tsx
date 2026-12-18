import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { KharayoGameEngine } from './game/engine';
import {
  addCoinsToBank,
  AUTO_WEATHER_INTERVAL_MS,
  getNextWeather,
  loadPlayerProgress,
  MAX_HEARTS,
  purchaseOrSelectCharacter,
  purchaseOrSelectLocation,
  savePlayerProgress,
} from './game/rules';
import type {
  BiomeType,
  CharacterId,
  GameState,
  HudSnapshot,
  PlayerProgress,
  RunSummary,
  WeatherType,
} from './game/types';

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
  const [muted, setMuted] = useState(false);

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
            setProgress((prev) => {
              const updated: PlayerProgress = {
                ...prev,
                bestDistance: Math.max(prev.bestDistance, runSummary.bestDistance),
                bestScore: Math.max(prev.bestScore, runSummary.bestScore),
              };
              return savePlayerProgress(updated);
            });
          }
        },
        onCoinsEarned: (earned) => {
          setProgress((prev) => savePlayerProgress(addCoinsToBank(prev, earned)));
        },
      },
      {
        initialCharacter: initial.selectedCharacter,
        initialLocation: initialLoc,
        initialWeather: weather,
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
    setMuted(engineRef.current.toggleMute());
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
  };

  const handleSelectLocation = (locationId: BiomeType) => {
    const wasUnlocked = progress.unlockedLocations.includes(locationId);
    const res = purchaseOrSelectLocation(progress, locationId);
    if (!res.ok) return;
    savePlayerProgress(res.progress);
    setProgress(res.progress);
    engineRef.current?.setStartLocation(locationId);
    engineRef.current?.playShopFeedback(wasUnlocked ? 'equip' : 'unlock');
  };

  useEffect(() => {
    engineRef.current?.setWeather(weather);
  }, [weather]);

  useEffect(() => {
    if (gameState !== 'title' && gameState !== 'playing') return;
    const intervalMs =
      typeof window !== 'undefined' &&
      Number(new URLSearchParams(window.location.search).get('weatherIntervalMs')) >= 500
        ? Number(new URLSearchParams(window.location.search).get('weatherIntervalMs'))
        : AUTO_WEATHER_INTERVAL_MS;

    const timerId = window.setInterval(() => {
      setWeather((prev) => getNextWeather(prev));
    }, intervalMs);

    return () => window.clearInterval(timerId);
  }, [gameState, weatherResetTick]);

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

      {gameState === 'title' && (
        <TitleScreen
          bestDistance={progress.bestDistance}
          bestScore={progress.bestScore}
          coinsBank={progress.coinsBank}
          selectedCharacter={progress.selectedCharacter}
          selectedLocation={progress.selectedLocation}
          weather={weather}
          autoWeather={true}
          muted={muted}
          onStart={handleStart}
          onOpenShop={handleOpenShop}
          onToggleMute={handleToggleMute}
          onCycleWeather={handleCycleWeather}
        />
      )}

      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onPause={handlePause}
          onRestart={handleStart}
          onToggleMute={handleToggleMute}
          onCycleWeather={handleCycleWeather}
        />
      )}

      {(gameState === 'paused' || gameState === 'gameover') && !shopOpen && (
        <StatusModal
          gameState={gameState}
          summary={summary}
          coinsBank={progress.coinsBank}
          onResume={handleResume}
          onRestart={handleStart}
          onOpenShop={handleOpenShop}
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

      <OfflineIndicator />
    </main>
  );
}
