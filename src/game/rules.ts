import type {
  BiomeType,
  CharacterId,
  CollectibleSpec,
  GameSettings,
  GraphicsQuality,
  MusicTrackId,
  ObstacleSpec,
  PlayerProgress,
  RampSpec,
  RoofPlatformSpec,
  ShopCharacterItem,
  ShopLocationItem,
  SurfaceType,
  TrackSegmentSpec,
  WeatherType,
} from './types';

export const TRACK_HALF_WIDTH = 9.5;
export const PLAYER_RADIUS = 0.65;
export const BASE_FORWARD_SPEED = 20; // m/s
export const MAX_FORWARD_SPEED = 42; // m/s
export const BOOST_SPEED_BONUS = 14;
export const ROCKET_SPEED_BONUS = 18;
export const TURBO_BOOST_DURATION_SEC = 4.0;
export const ROCKET_FLIGHT_DURATION_SEC = 6.5;
export const ROCKET_FLIGHT_ALTITUDE = 15.2;
export const MAGNET_DURATION_SEC = 8.5;
export const MAGNET_PULL_RADIUS = 13.5;
export const MAGNET_PULL_SPEED = 28;
export const SHIELD_DURATION_SEC = 10.0;
export const DOUBLE_TAP_WINDOW_MS = 320;
export const GRAVITY = 36; // m/s^2
export const JUMP_VELOCITY = 14.8;
export const RAMP_LAUNCH_MIN_VY = 16.5;
export const COYOTE_TIME_SEC = 0.11;
export const JUMP_BUFFER_SEC = 0.13;
export const INVULNERABILITY_SEC = 1.35;
export const MAX_HEARTS = 3;

export const BIOME_LABELS: Record<BiomeType, string> = {
  lake: 'Nepal · Pokhara',
  city: 'Main City · Neon Metro',
  pokhara: 'Nepal · Pokhara',
  mustang: 'Mustang Gorge',
  kathmandu: 'Kathmandu Bazaar',
  everest: 'Everest Glacier',
  chitwan: 'Chitwan River',
  lumbini: 'Lumbini Lotus Canal',
  china: 'China · Red Palace',
  america: 'America · Route 66',
  india: 'India · Jaipur & Taj',
};

export const WEATHER_ORDER: readonly WeatherType[] = ['sunny', 'windy', 'rainy'];
export const AUTO_WEATHER_INTERVAL_MS = 18000;

export const WEATHER_LABELS: Record<WeatherType, { title: string; detail: string }> = {
  sunny: { title: 'Sunny', detail: 'Bright Himalayan Sun' },
  windy: { title: 'Windy', detail: 'Crisp Mountain Gusts' },
  rainy: { title: 'Rainy', detail: 'Monsoon Shower' },
};

/**
 * Deterministic daily weather for a calendar day (changes every new day across Sunny, Windy, and Rainy).
 */
export function getDailyWeatherForDate(date: Date = new Date()): WeatherType {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const dayKey = year * 10000 + month * 100 + day;
  // Simple golden-ratio integer mixing so consecutive days shift naturally across all 3 modes
  const mixed = ((dayKey * 2654435761) >>> 0) % WEATHER_ORDER.length;
  return WEATHER_ORDER[mixed];
}

export function getNextWeather(current: WeatherType): WeatherType {
  const idx = WEATHER_ORDER.indexOf(current);
  return WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
}

export const BIOME_ORDER: readonly BiomeType[] = [
  'lake',
  'city',
  'china',
  'india',
  'america',
];

export const SHOP_CHARACTERS: readonly ShopCharacterItem[] = [
  { id: 'rabbit', name: 'Luna Bunny', subtitle: 'Snowy Himalayan Hero', cost: 0, accent: '#f47292' },
  { id: 'mouse', name: 'Momo Mouse', subtitle: 'Rosy-Eared Squeaker', cost: 15, accent: '#fb7185' },
  { id: 'cat', name: 'Mitho Cat', subtitle: 'Cozy Cream Tabby', cost: 30, accent: '#f59e0b' },
  { id: 'penguin', name: 'Pema Penguin', subtitle: 'Glacier Sled Champ', cost: 45, accent: '#38bdf8' },
  { id: 'dog', name: 'Bhote Dog', subtitle: 'Fluffy Mountain Pup', cost: 60, accent: '#d97706' },
  { id: 'cow', name: 'Gai Cow', subtitle: 'Spotted Alpine Calf', cost: 75, accent: '#ec4899' },
  { id: 'red_panda', name: 'Kanchen Panda', subtitle: 'Himalayan Red Panda', cost: 95, accent: '#ea580c' },
];

