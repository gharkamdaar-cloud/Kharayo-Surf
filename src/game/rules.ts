import type {
  BiomeType,
  CharacterId,
  CollectibleSpec,
  DiamondPackItem,
  EquipmentKind,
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
export const BASE_FORWARD_SPEED = 13.5; // m/s (gentle, welcoming opening speed)
export const MAX_FORWARD_SPEED = 44; // m/s (fast, thrilling late-game speed)
export const BOOST_SPEED_BONUS = 13;
export const ROCKET_SPEED_BONUS = 17;
export const WINGS_SPEED_BONUS = 10;
export const OVERDRIVE_SPEED_BONUS = 15;
export const TURBO_BOOST_DURATION_SEC = 3.2;
export const BOOST_CHARGE_COIN = 0.045; // ~22 coins to fill boost bar
export const BOOST_CHARGE_CRYSTAL = 0.16; // ~6 crystals to fill boost bar
export const BOOST_CHARGE_RAMP = 0.1;
export const BOOST_CHARGE_NEAR_MISS = 0.08;
export const ROCKET_FLIGHT_DURATION_SEC = 6.0;
export const ROCKET_FLIGHT_ALTITUDE = 15.2;
export const MAGNET_DURATION_SEC = 8.5;
export const MAGNET_PULL_RADIUS = 13.5;
export const MAGNET_PULL_SPEED = 28;
export const SHIELD_DURATION_SEC = 10.0;
export const WINGS_DURATION_SEC = 7.5;
export const WINGS_GLIDE_GRAVITY_SCALE = 0.32;
export const WINGS_AIR_HOP_VELOCITY = 11.2;
export const OVERDRIVE_DURATION_SEC = 6.0;
export const EQUIPMENT_FIRST_SEGMENT = 5; // first equipment waits until ~230m into the run
export const EQUIPMENT_MIN_SEGMENT_GAP = 5; // minimum 5 full segments (~240m) between equipments
export const EQUIPMENT_ORDER: readonly EquipmentKind[] = [
  'nitro',
  'magnet',
  'wings',
  'shield',
  'rocket',
  'lightning',
];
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
  { id: 'lake', name: 'Pokhara', subtitle: 'Lake Rapids · Floaty Glide Jumps', country: 'Nepal', cost: 0, diamondCost: 0, accent: '#0ea5e9' },
  { id: 'city', name: 'Main City', subtitle: 'Neon Metro · Fast 3-Lane Rail Rush', country: 'Metro', cost: 0, diamondCost: 0, accent: '#06b6d4' },
  { id: 'china', name: 'Red Palace', subtitle: 'Lantern Avenue · High Jump & Roofs', country: 'China', cost: 45, diamondCost: 6, accent: '#dc2626' },
  { id: 'india', name: 'Jaipur & Taj', subtitle: 'Marble Bazaar · Treasure Coin Frenzy', country: 'India', cost: 65, diamondCost: 9, accent: '#f97316' },
  { id: 'america', name: 'Route 66', subtitle: 'Canyon Highway · High Speed & Wind', country: 'America', cost: 80, diamondCost: 12, accent: '#2563eb' },
];

export const DIAMOND_SHOP_PACKS: readonly DiamondPackItem[] = [
  {
    id: 'pouch',
    name: 'Starter Pouch',
    subtitle: 'Unlock your first bonus route',
    diamonds: 10,
    priceNpr: 50,
    accent: '#38bdf8',
  },
  {
    id: 'bag',
    name: 'Explorer Bag',
    subtitle: 'Great value for 2–3 World Routes',
    diamonds: 25,
    priceNpr: 110,
    accent: '#22d3ee',
    bonusLabel: '+5 Bonus',
  },
  {
    id: 'chest',
    name: 'Treasure Box',
    subtitle: 'Best value for World Tour',
    diamonds: 60,
    priceNpr: 240,
    accent: '#818cf8',
    bonusLabel: '+15 Bonus',
  },
  {
    id: 'vault',
    name: 'Royal Vault',
    subtitle: 'Enough for every country & more',
    diamonds: 140,
    priceNpr: 499,
    accent: '#a855f7',
    bonusLabel: '+40 Bonus',
  },
];

export function getDiamondPackById(packId: string): DiamondPackItem | null {
  return DIAMOND_SHOP_PACKS.find((p) => p.id === packId) ?? null;
}

export const DIAMOND_MILESTONE_INTERVAL_M = 1000;

export function computeMilestoneDiamonds(distanceMeters: number): number {
  const clean = Math.max(0, Math.floor(distanceMeters));
  return Math.floor(clean / DIAMOND_MILESTONE_INTERVAL_M);
}

