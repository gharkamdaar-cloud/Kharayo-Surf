import type { WaterAnimalCollisionKind } from './rules';
import type { ObstacleKind } from './types';

export type ImpactMaterial = 'metal' | 'wood' | 'stone' | 'splash' | 'organic';

export type SoundImpactKind = ObstacleKind | WaterAnimalCollisionKind | 'wall';

export interface CollisionSoundProfile {
  material: ImpactMaterial;
  subStartHz: number;
  subEndHz: number;
  subGain: number;
  subDurationSec: number;
  crunchCutoffHz: number;
  crunchGain: number;
  crunchDurationSec: number;
  ringHz: number[];
  ringGain: number;
  splashDroplets: number;
  debrisClicks: number;
  duckLevel: number;
  duckDurationSec: number;
}

export interface CoinPitchPlan {
  streakStep: number;
  baseHz: number;
  harmonicHz: number;
  sparkleHz: number | null;
  sparkleGain: number;
  metallicGain: number;
  gainScale: number;
  isStreakMilestone: boolean;
  isJackpotBurst: boolean;
}

export interface NearMissAudioPlan {
  pan: number;
  whooshStartHz: number;
  whooshEndHz: number;
  whooshGain: number;
  whooshDurationSec: number;
  thrillStartHz: number;
  thrillEndHz: number;
  thrillGain: number;
  whistleHz: number | null;
  isHeavyVehicle: boolean;
  duckLevel: number;
}

export const COIN_STREAK_RESET_MS = 920;

const PENTA_COIN_HZ = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98, 1760.0];

const METAL_KINDS = new Set<string>(['bus', 'car', 'bike', 'train']);
const WOOD_KINDS = new Set<string>(['fence']);
const STONE_KINDS = new Set<string>(['boulder', 'stupa_pillar', 'wall']);
const SPLASH_KINDS = new Set<string>(['fish', 'turtle', 'frog', 'otter', 'dolphin', 'gharial']);
const HEAVY_VEHICLES = new Set<string>(['bus', 'train', 'car', 'bike']);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getImpactMaterial(kind?: SoundImpactKind): ImpactMaterial {
  if (!kind) return 'stone';
  if (METAL_KINDS.has(kind)) return 'metal';
  if (WOOD_KINDS.has(kind)) return 'wood';
  if (SPLASH_KINDS.has(kind)) return 'splash';
  if (STONE_KINDS.has(kind)) return 'stone';
  return 'organic';
}

export function computeStereoPan(playerX: number, targetX: number, maxPan = 0.78): number {
  const delta = targetX - playerX;
  return clamp(delta / 4.2, -maxPan, maxPan);
}

/**
 * Pure material- and speed-aware impact sound descriptor for obstacle and water-animal collisions.
 */
export function getCollisionSoundProfile(
  kind?: SoundImpactKind,
  speedNorm = 0.5
): CollisionSoundProfile {
  const s = clamp(speedNorm, 0, 1);
  const material = getImpactMaterial(kind);
  const speedScale = 0.85 + s * 0.42;

  if (material === 'metal') {
    const isHeavy = kind === 'train' || kind === 'bus';
    return {
      material,
      subStartHz: isHeavy ? 148 : 178,
      subEndHz: isHeavy ? 31 : 38,
      subGain: Math.min(0.32, (isHeavy ? 0.27 : 0.22) * speedScale),
      subDurationSec: isHeavy ? 0.34 : 0.25,
      crunchCutoffHz: (isHeavy ? 1850 : 2300) + s * 650,
      crunchGain: Math.min(0.28, 0.21 * speedScale),
      crunchDurationSec: isHeavy ? 0.32 : 0.22,
      ringHz: isHeavy ? [196, 372, 648, 1120] : [312, 588, 1045, 1680],
      ringGain: Math.min(0.11, 0.068 * speedScale),
      splashDroplets: 0,
      debrisClicks: isHeavy ? 5 : 3,
      duckLevel: isHeavy ? 0.16 : 0.22,
      duckDurationSec: isHeavy ? 0.36 : 0.28,
    };
  }

  if (material === 'wood') {
    return {
      material,
      subStartHz: 225,
      subEndHz: 78,
      subGain: Math.min(0.26, 0.19 * speedScale),
      subDurationSec: 0.19,
      crunchCutoffHz: 1550 + s * 550,
      crunchGain: Math.min(0.24, 0.18 * speedScale),
      crunchDurationSec: 0.18,
      ringHz: [260, 415],
      ringGain: 0.052,
      splashDroplets: 0,
      debrisClicks: 4,
      duckLevel: 0.3,
      duckDurationSec: 0.22,
    };
  }

  if (material === 'splash') {
    const isLarge = kind === 'dolphin' || kind === 'gharial';
    return {
      material,
      subStartHz: isLarge ? 142 : 175,
      subEndHz: isLarge ? 42 : 52,
      subGain: Math.min(0.28, (isLarge ? 0.23 : 0.18) * speedScale),
      subDurationSec: isLarge ? 0.28 : 0.21,
      crunchCutoffHz: 1450 + s * 480,
      crunchGain: Math.min(0.26, (isLarge ? 0.21 : 0.17) * speedScale),
      crunchDurationSec: isLarge ? 0.34 : 0.26,
      ringHz: [],
      ringGain: 0,
      splashDroplets: isLarge ? 5 : 3,
      debrisClicks: 0,
      duckLevel: 0.28,
      duckDurationSec: 0.25,
    };
  }

  if (material === 'organic') {
    const isSmall = kind === 'chicken';
    const isBig = kind === 'yak';
    return {
      material,
      subStartHz: isBig ? 132 : isSmall ? 240 : 185,
      subEndHz: isBig ? 36 : isSmall ? 95 : 58,
      subGain: Math.min(0.27, (isBig ? 0.23 : isSmall ? 0.15 : 0.19) * speedScale),
      subDurationSec: isBig ? 0.28 : 0.18,
      crunchCutoffHz: 980 + s * 360,
      crunchGain: Math.min(0.2, 0.14 * speedScale),
      crunchDurationSec: 0.18,
      ringHz: isSmall ? [520] : isBig ? [142] : [265],
      ringGain: 0.045,
      splashDroplets: 0,
      debrisClicks: kind === 'haystack' ? 4 : 1,
      duckLevel: isBig ? 0.22 : 0.34,
      duckDurationSec: isBig ? 0.3 : 0.2,
    };
  }

  // stone / stupa_pillar / building wall
  return {
    material: 'stone',
    subStartHz: 144,
    subEndHz: 32,
    subGain: Math.min(0.32, 0.26 * speedScale),
    subDurationSec: 0.3,
    crunchCutoffHz: 1220 + s * 420,
    crunchGain: Math.min(0.27, 0.22 * speedScale),
    crunchDurationSec: 0.26,
    ringHz: [185, 310],
    ringGain: 0.036,
    splashDroplets: 0,
    debrisClicks: 5,
    duckLevel: 0.18,
    duckDurationSec: 0.32,
  };
}