export const SHOP_LOCATIONS: readonly ShopLocationItem[] = [
  { id: 'lake', name: 'Pokhara', subtitle: 'Phewa Lake & City Metro', country: 'Nepal', cost: 0, accent: '#0ea5e9' },
  { id: 'city', name: 'Main City', subtitle: 'Skyscrapers, Trains & Light Boards', country: 'Metro', cost: 0, accent: '#06b6d4' },
  { id: 'china', name: 'Red Palace', subtitle: 'Neon City, Pagodas & Rail', country: 'China', cost: 45, accent: '#dc2626' },
  { id: 'india', name: 'Jaipur & Taj', subtitle: 'Marble City, Metro & Boards', country: 'India', cost: 65, accent: '#f97316' },
  { id: 'america', name: 'Route 66', subtitle: 'Times Sq Towers, Trains & Canyon', country: 'America', cost: 80, accent: '#2563eb' },
];

export interface DifficultyProfile {
  forwardSpeed: number;
  obstacleDensity: number; // 0..1
  movingHazardChance: number; // 0..1
  chasmChance: number; // 0..1
}

/**
 * Computes progressive difficulty across distance traveled.
 * Opening 10-15s (~200-300m) remains welcoming and forgiving.
 */
export function getDifficultyAtDistance(distanceMeters: number): DifficultyProfile {
  const d = Math.max(0, distanceMeters);
  const progress = Math.min(1, d / 1800);
  const rampEase = progress * progress * (3 - 2 * progress); // smoothstep

  return {
    forwardSpeed: BASE_FORWARD_SPEED + (MAX_FORWARD_SPEED - BASE_FORWARD_SPEED) * rampEase,
    obstacleDensity: d < 120 ? 0.32 : 0.38 + 0.48 * rampEase,
    movingHazardChance: d < 220 ? 0.12 : 0.2 + 0.4 * rampEase,
    chasmChance: d < 260 ? 0 : 0.18 + 0.28 * rampEase,
  };
}

/**
 * Cycles seamlessly across World Tour destinations starting from startBiome:
 * Nepal (Pokhara), China, India, and America.
 */
export function getBiomeForSegmentIndex(segmentIndex: number, startBiome: BiomeType = 'lake'): BiomeType {
  if (segmentIndex <= 1) return startBiome;
  const startIdx = Math.max(0, BIOME_ORDER.indexOf(startBiome));
  const zoneStep = Math.floor((segmentIndex - 2) / 3) + 1;
  return BIOME_ORDER[(startIdx + zoneStep) % BIOME_ORDER.length];
}

export interface SupportResolution {
  groundY: number;
  surface: SurfaceType;
  onRamp: RampSpec | null;
}

/**
 * Resolves the ground height and surface type directly beneath (x, z),
 * accounting for chasms, bridges, boost ramps, and elevated pagoda/barn roofs.
 * Note: Forward movement is along -Z (z decreases as distance increases).
 */