export function computeNewMilestoneDiamonds(
  distanceMeters: number,
  alreadyAwardedCount: number
): number {
  const total = computeMilestoneDiamonds(distanceMeters);
  const awarded = Math.max(0, Math.floor(alreadyAwardedCount));
  return Math.max(0, total - awarded);
}

/**
 * Returns the distance milestone (e.g. 1000, 2000, 3000) falling inside a track segment
 * (where player moves toward -Z, so distance increases from -zStart to -zEnd).
 */
export function getMilestoneInSegment(
  zStart: number,
  zEnd: number,
  interval = DIAMOND_MILESTONE_INTERVAL_M
): number | null {
  if (interval <= 0) return null;
  const dStart = Math.max(0, -zStart);
  const dEnd = Math.max(0, -zEnd);
  if (dEnd <= dStart) return null;
  const k = Math.floor(dStart / interval) + 1;
  const milestone = k * interval;
  return milestone <= dEnd ? milestone : null;
}

export type DiamondPlacementKind = 'roof_leap' | 'ramp_apex' | 'chasm_jump' | 'edge_high_jump';

export interface DiamondPlacementResult {
  x: number;
  y: number;
  z: number;
  kind: DiamondPlacementKind;
}

/**
 * Places a real milestone 3D Diamond in a deliberately challenging, skill-based spot
 * (above a rooftop leap, ramp apex, chasm void, or elevated outer track edge).
 */
export function resolveTrickyDiamondPlacement(opts: {
  milestoneDistance: number;
  trackHalfWidth?: number;
  roof?: { x: number; y: number; z: number; width: number } | null;
  ramp?: { x: number; y: number; z: number; length: number; height: number } | null;
  hasChasm?: boolean;
  chasmCenterZ?: number;
  bridgeX?: number;
}): DiamondPlacementResult {
  const halfW = opts.trackHalfWidth ?? TRACK_HALF_WIDTH;
  const stepIndex = Math.max(1, Math.round(opts.milestoneDistance / DIAMOND_MILESTONE_INTERVAL_M));
  const side = stepIndex % 2 === 1 ? 1 : -1;

  if (opts.roof) {
    const edgeOffset = side * Math.min(1.8, opts.roof.width * 0.28);
    return {
      x: opts.roof.x + edgeOffset,
      y: opts.roof.y + 2.35,
      z: opts.roof.z,
      kind: 'roof_leap',
    };
  }

  if (opts.ramp) {
    return {
      x: opts.ramp.x,
      y: opts.ramp.y + opts.ramp.height + 2.85,
      z: opts.ramp.z - opts.ramp.length * 0.5 - 4.2,
      kind: 'ramp_apex',
    };
  }

  if (opts.hasChasm && opts.chasmCenterZ !== undefined) {
    const awayFromBridge = (opts.bridgeX ?? 0) >= 0 ? -1 : 1;
    const x = awayFromBridge * Math.min(5.2, halfW - 3.4);
    return {
      x,
      y: 3.15,
      z: opts.chasmCenterZ,
      kind: 'chasm_jump',
    };
  }

  // Outer edge high-jump requiring sharp steering to the far lane + timed jump
  const edgeX = side * Math.min(6.4, halfW - 2.6);
  return {
    x: edgeX,
    y: 3.35,
    z: -opts.milestoneDistance,
    kind: 'edge_high_jump',
  };
}

export function formatNpr(amount: number): string {
  const clean = Math.max(0, Math.round(amount));
  return `Rs. ${clean.toLocaleString('en-NP')}`;
}

export interface BiomeGameplayProfile {
  tagline: string;
  mechanicSummary: string;
  accentHex: string;
  speedMultiplier: number;
  jumpMultiplier: number;
  gravityMultiplier: number;
  steerMultiplier: number;
  pickupRadiusBonus: number;
  boostChargeMultiplier: number;
  nearMissChargeMultiplier: number;
  crystalBonusCoins: number;
  comboDecayMultiplier: number;
  crosswindX: number; // subtle lateral canyon breeze in m/s
  chasmBonusChance: number;
  skyTopHex: number;
  skyMidHex: number;
  skyHorizonHex: number;
  fogHex: number;
  sunHex: number;
  hemiGroundHex: number;
}

