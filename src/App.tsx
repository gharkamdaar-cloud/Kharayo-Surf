import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { KharayoGameEngine } from './game/engine';
import {
  addCoinsToBank,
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
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  distance: 0,
  bestDistance: 0,
  coins: 0,
  combo: 1,
  hearts: MAX_HEARTS,
  maxHearts: MAX_HEARTS,
  boostCharge: 0,
  isBoosting: false,
  biome: 'lake',
  score: 0,
  bestScore: 0,
  nearMissCount: 0,
  speedKmh: 48,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KharayoGameEngine | null>(null);

  const [progress, setProgress] = useState<PlayerProgress>(() => loadPlayerProgress());
  const [shopOpen, setShopOpen] = useState(false);
  const [gameState, setGameState] = useState<GameState>('title');
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initial = loadPlayerProgress();
    return {
      ...INITIAL_HUD,
      bestDistance: initial.bestDistance,
      bestScore: initial.bestScore,
      biome: initial.selectedLocation,
    };
  });
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = loadPlayerProgress();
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
        initialLocation: initial.selectedLocation,
      }
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startRun();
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

  const handleJump = () => {
    engineRef.current?.triggerJump();
  };

  const handleBoost = () => {
    engineRef.current?.activateManualBoost();
  };

  useEffect(() => {
    engineRef.current?.setCharacter(progress.selectedCharacter);
  }, [progress.selectedCharacter]);

  useEffect(() => {
    engineRef.current?.setStartLocation(progress.selectedLocation);
  }, [progress.selectedLocation]);

  const handleSelectCharacter = (characterId: CharacterId) => {
    const res = purchaseOrSelectCharacter(progress, characterId);
    if (!res.ok) return;
    savePlayerProgress(res.progress);
    setProgress(res.progress);
    engineRef.current?.setCharacter(characterId);
  };

  const handleSelectLocation = (locationId: BiomeType) => {
    const res = purchaseOrSelectLocation(progress, locationId);
    if (!res.ok) return;
    savePlayerProgress(res.progress);
    setProgress(res.progress);
    engineRef.current?.setStartLocation(locationId);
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
          muted={muted}
          onStart={handleStart}
          onOpenShop={() => setShopOpen(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onPause={handlePause}
          onRestart={handleStart}
          onToggleMute={handleToggleMute}
          onJump={handleJump}
          onBoost={handleBoost}
        />
      )}

      {(gameState === 'paused' || gameState === 'gameover') && !shopOpen && (
        <StatusModal
          gameState={gameState}
          summary={summary}
          coinsBank={progress.coinsBank}
          onResume={handleResume}
          onRestart={handleStart}
          onOpenShop={() => setShopOpen(true)}
          onTitle={handleTitle}
        />
      )}

      <ShopModal
        open={shopOpen}
        progress={progress}
        onClose={() => setShopOpen(false)}
        onSelectCharacter={handleSelectCharacter}
        onSelectLocation={handleSelectLocation}
      />
    </main>
  );
}