export function resolveSupportHeight(
  x: number,
  y: number,
  z: number,
  segments: readonly TrackSegmentSpec[],
  ramps: readonly RampSpec[],
  roofs: readonly RoofPlatformSpec[]
): SupportResolution {
  // 1. Check ramps first (highest priority when overlapping ramp bounds)
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const halfW = r.width * 0.5 + 0.25;
    const zFront = r.z + r.length * 0.5; // entry (larger Z)
    const zBack = r.z - r.length * 0.5;  // lip/exit (smaller Z)
    if (Math.abs(x - r.x) <= halfW && z <= zFront && z >= zBack) {
      const t = (zFront - z) / r.length; // 0 at entry -> 1 at exit lip
      const clampedT = Math.max(0, Math.min(1, t));
      const rampSurfaceY = r.y + clampedT * r.height;
      // Only snap onto ramp if player is near or above its slope
      if (y >= r.y - 0.8 && y <= rampSurfaceY + 1.4) {
        return { groundY: rampSurfaceY, surface: 'wood', onRamp: r };
      }
    }
  }

  // 2. Check elevated rideable roofs (like barn / pagoda roofs)
  for (let i = 0; i < roofs.length; i++) {
    const roof = roofs[i];
    const halfW = roof.width * 0.5;
    const halfL = roof.length * 0.5;
    if (
      Math.abs(x - roof.x) <= halfW &&
      Math.abs(z - roof.z) <= halfL &&
      y >= roof.y - 0.65
    ) {
      return { groundY: roof.y, surface: 'roof', onRamp: null };
    }
  }

  // 3. Check track segments & chasms/bridges
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (z <= seg.zStart && z >= seg.zEnd) {
      if (
        seg.hasChasm &&
        seg.chasmZStart !== undefined &&
        seg.chasmZEnd !== undefined &&
        z <= seg.chasmZStart &&
        z >= seg.chasmZEnd
      ) {
        // Inside chasm Z range — check if over wooden bridge
        if (
          seg.bridgeX !== undefined &&
          seg.bridgeWidth !== undefined &&
          Math.abs(x - seg.bridgeX) <= seg.bridgeWidth * 0.5 + 0.2
        ) {
          return { groundY: 0.25, surface: 'wood', onRamp: null };
        }
        return { groundY: -12, surface: 'void', onRamp: null };
      }

      if (seg.biome === 'lake' || seg.biome === 'chitwan' || seg.biome === 'lumbini') {
        return { groundY: 0, surface: 'water', onRamp: null };
      }
      if (
        seg.biome === 'city' ||
        seg.biome === 'kathmandu' ||
        seg.biome === 'everest' ||
        seg.biome === 'china' ||
        seg.biome === 'america' ||
        seg.biome === 'india'
      ) {
        return { groundY: 0, surface: 'stone', onRamp: null };
      }
      return { groundY: 0, surface: 'grass', onRamp: null };
    }
  }

  return { groundY: 0, surface: 'grass', onRamp: null };
}

export interface JumpCheckResult {
  jumped: boolean;
  newVy: number;
  remainingCoyote: number;
  remainingBuffer: number;
}

export function evaluateJump(
  vy: number,
  isGrounded: boolean,
  coyoteTimer: number,
  jumpBufferTimer: number
): JumpCheckResult {
  if (jumpBufferTimer > 0 && (isGrounded || coyoteTimer > 0)) {
    return {
      jumped: true,
      newVy: Math.max(vy, JUMP_VELOCITY),
      remainingCoyote: 0,
      remainingBuffer: 0,
    };
  }
  return {
    jumped: false,
    newVy: vy,
    remainingCoyote: coyoteTimer,
    remainingBuffer: jumpBufferTimer,
  };
}

export interface ObstacleCollisionOutcome {
  hitObstacle: ObstacleSpec | null;
  nearMissObstacle: ObstacleSpec | null;
}

/**
 * Checks sphere/cylinder-style collision and close-shave near-misses.
 */
export function evaluateObstacleCollisions(
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  obstacles: readonly ObstacleSpec[],
  invulnTimer: number
): ObstacleCollisionOutcome {
  let hitObstacle: ObstacleSpec | null = null;
  let nearMissObstacle: ObstacleSpec | null = null;

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.hit) continue;

    const dz = Math.abs(pz - obs.z);
    if (dz > obs.radius + playerRadius + 1.4) continue;

    const dx = Math.abs(px - obs.x);
    const combinedR = playerRadius + obs.radius * 0.82;
    const withinVertical = py < obs.y + obs.height * 0.88 && py + 1.1 > obs.y;

    if (dx < combinedR && dz < combinedR && withinVertical) {
      if (invulnTimer <= 0) {
        hitObstacle = obs;
        break;
      }
    } else if (
      !obs.nearMissed &&
      pz < obs.z && // passed the obstacle
      dz < combinedR + 0.9 &&
      dx < combinedR + 1.15 &&
      withinVertical
    ) {
      nearMissObstacle = obs;
    }
  }

  return { hitObstacle, nearMissObstacle };
}