export const BIOME_GAMEPLAY_PROFILES: Readonly<Record<'lake' | 'city' | 'china' | 'india' | 'america', BiomeGameplayProfile>> = {
  lake: {
    tagline: 'ALPINE LAKE GLIDE',
    mechanicSummary: 'Floaty jumps & smooth lake carving',
    accentHex: '#38bdf8',
    speedMultiplier: 1.0,
    jumpMultiplier: 1.05,
    gravityMultiplier: 0.84,
    steerMultiplier: 1.0,
    pickupRadiusBonus: 0.15,
    boostChargeMultiplier: 1.0,
    nearMissChargeMultiplier: 1.0,
    crystalBonusCoins: 0,
    comboDecayMultiplier: 1.05,
    crosswindX: 0,
    chasmBonusChance: 0,
    skyTopHex: 0x0c4a9e,
    skyMidHex: 0x389be8,
    skyHorizonHex: 0xcde8fb,
    fogHex: 0xb8dff5,
    sunHex: 0xffe1b0,
    hemiGroundHex: 0x526f47,
  },
  city: {
    tagline: 'EXPRESS RAIL RUSH',
    mechanicSummary: '12% faster + snappy dodge & fast nitro',
    accentHex: '#22d3ee',
    speedMultiplier: 1.12,
    jumpMultiplier: 1.0,
    gravityMultiplier: 1.08,
    steerMultiplier: 1.22,
    pickupRadiusBonus: 0.0,
    boostChargeMultiplier: 1.28,
    nearMissChargeMultiplier: 1.35,
    crystalBonusCoins: 0,
    comboDecayMultiplier: 1.0,
    crosswindX: 0,
    chasmBonusChance: 0,
    skyTopHex: 0x0e2a5c,
    skyMidHex: 0x1e5c9e,
    skyHorizonHex: 0x7dd3fc,
    fogHex: 0x5ca4d8,
    sunHex: 0xffe8c8,
    hemiGroundHex: 0x2a3b52,
  },
  china: {
    tagline: 'DRAGON JUMP & ROOFS',
    mechanicSummary: 'High jumps, pagoda roofs & long combos',
    accentHex: '#f87171',
    speedMultiplier: 1.04,
    jumpMultiplier: 1.2,
    gravityMultiplier: 0.88,
    steerMultiplier: 1.06,
    pickupRadiusBonus: 0.15,
    boostChargeMultiplier: 1.1,
    nearMissChargeMultiplier: 1.15,
    crystalBonusCoins: 1,
    comboDecayMultiplier: 1.3,
    crosswindX: 0,
    chasmBonusChance: 0.05,
    skyTopHex: 0x5b1f3a,
    skyMidHex: 0xc25447,
    skyHorizonHex: 0xfcd59c,
    fogHex: 0xefc097,
    sunHex: 0xffd28a,
    hemiGroundHex: 0x6b3528,
  },
  india: {
    tagline: 'TREASURE COIN FRENZY',
    mechanicSummary: 'Wider coin pull & +2 crystal bonus',
    accentHex: '#fb923c',
    speedMultiplier: 1.02,
    jumpMultiplier: 1.08,
    gravityMultiplier: 0.94,
    steerMultiplier: 1.1,
    pickupRadiusBonus: 0.55,
    boostChargeMultiplier: 1.18,
    nearMissChargeMultiplier: 1.35,
    crystalBonusCoins: 2,
    comboDecayMultiplier: 1.2,
    crosswindX: 0,
    chasmBonusChance: 0,
    skyTopHex: 0x1d4e89,
    skyMidHex: 0xe08e5a,
    skyHorizonHex: 0xffe0b2,
    fogHex: 0xf4cfa5,
    sunHex: 0xffd89b,
    hemiGroundHex: 0x9c5a3c,
  },
  america: {
    tagline: 'CANYON SPEEDWAY & WIND',
    mechanicSummary: 'Blazing highway, chasms & crosswind',
    accentHex: '#60a5fa',
    speedMultiplier: 1.16,
    jumpMultiplier: 1.12,
    gravityMultiplier: 0.96,
    steerMultiplier: 1.14,
    pickupRadiusBonus: 0.1,
    boostChargeMultiplier: 1.2,
    nearMissChargeMultiplier: 1.25,
    crystalBonusCoins: 1,
    comboDecayMultiplier: 1.1,
    crosswindX: 1.85,
    chasmBonusChance: 0.25,
    skyTopHex: 0x173f8f,
    skyMidHex: 0x4b89dc,
    skyHorizonHex: 0xfcd9a6,
    fogHex: 0xeccca2,
    sunHex: 0xffdfa0,
    hemiGroundHex: 0x8f5634,
  },
};

export function getBiomeGameplayProfile(biome: BiomeType): BiomeGameplayProfile {
  if (biome === 'city') return BIOME_GAMEPLAY_PROFILES.city;
  if (biome === 'china') return BIOME_GAMEPLAY_PROFILES.china;
  if (biome === 'india') return BIOME_GAMEPLAY_PROFILES.india;
  if (biome === 'america') return BIOME_GAMEPLAY_PROFILES.america;
  return BIOME_GAMEPLAY_PROFILES.lake;
}