/**
 * Computes streak-escalating coin pitch, sparkle overtones, and magnet anti-clip gain trim.
 */
export function getCoinPitchPlan(
  combo: number,
  streakCount: number,
  msSinceLastCoin: number,
  isBonus = false
): CoinPitchPlan {
  const safeCombo = clamp(Math.round(combo), 1, 5);
  const safeStreak = clamp(Math.round(streakCount), 1, 16);
  const stepIndex = clamp(Math.floor((safeCombo - 1) * 0.8 + (safeStreak - 1) * 0.7), 0, PENTA_COIN_HZ.length - 1);
  const baseHz = PENTA_COIN_HZ[stepIndex];
  const harmonicHz = baseHz * (safeStreak >= 6 ? 2.0 : 1.5);
  const sparkleHz = safeStreak >= 3 || isBonus ? Math.min(5200, baseHz * 2.0) : null;
  const sparkleGain = safeStreak >= 3 || isBonus ? Math.min(0.068, 0.026 + safeStreak * 0.004) : 0;
  const metallicGain = Math.min(0.06, 0.04 + safeStreak * 0.0018);

  // Trim volume gently when multiple coins are vacuumed rapidly (e.g. Magnet)
  const rapidFactor = msSinceLastCoin < 85 ? 0.72 : msSinceLastCoin < 150 ? 0.86 : 1.0;
  const isStreakMilestone = safeStreak > 0 && safeStreak % 5 === 0;

  return {
    streakStep: stepIndex,
    baseHz,
    harmonicHz,
    sparkleHz,
    sparkleGain,
    metallicGain,
    gainScale: rapidFactor,
    isStreakMilestone,
    isJackpotBurst: isBonus || (safeStreak > 0 && safeStreak % 10 === 0),
  };
}

/**
 * Computes stereo Doppler pan, pitch rise, and thrill whistle for obstacle near misses.
 */
export function getNearMissAudioPlan(
  playerX = 0,
  obstacleX = 0,
  speedNorm = 0.5,
  combo = 1,
  obstacleKind?: ObstacleKind
): NearMissAudioPlan {
  const s = clamp(speedNorm, 0, 1);
  const safeCombo = clamp(Math.round(combo), 1, 5);
  const isHeavyVehicle = Boolean(obstacleKind && HEAVY_VEHICLES.has(obstacleKind));
  const pan = computeStereoPan(playerX, obstacleX, 0.85);

  const whooshStartHz = (isHeavyVehicle ? 2450 : 1800) + s * 620;
  const whooshEndHz = isHeavyVehicle ? 280 : 460;
  const whooshGain = Math.min(0.18, (isHeavyVehicle ? 0.125 : 0.088) + s * 0.045);
  const whooshDurationSec = isHeavyVehicle ? 0.24 : 0.16;

  const comboMult = 1 + (safeCombo - 1) * 0.085;
  const thrillStartHz = 690 * comboMult;
  const thrillEndHz = 1140 * comboMult;
  const thrillGain = Math.min(0.115, 0.078 + (safeCombo - 1) * 0.008);
  const whistleHz = s > 0.42 || isHeavyVehicle ? Math.min(3400, 1520 + s * 860) : null;

  return {
    pan,
    whooshStartHz,
    whooshEndHz,
    whooshGain,
    whooshDurationSec,
    thrillStartHz,
    thrillEndHz,
    thrillGain,
    whistleHz,
    isHeavyVehicle,
    duckLevel: isHeavyVehicle ? 0.48 : 0.64,
  };
}