export function checkCollectiblePickup(
  px: number,
  py: number,
  pz: number,
  collectible: CollectibleSpec,
  pickupBonusRadius = 0.65
): boolean {
  if (collectible.collected) return false;
  const dx = px - collectible.x;
  const dy = (py + 0.55) - collectible.y;
  const dz = pz - collectible.z;
  const r = PLAYER_RADIUS + collectible.radius + pickupBonusRadius;
  return dx * dx + dy * dy + dz * dz <= r * r;
}

export interface MagnetPullResult {
  pulled: boolean;
  x: number;
  y: number;
  z: number;
}

/**
 * Pulls coins and crystals smoothly toward the player when the Coin Magnet is active.
 */
export function stepMagnetPull(
  px: number,
  py: number,
  pz: number,
  collectible: CollectibleSpec,
  dt: number,
  magnetActive: boolean,
  pullRadius = MAGNET_PULL_RADIUS,
  pullSpeed = MAGNET_PULL_SPEED
): MagnetPullResult {
  if (
    !magnetActive ||
    collectible.collected ||
    (collectible.kind !== 'coin' && collectible.kind !== 'crystal')
  ) {
    return { pulled: false, x: collectible.x, y: collectible.y, z: collectible.z };
  }

  const dx = px - collectible.x;
  const dy = (py + 0.6) - collectible.y;
  const dz = pz - collectible.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq > pullRadius * pullRadius || distSq <= 0.0001) {
    return { pulled: false, x: collectible.x, y: collectible.y, z: collectible.z };
  }

  const dist = Math.sqrt(distSq);
  // Accelerate pull as coins close in so high-speed sleds never outrun pulled coins
  const speedScale = 1 + (1 - Math.min(1, dist / pullRadius)) * 1.45;
  const step = Math.min(dist, pullSpeed * speedScale * Math.max(0, dt));
  const inv = step / dist;

  return {
    pulled: true,
    x: collectible.x + dx * inv,
    y: collectible.y + dy * inv,
    z: collectible.z + dz * inv,
  };
}

export interface ShieldHitResult {
  absorbed: boolean;
  remainingShieldSec: number;
  grantedInvulnSec: number;
}

/**
 * Resolves an obstacle impact while a protective Shield Bubble may be active.
 */
export function consumeShieldOnHit(shieldRemainingSec: number): ShieldHitResult {
  if (shieldRemainingSec > 0) {
    return {
      absorbed: true,
      remainingShieldSec: 0,
      grantedInvulnSec: INVULNERABILITY_SEC,
    };
  }
  return {
    absorbed: false,
    remainingShieldSec: 0,
    grantedInvulnSec: 0,
  };
}

export function computeScore(distanceMeters: number, coins: number, nearMisses: number): number {
  return Math.round(distanceMeters * 2 + coins * 25 + nearMisses * 40);
}

export interface BoostActivationOutcome {
  activated: boolean;
  boostCharge: number;
  boostTimer: number;
}

export function tryActivateTimedBoost(
  boostCharge: number,
  boostTimer: number,
  rocketTimer: number
): BoostActivationOutcome {
  if (boostCharge >= 1 && boostTimer <= 0 && rocketTimer <= 0) {
    return {
      activated: true,
      boostCharge: 0,
      boostTimer: TURBO_BOOST_DURATION_SEC,
    };
  }
  return {
    activated: false,
    boostCharge,
    boostTimer,
  };
}

export function isDoubleTapGesture(
  nowMs: number,
  lastTapMs: number,
  dx: number,
  dy: number,
  windowMs = DOUBLE_TAP_WINDOW_MS
): boolean {
  if (lastTapMs <= 0) return false;
  const elapsed = nowMs - lastTapMs;
  if (elapsed < 20 || elapsed > windowMs) return false;
  return dx * dx + dy * dy <= 64 * 64;
}

export interface SavedBestStats {
  bestDistance: number;
  bestScore: number;
}

const STORAGE_KEY = 'kharayo_surf_best_v1';
const PROGRESS_STORAGE_KEY = 'kharayo_surf_progress_v1';

export function createDefaultProgress(best?: SavedBestStats): PlayerProgress {
  return {
    bestDistance: best?.bestDistance ?? 0,
    bestScore: best?.bestScore ?? 0,
    coinsBank: 20, // starter coins so players can try the Shop right away
    unlockedCharacters: ['rabbit'],
    selectedCharacter: 'rabbit',
    unlockedLocations: ['lake', 'city'],
    selectedLocation: 'lake',
  };
}