export interface DifficultyProfile {
  forwardSpeed: number;
  obstacleDensity: number; // 0..1
  movingHazardChance: number; // 0..1
  chasmChance: number; // 0..1
}

/**
 * Computes progressive difficulty across distance traveled.
 * Opens gently (slow speed, sparse static obstacles, no chasms) then ramps smoothly into fast & hard tiers.
 */
export function getDifficultyAtDistance(distanceMeters: number): DifficultyProfile {
  const d = Math.max(0, distanceMeters);
  const progress = Math.min(1, d / 2200);
  const rampEase = progress * progress * (3 - 2 * progress); // smoothstep

  return {
    forwardSpeed: BASE_FORWARD_SPEED + (MAX_FORWARD_SPEED - BASE_FORWARD_SPEED) * rampEase,
    obstacleDensity: d < 160 ? 0.18 + (d / 160) * 0.1 : Math.min(0.92, 0.28 + 0.64 * rampEase),
    movingHazardChance: d < 180 ? 0 : Math.min(0.68, 0.08 + 0.6 * rampEase),
    chasmChance: d < 360 ? 0 : Math.min(0.46, 0.12 + 0.34 * rampEase),
  };
}

/**
 * Selects at most one boost/utility equipment for a track segment, enforcing a calm opening delay,
 * spaced-out cooldown gap between spawns, and variety so equipments never dump all at once.
 */
export function pickNextEquipmentSpawn(
  segmentIndex: number,
  lastEquipSegment: number,
  lastEquipKind: EquipmentKind | null,
  rng: () => number = Math.random
): EquipmentKind | null {
  if (segmentIndex < EQUIPMENT_FIRST_SEGMENT) return null;

  const gap = segmentIndex - lastEquipSegment;
  if (lastEquipSegment >= 0 && gap < EQUIPMENT_MIN_SEGMENT_GAP) {
    return null;
  }

  // On the exact minimum gap, wait 1 extra segment half the time so boosts feel scarce & earned
  if (lastEquipSegment >= 0 && gap === EQUIPMENT_MIN_SEGMENT_GAP && rng() < 0.5) {
    return null;
  }

  // Weighted pool keeping all 6 equipments rare and exciting (no nitro spam)
  const weighted: ReadonlyArray<{ kind: EquipmentKind; weight: number }> = [
    { kind: 'nitro', weight: 0.78 },
    { kind: 'magnet', weight: 1.0 },
    { kind: 'wings', weight: 0.95 },
    { kind: 'shield', weight: 0.95 },
    { kind: 'rocket', weight: 0.65 },
    { kind: 'lightning', weight: 0.62 },
  ];

  const candidates = weighted.filter((item) => item.kind !== lastEquipKind);
  let total = 0;
  for (let i = 0; i < candidates.length; i++) total += candidates[i].weight;

  let roll = Math.min(0.999999, Math.max(0, rng())) * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= candidates[i].weight;
    if (roll <= 0) return candidates[i].kind;
  }
  return candidates[candidates.length - 1].kind;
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
    diamondsBank: 0, // diamonds can only be purchased with real money (eSewa / Bank)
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
      diamondsBank: Math.max(0, Math.round(Number(parsed.diamondsBank ?? defaults.diamondsBank) || 0)),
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

export function addDiamondsToBank(progress: PlayerProgress, earnedDiamonds: number): PlayerProgress {
  const delta = Math.max(0, Math.round(earnedDiamonds));
  if (delta === 0) return progress;
  return {
    ...progress,
    diamondsBank: progress.diamondsBank + delta,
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
  locationId: BiomeType,
  currency: 'coins' | 'diamonds' = 'coins'
): { progress: PlayerProgress; ok: boolean } {
  if (progress.unlockedLocations.includes(locationId)) {
    return {
      ok: true,
      progress: { ...progress, selectedLocation: locationId },
    };
  }
  const item = SHOP_LOCATIONS.find((l) => l.id === locationId);
  if (!item) {
    return { ok: false, progress };
  }
  if (currency === 'diamonds') {
    if (progress.diamondsBank < item.diamondCost) {
      return { ok: false, progress };
    }
    return {
      ok: true,
      progress: {
        ...progress,
        diamondsBank: progress.diamondsBank - item.diamondCost,
        unlockedLocations: [...progress.unlockedLocations, locationId],
        selectedLocation: locationId,
      },
    };
  }
  if (progress.coinsBank < item.cost) {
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