export function loadBestStats(): SavedBestStats {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { bestDistance: 0, bestScore: 0 };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestDistance: 0, bestScore: 0 };
    const parsed = JSON.parse(raw) as Partial<SavedBestStats>;
    return {
      bestDistance: Math.max(0, Math.round(Number(parsed.bestDistance) || 0)),
      bestScore: Math.max(0, Math.round(Number(parsed.bestScore) || 0)),
    };
  } catch {
    return { bestDistance: 0, bestScore: 0 };
  }
}

export function saveBestStats(distance: number, score: number): SavedBestStats {
  const prev = loadBestStats();
  const next: SavedBestStats = {
    bestDistance: Math.max(prev.bestDistance, Math.round(distance)),
    bestScore: Math.max(prev.bestScore, Math.round(score)),
  };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
  return next;
}

export function loadPlayerProgress(): PlayerProgress {
  const best = loadBestStats();
  const defaults = createDefaultProgress(best);
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaults;
    }
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const validCharIds = new Set<CharacterId>(SHOP_CHARACTERS.map((c) => c.id));
    const validLocIds = new Set<BiomeType>(SHOP_LOCATIONS.map((l) => l.id));

    const unlockedCharacters = Array.isArray(parsed.unlockedCharacters)
      ? Array.from(new Set<CharacterId>(['rabbit', ...parsed.unlockedCharacters.filter((c): c is CharacterId => validCharIds.has(c))]))
      : defaults.unlockedCharacters;
    const unlockedLocations = Array.isArray(parsed.unlockedLocations)
      ? Array.from(new Set<BiomeType>(['lake', 'city', ...parsed.unlockedLocations.filter((l): l is BiomeType => validLocIds.has(l))]))
      : defaults.unlockedLocations;

    const selectedCharacter =
      parsed.selectedCharacter && unlockedCharacters.includes(parsed.selectedCharacter)
        ? parsed.selectedCharacter
        : 'rabbit';
    const selectedLocation =
      parsed.selectedLocation && unlockedLocations.includes(parsed.selectedLocation)
        ? parsed.selectedLocation
        : 'lake';

    return {
      bestDistance: Math.max(best.bestDistance, Math.max(0, Math.round(Number(parsed.bestDistance) || 0))),
      bestScore: Math.max(best.bestScore, Math.max(0, Math.round(Number(parsed.bestScore) || 0))),
      coinsBank: Math.max(0, Math.round(Number(parsed.coinsBank ?? defaults.coinsBank) || 0)),
      unlockedCharacters,
      selectedCharacter,
      unlockedLocations,
      selectedLocation,
    };
  } catch {
    return defaults;
  }
}

export function savePlayerProgress(progress: PlayerProgress): PlayerProgress {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ bestDistance: progress.bestDistance, bestScore: progress.bestScore })
      );
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
  return progress;
}

export function addCoinsToBank(progress: PlayerProgress, earnedCoins: number): PlayerProgress {
  const delta = Math.max(0, Math.round(earnedCoins));
  if (delta === 0) return progress;
  return {
    ...progress,
    coinsBank: progress.coinsBank + delta,
  };
}

export function purchaseOrSelectCharacter(
  progress: PlayerProgress,
  characterId: CharacterId
): { progress: PlayerProgress; ok: boolean } {
  if (progress.unlockedCharacters.includes(characterId)) {
    return {
      ok: true,
      progress: { ...progress, selectedCharacter: characterId },
    };
  }
  const item = SHOP_CHARACTERS.find((c) => c.id === characterId);
  if (!item || progress.coinsBank < item.cost) {
    return { ok: false, progress };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      coinsBank: progress.coinsBank - item.cost,
      unlockedCharacters: [...progress.unlockedCharacters, characterId],
      selectedCharacter: characterId,
    },
  };
}

export function purchaseOrSelectLocation(
  progress: PlayerProgress,
  locationId: BiomeType
): { progress: PlayerProgress; ok: boolean } {
  if (progress.unlockedLocations.includes(locationId)) {
    return {
      ok: true,
      progress: { ...progress, selectedLocation: locationId },
    };
  }
  const item = SHOP_LOCATIONS.find((l) => l.id === locationId);
  if (!item || progress.coinsBank < item.cost) {
    return { ok: false, progress };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      coinsBank: progress.coinsBank - item.cost,
      unlockedLocations: [...progress.unlockedLocations, locationId],
      selectedLocation: locationId,
    },
  };
}

export const SETTINGS_STORAGE_KEY = 'kharayo_surf_settings_v1';

export const MUSIC_TRACK_OPTIONS: ReadonlyArray<{
  id: MusicTrackId;
  label: string;
  subtitle: string;
}> = [
  { id: 'coastal', label: 'Coastal Momentum', subtitle: 'Upbeat Guitar & Synth Track' },
  { id: 'synth', label: 'Synth Groove', subtitle: 'Built-in Dynamic Electronic' },
  { id: 'off', label: 'Music Off', subtitle: 'Sound effects only' },
];

export const GRAPHICS_QUALITY_OPTIONS: ReadonlyArray<{
  id: GraphicsQuality;
  label: string;
  subtitle: string;
}> = [
  { id: 'high', label: 'High', subtitle: 'Crisp shadows, full weather & HD scale' },
  { id: 'balanced', label: 'Balanced', subtitle: 'Smooth 60fps & dynamic lighting' },
  { id: 'performance', label: 'Fast', subtitle: 'Max framerate & light particles' },
];

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  muted: false,
  musicTrack: 'coastal',
  musicVolume: 0.72,
  sfxVolume: 0.85,
  ambienceVolume: 0.7,
  graphicsQuality: 'high',
  brightness: 1.04,
  fov: 58,
  cameraShake: true,
  autoWeather: true,
  showControlHints: true,
  steerSensitivity: 1.0,
};

function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function clampGameSettings(input?: Partial<GameSettings> | null): GameSettings {
  const src = input ?? {};
  const track: MusicTrackId =
    src.musicTrack === 'coastal' || src.musicTrack === 'synth' || src.musicTrack === 'off'
      ? src.musicTrack
      : DEFAULT_GAME_SETTINGS.musicTrack;
  const quality: GraphicsQuality =
    src.graphicsQuality === 'high' || src.graphicsQuality === 'balanced' || src.graphicsQuality === 'performance'
      ? src.graphicsQuality
      : DEFAULT_GAME_SETTINGS.graphicsQuality;

  return {
    muted: typeof src.muted === 'boolean' ? src.muted : DEFAULT_GAME_SETTINGS.muted,
    musicTrack: track,
    musicVolume: Math.round(clampNumber(src.musicVolume, DEFAULT_GAME_SETTINGS.musicVolume, 0, 1) * 100) / 100,
    sfxVolume: Math.round(clampNumber(src.sfxVolume, DEFAULT_GAME_SETTINGS.sfxVolume, 0, 1) * 100) / 100,
    ambienceVolume: Math.round(clampNumber(src.ambienceVolume, DEFAULT_GAME_SETTINGS.ambienceVolume, 0, 1) * 100) / 100,
    graphicsQuality: quality,
    brightness: Math.round(clampNumber(src.brightness, DEFAULT_GAME_SETTINGS.brightness, 0.75, 1.35) * 100) / 100,
    fov: Math.round(clampNumber(src.fov, DEFAULT_GAME_SETTINGS.fov, 50, 70)),
    cameraShake: typeof src.cameraShake === 'boolean' ? src.cameraShake : DEFAULT_GAME_SETTINGS.cameraShake,
    autoWeather: typeof src.autoWeather === 'boolean' ? src.autoWeather : DEFAULT_GAME_SETTINGS.autoWeather,
    showControlHints:
      typeof src.showControlHints === 'boolean' ? src.showControlHints : DEFAULT_GAME_SETTINGS.showControlHints,
    steerSensitivity:
      Math.round(clampNumber(src.steerSensitivity, DEFAULT_GAME_SETTINGS.steerSensitivity, 0.6, 1.6) * 100) / 100,
  };
}

export function loadGameSettings(): GameSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_GAME_SETTINGS };
    }
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return clampGameSettings(parsed);
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): GameSettings {
  const clean = clampGameSettings(settings);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota / privacy mode failures
  }
  return clean;
}

