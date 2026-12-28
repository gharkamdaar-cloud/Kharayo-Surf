import type {
  BiomeType,
  CharacterId,
  CollectibleSpec,
  DemonChaseState,
  DiamondPackItem,
  EquipmentKind,
  GameSettings,
  GraphicsQuality,
  HazardWarningSpec,
  MusicTrackId,
  ObstacleKind,
  ObstacleSpec,
  PlayerProgress,
  RampSpec,
  RoofPlatformSpec,
  ShopCharacterItem,
  ShopLocationItem,
  ShopTubeItem,
  SurfaceType,
  TrackSegmentSpec,
  TubeId,
  WeatherType,
} from './types';

export const TRACK_HALF_WIDTH = 9.5;
export const PLAYER_RADIUS = 0.65;
export const BASE_FORWARD_SPEED = 18.5; // m/s (brisk, exciting opening speed)
export const MAX_FORWARD_SPEED = 52; // m/s (adrenaline-pumping late-game speed)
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
export const INVULNERABILITY_SEC = 0.55; // crisp recovery only; hitting the next obstacle costs a life right away
export const MAX_HEARTS = 3;
export const HEART_FIRST_SEGMENT = 12; // first heart waits until ~575m into the run
export const HEART_MIN_SEGMENT_GAP = 12; // minimum 12 full segments (~575m) between hearts
export const HEART_SPAWN_CHANCE = 0.42; // only spawns occasionally when injured
export const DEMON_CLOSE_DURATION_SEC = 5.2; // crisp chase window before the demon retreats back
export const DEMON_INTRO_SEC = 2.4; // brief opening chase beat so players immediately spot the demon
export const DEMON_EAT_DURATION_SEC = 4.6; // dramatic slow-motion fire-breath roast & char beat before Game Over modal
export const DEMON_FAR_OFFSET_Z = 11.2; // tucked behind camera while running cleanly
export const DEMON_INTRO_OFFSET_Z = 3.15; // looming visibly at the start of every run
export const DEMON_CLOSE_OFFSET_Z = 2.35; // right on the player's tail after 1 stumble

/**
 * Computes cinematic slow-motion time-dilation scale (0..1) across the caught fire-breath finale.
 * - Inhale (0..0.14): time smoothly decelerates into bullet-time.
 * - Peak roaring blast (0.14..0.74): heavy slow motion (~0.22x-0.30x) so rolling flames, embers & wings glide dramatically.
 * - Smoldering cooldown (0.74..1.0): smoothly eases back toward normal time as smoke rises.
 */
export function computeDragonSlowMoScale(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  if (p < 0.14) {
    const t = p / 0.14;
    const ease = t * t * (3 - 2 * t);
    return 0.85 - ease * 0.49; // 0.85 -> 0.36
  }
  if (p < 0.74) {
    const t = (p - 0.14) / 0.6;
    // Deepest slow-mo right as the wall of fire erupts & engulfs the hero
    const dip = Math.sin(t * Math.PI);
    return 0.30 - dip * 0.08; // 0.30 -> 0.22 -> 0.30
  }
  const t = (p - 0.74) / 0.26;
  const ease = t * t * (3 - 2 * t);
  return 0.30 + ease * 0.32; // 0.30 -> 0.62
}

export interface DragonFireState {
  isBreathing: boolean;
  intensity: number; // 0..1 flame jet power & length
  charLevel: number; // 0..1 how blackened/charred the hero is
  smokeIntensity: number; // 0..1 rising dark soot smoke off charred hero
}

/**
 * Computes dragon mouth fire-breath intensity and hero charring progress.
 * - During 'close' chase (when not slowed): pulsing menacing flame bursts from the dragon's mouth.
 * - During 'caught' finale: brief inhale (0..0.16), slow-motion roaring fire blast roasting hero black (0.16..0.72),
 *   then smoking charred hero cooldown (0.72..1.0).
 */
export function computeDragonFireState(
  state: DemonChaseState,
  progress: number,
  elapsedSec: number,
  isSlowed: boolean
): DragonFireState {
  if (state === 'caught') {
    const p = Math.min(1, Math.max(0, progress));
    if (p < 0.16) {
      // Deep inhale glow inside jaws before unleashing the torrent
      const t = p / 0.16;
      return {
        isBreathing: t > 0.35,
        intensity: t * 0.28,
        charLevel: 0,
        smokeIntensity: 0,
      };
    }
    if (p < 0.72) {
      const blastT = (p - 0.16) / 0.56;
      const envelope =
        blastT < 0.14
          ? blastT / 0.14
          : blastT > 0.84
          ? Math.max(0.25, (1 - blastT) / 0.16)
          : 1.0;
      const charProgress = Math.min(1, Math.max(0, (blastT - 0.14) / 0.58));
      return {
        isBreathing: true,
        intensity: Math.min(1, 0.25 + envelope * 0.75),
        charLevel: charProgress,
        smokeIntensity: Math.min(1, charProgress * 1.15),
      };
    }
    // Smoldering finale: dragon eases off fire, hero stays completely charred black & smoking!
    const coolT = (p - 0.72) / 0.28;
    return {
      isBreathing: coolT < 0.35,
      intensity: Math.max(0, (1 - coolT * 2.6) * 0.28),
      charLevel: 1,
      smokeIntensity: 1,
    };
  }

  if (state === 'close' && !isSlowed) {
    // Rhythmic aggressive flame jets from the chasing dragon's roaring mouth
    const wave = Math.sin(elapsedSec * 3.1);
    const pulse = Math.max(0, (wave + 0.25) / 1.25);
    return {
      isBreathing: pulse > 0.18,
      intensity: pulse * 0.68,
      charLevel: 0,
      smokeIntensity: 0,
    };
  }

  return {
    isBreathing: false,
    intensity: 0,
    charLevel: 0,
    smokeIntensity: 0,
  };
}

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

export const SHOP_TUBES: readonly ShopTubeItem[] = [
  {
    id: 'classic',
    name: 'Himalaya Wave',
    subtitle: 'Expedition Cyan & Red PVC',
    detailSpec: 'Wave ribs · Brass compass · Stitched seams',
    tier: 'starter',
    cost: 0,
    diamondCost: 0,
    accent: '#0ea5e9',
    secondaryAccent: '#ef4444',
  },
  {
    id: 'lotus',
    name: 'Lotus Blossom',
    subtitle: 'Layered Pink Petals & Lily Pad',
    detailSpec: '12 double petals · Gold stamen · Jade skirt',
    tier: 'classic',
    cost: 25,
    diamondCost: 0,
    accent: '#ec4899',
    secondaryAccent: '#fbbf24',
  },
  {
    id: 'tiger',
    name: 'Royal Tiger',
    subtitle: 'Bengal Stripes, Ears & Tail',
    detailSpec: 'Tufted ears · Whisker bumper · Curled tail',
    tier: 'classic',
    cost: 40,
    diamondCost: 0,
    accent: '#f97316',
    secondaryAccent: '#18181b',
  },
  {
    id: 'rainbow',
    name: 'Rainbow Donut',
    subtitle: 'Glossy Glaze, Drips & Cherry',
    detailSpec: 'Scalloped icing · 28 sprinkles · Rainbow rim',
    tier: 'classic',
    cost: 60,
    diamondCost: 0,
    accent: '#f472b6',
    secondaryAccent: '#38bdf8',
  },
  {
    id: 'glacier',
    name: 'Everest Crystal',
    subtitle: 'Sapphire Ice Shards & Frost Glow',
    detailSpec: '10 ice crystals · Snow drifts · Cyan underglow',
    tier: 'diamond',
    cost: 0,
    diamondCost: 5,
    accent: '#22d3ee',
    secondaryAccent: '#e0f2fe',
  },
  {
    id: 'dragon',
    name: 'Golden Dragon',
    subtitle: 'Layered Gold Wings & Spines',
    detailSpec: 'Horned crest · Multi-blade wings · Tail fins',
    tier: 'diamond',
    cost: 0,
    diamondCost: 8,
    accent: '#eab308',
    secondaryAccent: '#dc2626',
  },
  {
    id: 'racing',
    name: 'Grand Prix Turbo',
    subtitle: 'Carbon Aero Wing & Afterburners',
    detailSpec: 'Splitters · Twin nitro cannons · Red tow ring',
    tier: 'diamond',
    cost: 0,
    diamondCost: 10,
    accent: '#ef4444',
    secondaryAccent: '#1e293b',
  },
  {
    id: 'galaxy',
    name: 'Cosmic Nebula',
    subtitle: 'Saturn Halo, Stars & Comet Fins',
    detailSpec: 'Orbit ring · 12 star crystals · Nebula glow',
    tier: 'diamond',
    cost: 0,
    diamondCost: 15,
    accent: '#8b5cf6',
    secondaryAccent: '#22d3ee',
  },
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
    skyTopHex: 0x052e7a,
    skyMidHex: 0x1674d6,
    skyHorizonHex: 0x89ccf7,
    fogHex: 0x7cc4f0,
    sunHex: 0xffd28e,
    hemiGroundHex: 0x3b5930,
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
    skyTopHex: 0x071d45,
    skyMidHex: 0x0e478a,
    skyHorizonHex: 0x4dbef5,
    fogHex: 0x3c89c4,
    sunHex: 0xffdcb0,
    hemiGroundHex: 0x1e2c40,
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
    skyTopHex: 0x420e28,
    skyMidHex: 0xb0332a,
    skyHorizonHex: 0xf7b96b,
    fogHex: 0xe69f68,
    sunHex: 0xffc06b,
    hemiGroundHex: 0x57261c,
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
    skyTopHex: 0x0d366e,
    skyMidHex: 0xd46f38,
    skyHorizonHex: 0xffcb80,
    fogHex: 0xeab074,
    sunHex: 0xffc775,
    hemiGroundHex: 0x7d4026,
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
    skyTopHex: 0x0b2a73,
    skyMidHex: 0x2568c9,
    skyHorizonHex: 0xfac173,
    fogHex: 0xe3b176,
    sunHex: 0xffcf7a,
    hemiGroundHex: 0x733f20,
  },
};

export function getBiomeGameplayProfile(biome: BiomeType): BiomeGameplayProfile {
  if (biome === 'city') return BIOME_GAMEPLAY_PROFILES.city;
  if (biome === 'china') return BIOME_GAMEPLAY_PROFILES.china;
  if (biome === 'india') return BIOME_GAMEPLAY_PROFILES.india;
  if (biome === 'america') return BIOME_GAMEPLAY_PROFILES.america;
  return BIOME_GAMEPLAY_PROFILES.lake;
}

export interface CharacterPowerProfile {
  id: CharacterId;
  powerName: string;
  shortBadge: string;
  summary: string;
  accentHex: string;
  speedMultiplier: number;
  jumpMultiplier: number;
  gravityMultiplier: number;
  steerMultiplier: number;
  extraAirJumps: number;
  pickupRadiusBonus: number;
  passiveMagnetPullRadius: number;
  boostChargeMultiplier: number;
  boostDurationMultiplier: number;
  nearMissChargeMultiplier: number;
  shieldDurationMultiplier: number;
  equipmentDurationMultiplier: number;
  bonusMaxHearts: number;
  invulnerabilityBonusSec: number;
  crystalBonusCoins: number;
  coinBonusEveryN: number; // 0 = disabled, 3 = every 3rd coin gives +1 bonus coin
  comboDecayMultiplier: number;
}

export const CHARACTER_POWER_PROFILES: Readonly<Record<CharacterId, CharacterPowerProfile>> = {
  rabbit: {
    id: 'rabbit',
    powerName: 'Sky Spring',
    shortBadge: 'SKY SPRING',
    summary: '+14% jump height & softer glide hangtime',
    accentHex: '#f47292',
    speedMultiplier: 1.0,
    jumpMultiplier: 1.14,
    gravityMultiplier: 0.87,
    steerMultiplier: 1.0,
    extraAirJumps: 0,
    pickupRadiusBonus: 0,
    passiveMagnetPullRadius: 0,
    boostChargeMultiplier: 1.0,
    boostDurationMultiplier: 1.0,
    nearMissChargeMultiplier: 1.0,
    shieldDurationMultiplier: 1.0,
    equipmentDurationMultiplier: 1.0,
    bonusMaxHearts: 0,
    invulnerabilityBonusSec: 0,
    crystalBonusCoins: 0,
    coinBonusEveryN: 0,
    comboDecayMultiplier: 1.0,
  },
  mouse: {
    id: 'mouse',
    powerName: 'Coin Aura',
    shortBadge: 'COIN AURA',
    summary: 'Auto-pulls nearby coins (5m) & +1 crystal coin',
    accentHex: '#fb7185',
    speedMultiplier: 1.02,
    jumpMultiplier: 1.0,
    gravityMultiplier: 1.0,
    steerMultiplier: 1.08,
    extraAirJumps: 0,
    pickupRadiusBonus: 1.25,
    passiveMagnetPullRadius: 5.0,
    boostChargeMultiplier: 1.05,
    boostDurationMultiplier: 1.0,
    nearMissChargeMultiplier: 1.0,
    shieldDurationMultiplier: 1.0,
    equipmentDurationMultiplier: 1.0,
    bonusMaxHearts: 0,
    invulnerabilityBonusSec: 0,
    crystalBonusCoins: 1,
    coinBonusEveryN: 0,
    comboDecayMultiplier: 1.1,
  },
  cat: {
    id: 'cat',
    powerName: 'Double Jump',
    shortBadge: '2× JUMP',
    summary: 'Extra mid-air hop & +12% sharper steering',
    accentHex: '#f59e0b',
    speedMultiplier: 1.02,
    jumpMultiplier: 1.02,
    gravityMultiplier: 0.96,
    steerMultiplier: 1.12,
    extraAirJumps: 1,
    pickupRadiusBonus: 0,
    passiveMagnetPullRadius: 0,
    boostChargeMultiplier: 1.0,
    boostDurationMultiplier: 1.0,
    nearMissChargeMultiplier: 1.1,
    shieldDurationMultiplier: 1.0,
    equipmentDurationMultiplier: 1.0,
    bonusMaxHearts: 0,
    invulnerabilityBonusSec: 0,
    crystalBonusCoins: 0,
    coinBonusEveryN: 0,
    comboDecayMultiplier: 1.0,
  },
  penguin: {
    id: 'penguin',
    powerName: 'Glacier Nitro',
    shortBadge: 'FAST NITRO',
    summary: '+7% speed, +32% nitro charge & +28% boost time',
    accentHex: '#38bdf8',
    speedMultiplier: 1.07,
    jumpMultiplier: 1.0,
    gravityMultiplier: 1.02,
    steerMultiplier: 1.06,
    extraAirJumps: 0,
    pickupRadiusBonus: 0,
    passiveMagnetPullRadius: 0,
    boostChargeMultiplier: 1.32,
    boostDurationMultiplier: 1.28,
    nearMissChargeMultiplier: 1.15,
    shieldDurationMultiplier: 1.0,
    equipmentDurationMultiplier: 1.0,
    bonusMaxHearts: 0,
    invulnerabilityBonusSec: 0,
    crystalBonusCoins: 0,
    coinBonusEveryN: 0,
    comboDecayMultiplier: 1.0,
  },
  dog: {
    id: 'dog',
    powerName: 'Guardian Spirit',
    shortBadge: 'FAST ESCAPE',
    summary: 'Demon drops back 30% faster & +35% longer shield',
    accentHex: '#d97706',
    speedMultiplier: 1.0,
    jumpMultiplier: 1.0,
    gravityMultiplier: 1.0,
    steerMultiplier: 1.0,
    extraAirJumps: 0,
    pickupRadiusBonus: 0,
    passiveMagnetPullRadius: 0,
    boostChargeMultiplier: 1.0,
    boostDurationMultiplier: 1.0,
    nearMissChargeMultiplier: 1.0,
    shieldDurationMultiplier: 1.35,
    equipmentDurationMultiplier: 1.0,
    bonusMaxHearts: 1,
    invulnerabilityBonusSec: 0.4,
    crystalBonusCoins: 0,
    coinBonusEveryN: 0,
    comboDecayMultiplier: 1.05,
  },
  cow: {
    id: 'cow',
    powerName: 'Coin Stampede',
    shortBadge: 'BONUS COINS',
    summary: '+1 coin every 3rd pickup, +4 crystal & +45% combo',
    accentHex: '#ec4899',
    speedMultiplier: 1.0,
    jumpMultiplier: 1.0,
    gravityMultiplier: 1.0,
    steerMultiplier: 1.0,
    extraAirJumps: 0,
    pickupRadiusBonus: 0.35,
    passiveMagnetPullRadius: 0,
    boostChargeMultiplier: 1.0,
    boostDurationMultiplier: 1.0,
    nearMissChargeMultiplier: 1.0,
    shieldDurationMultiplier: 1.0,
    equipmentDurationMultiplier: 1.0,
    bonusMaxHearts: 0,
    invulnerabilityBonusSec: 0,
    crystalBonusCoins: 4,
    coinBonusEveryN: 3,
    comboDecayMultiplier: 1.45,
  },
  red_panda: {
    id: 'red_panda',
    powerName: 'Sky Master',
    shortBadge: 'POWER +30%',
    summary: '+30% all power-up durations & +40% near-miss nitro',
    accentHex: '#ea580c',
    speedMultiplier: 1.05,
    jumpMultiplier: 1.06,
    gravityMultiplier: 0.94,
    steerMultiplier: 1.08,
    extraAirJumps: 0,
    pickupRadiusBonus: 0.25,
    passiveMagnetPullRadius: 0,
    boostChargeMultiplier: 1.12,
    boostDurationMultiplier: 1.15,
    nearMissChargeMultiplier: 1.4,
    shieldDurationMultiplier: 1.3,
    equipmentDurationMultiplier: 1.3,
    bonusMaxHearts: 0,
    invulnerabilityBonusSec: 0,
    crystalBonusCoins: 1,
    coinBonusEveryN: 0,
    comboDecayMultiplier: 1.18,
  },
};

export function getCharacterPowerProfile(characterId: CharacterId): CharacterPowerProfile {
  return CHARACTER_POWER_PROFILES[characterId] ?? CHARACTER_POWER_PROFILES.rabbit;
}

export function computeCoinPickupReward(
  pickupIndex: number,
  coinMultiplier: number,
  power: CharacterPowerProfile
): number {
  const bonus =
    power.coinBonusEveryN > 0 && pickupIndex > 0 && pickupIndex % power.coinBonusEveryN === 0
      ? 1
      : 0;
  return (1 + bonus) * coinMultiplier;
}

export interface DifficultyProfile {
  forwardSpeed: number;
  obstacleDensity: number; // 0..1
  movingHazardChance: number; // 0..1
  chasmChance: number; // 0..1
}

/**
 * Computes progressive difficulty across distance traveled.
 * Opens briskly (fast enough to stay exciting) then ramps rapidly into dense traffic, frequent chasms & high speed.
 */
export function getDifficultyAtDistance(distanceMeters: number): DifficultyProfile {
  const d = Math.max(0, distanceMeters);
  const progress = Math.min(1, d / 1600);
  const rampEase = progress * progress * (3 - 2 * progress); // smoothstep

  return {
    forwardSpeed: BASE_FORWARD_SPEED + (MAX_FORWARD_SPEED - BASE_FORWARD_SPEED) * rampEase,
    obstacleDensity: d < 80 ? 0.36 + (d / 80) * 0.14 : Math.min(0.98, 0.5 + 0.48 * rampEase),
    movingHazardChance: d < 60 ? 0 : Math.min(0.84, 0.26 + 0.58 * rampEase),
    chasmChance: d < 160 ? 0 : Math.min(0.58, 0.2 + 0.38 * rampEase),
  };
}

/**
 * Decides whether a rare recovery heart should spawn on this track segment.
 * Prevents heart spam: never spawns early, enforces a wide cooldown, only spawns when injured, and stays chance-gated.
 */
export function shouldSpawnHeartPickup(
  segmentIndex: number,
  lastHeartSegment: number,
  currentHearts: number,
  maxHearts: number,
  rng: () => number = Math.random
): boolean {
  if (segmentIndex < HEART_FIRST_SEGMENT) return false;
  if (currentHearts >= maxHearts) return false;
  if (lastHeartSegment >= 0 && segmentIndex - lastHeartSegment < HEART_MIN_SEGMENT_GAP) {
    return false;
  }
  return rng() < HEART_SPAWN_CHANCE;
}

export interface DemonHitOutcome {
  nextState: DemonChaseState;
  shieldAbsorbed: boolean;
  remainingShieldSec: number;
  grantedInvulnSec: number;
  closeTimerSec: number;
  caught: boolean;
}

/**
 * Pure Subway Surfers-style chase hit resolver:
 * - Active shield absorbs the hit and keeps the demon at bay.
 * - First unprotected hit brings the demon right behind the player ('close').
 * - Second unprotected hit while 'close' catches & eats the player ('caught').
 */
export function evaluateDemonChaseOnHit(
  currentState: DemonChaseState,
  shieldTimerSec: number,
  closeDurationSec = DEMON_CLOSE_DURATION_SEC
): DemonHitOutcome {
  if (shieldTimerSec > 0) {
    return {
      nextState: currentState,
      shieldAbsorbed: true,
      remainingShieldSec: 0,
      grantedInvulnSec: 1.4,
      closeTimerSec: 0,
      caught: false,
    };
  }
  if (currentState === 'close') {
    return {
      nextState: 'caught',
      shieldAbsorbed: false,
      remainingShieldSec: 0,
      grantedInvulnSec: 0,
      closeTimerSec: 0,
      caught: true,
    };
  }
  return {
    nextState: 'close',
    shieldAbsorbed: false,
    remainingShieldSec: 0,
    grantedInvulnSec: INVULNERABILITY_SEC,
    closeTimerSec: Math.max(2, closeDurationSec),
    caught: false,
  };
}

/**
 * Advances the close-chase timer while the player runs cleanly.
 * When it reaches 0, the demon falls back behind the camera ('far').
 */
export function advanceDemonChaseTimer(
  state: DemonChaseState,
  timerSec: number,
  dt: number
): { nextState: DemonChaseState; nextTimerSec: number; escaped: boolean } {
  if (state !== 'close') {
    return { nextState: state, nextTimerSec: 0, escaped: false };
  }
  const nextTimer = Math.max(0, timerSec - Math.max(0, dt));
  if (nextTimer <= 0) {
    return { nextState: 'far', nextTimerSec: 0, escaped: true };
  }
  return { nextState: 'close', nextTimerSec: nextTimer, escaped: false };
}

/**
 * Returns the desired world Z offset behind the player for the chaser demon.
 */
export function computeDemonTargetOffsetZ(
  state: DemonChaseState,
  introRemainingSec: number,
  eatProgress = 0
): number {
  if (state === 'caught') {
    const p = Math.max(0, Math.min(1, eatProgress));
    return DEMON_CLOSE_OFFSET_Z * (1 - p) + 0.55 * p;
  }
  if (state === 'close') {
    return DEMON_CLOSE_OFFSET_Z;
  }
  if (introRemainingSec > 0) {
    return DEMON_INTRO_OFFSET_Z;
  }
  return DEMON_FAR_OFFSET_Z;
}

export type DemonHazardKind = 'boulder' | 'fish';

export interface DemonHazardOutcome {
  slowed: boolean;
  kind: DemonHazardKind | null;
  slowDurationSec: number;
  cooldownSec: number;
  pushBackZ: number;
  nextCloseTimerSec: number;
  stumbleTilt: number;
}

/**
 * Pure check for when the chasing demon clips a rock (dhunga / boulder) or fish (macha).
 * The demon stumbles, gets pushed further back, slows down, and retreats sooner.
 */
export function evaluateDemonHazardSlowdown(
  state: DemonChaseState,
  cooldownSec: number,
  currentCloseTimerSec: number,
  hazardKind: DemonHazardKind,
  demonX: number,
  demonZ: number,
  hazardX: number,
  hazardZ: number,
  hitRadius: number
): DemonHazardOutcome {
  if (state === 'caught' || cooldownSec > 0) {
    return {
      slowed: false,
      kind: null,
      slowDurationSec: 0,
      cooldownSec: Math.max(0, cooldownSec),
      pushBackZ: 0,
      nextCloseTimerSec: currentCloseTimerSec,
      stumbleTilt: 0,
    };
  }
  const dx = demonX - hazardX;
  const dz = demonZ - hazardZ;
  const r = Math.max(0.5, hitRadius);
  if (dx * dx + dz * dz > r * r) {
    return {
      slowed: false,
      kind: null,
      slowDurationSec: 0,
      cooldownSec: 0,
      pushBackZ: 0,
      nextCloseTimerSec: currentCloseTimerSec,
      stumbleTilt: 0,
    };
  }
  const isRock = hazardKind === 'boulder';
  const bonusEscape = isRock ? 1.35 : 1.0;
  return {
    slowed: true,
    kind: hazardKind,
    slowDurationSec: isRock ? 1.55 : 1.25,
    cooldownSec: isRock ? 0.95 : 0.85,
    pushBackZ: isRock ? 2.4 : 1.9,
    nextCloseTimerSec: state === 'close' ? Math.max(0.25, currentCloseTimerSec - bonusEscape) : currentCloseTimerSec,
    stumbleTilt: isRock ? 0.48 : 0.36,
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

/** Number of consecutive 48m segments per river/road zone (6 × 48m = 288m continuous stretches). */
export const BIOME_SEGMENTS_PER_ZONE = 6;

/**
 * Cycles seamlessly across World Tour destinations starting from startBiome:
 * Main City, China, India, and America cycle every 6-segment (~288m) stretch.
 * Pokhara ('lake' / 'pokhara') stays 100% river-only so players can enjoy an
 * endless Himalayan river voyage with progressively richer aquatic wildlife.
 */
export function getBiomeForSegmentIndex(segmentIndex: number, startBiome: BiomeType = 'lake'): BiomeType {
  if (startBiome === 'lake' || startBiome === 'pokhara') return 'lake';
  if (segmentIndex < BIOME_SEGMENTS_PER_ZONE) return startBiome;
  const startIdx = Math.max(0, BIOME_ORDER.indexOf(startBiome));
  const zoneStep = Math.floor(segmentIndex / BIOME_SEGMENTS_PER_ZONE);
  return BIOME_ORDER[(startIdx + zoneStep) % BIOME_ORDER.length];
}

export type RiverWildlifeKind =
  | 'fish'
  | 'heron'
  | 'turtle'
  | 'frog'
  | 'otter'
  | 'dolphin'
  | 'gharial';

export interface RiverWildlifeTier {
  kind: RiverWildlifeKind;
  minDistanceM: number;
  label: string;
}

/** Distance-progressive aquatic wildlife unlocked as players travel further down the Pokhara river. */
export const RIVER_WILDLIFE_TIERS: readonly RiverWildlifeTier[] = [
  { kind: 'fish', minDistanceM: 0, label: 'Macha' },
  { kind: 'heron', minDistanceM: 0, label: 'Bakula' },
  { kind: 'turtle', minDistanceM: 120, label: 'Kachhuwa' },
  { kind: 'frog', minDistanceM: 250, label: 'Bhyaguto' },
  { kind: 'otter', minDistanceM: 420, label: 'Oot' },
  { kind: 'dolphin', minDistanceM: 650, label: 'Shish' },
  { kind: 'gharial', minDistanceM: 900, label: 'Ghadial' },
];

export function getRiverWildlifeKindsForDistance(distanceMeters: number): RiverWildlifeKind[] {
  const safeDist = Math.max(0, Number.isFinite(distanceMeters) ? distanceMeters : 0);
  const unlocked: RiverWildlifeKind[] = [];
  for (let i = 0; i < RIVER_WILDLIFE_TIERS.length; i++) {
    if (safeDist >= RIVER_WILDLIFE_TIERS[i].minDistanceM) {
      unlocked.push(RIVER_WILDLIFE_TIERS[i].kind);
    }
  }
  return unlocked;
}

export type WaterAnimalCollisionKind =
  | 'fish'
  | 'turtle'
  | 'frog'
  | 'otter'
  | 'dolphin'
  | 'gharial';

export const WATER_ANIMAL_HIT_RADII: Record<WaterAnimalCollisionKind, number> = {
  fish: 0.58,
  turtle: 0.72,
  frog: 0.62,
  otter: 0.68,
  dolphin: 0.88,
  gharial: 0.95,
};

export const WATER_ANIMAL_HEIGHTS: Record<WaterAnimalCollisionKind, number> = {
  fish: 0.68,
  turtle: 0.65,
  frog: 0.72,
  otter: 0.72,
  dolphin: 1.05,
  gharial: 0.75,
};

export const WATER_ANIMAL_LABELS: Record<WaterAnimalCollisionKind, string> = {
  fish: 'River Fish (Macha)',
  turtle: 'River Turtle (Kachhuwa)',
  frog: 'River Frog (Bhyaguto)',
  otter: 'River Otter (Oot)',
  dolphin: 'River Dolphin (Shish)',
  gharial: 'Gharial Crocodile',
};

/**
 * Pure collision check between the player and a swimming/leaping river animal.
 * Supports jumping cleanly over swimming animals and passing underneath high-leaping ones.
 */
export function checkWaterAnimalCollision(
  px: number,
  py: number,
  pz: number,
  animal: {
    kind: WaterAnimalCollisionKind;
    x: number;
    y: number;
    z: number;
    scale?: number;
  },
  playerRadius = PLAYER_RADIUS
): boolean {
  const rawScale = animal.scale ?? 1;
  const scaleFactor = Math.max(0.85, Math.min(1.45, rawScale * 0.75));
  const hitRadius = playerRadius + WATER_ANIMAL_HIT_RADII[animal.kind] * scaleFactor;
  const dx = px - animal.x;
  const dz = pz - animal.z;
  if (dx * dx + dz * dz > hitRadius * hitRadius) return false;

  const animalBottom = animal.y - 0.35;
  const animalTop = animal.y + WATER_ANIMAL_HEIGHTS[animal.kind] * scaleFactor;
  const playerBottom = py;
  const playerTop = py + 1.2;

  return playerBottom <= animalTop && playerTop >= animalBottom;
}

export interface FishMotionState {
  /** Vertical position relative to the river surface (y = 0). Negative means submerged inside the water. */
  y: number;
  /** Pitch rotation around X axis (radians). Negative pitches nose up on emergence; positive dives nose down. */
  pitchX: number;
  /** Whether the 3D fish model should be visible (only when emerging/above water). */
  visible: boolean;
  /** Whether the fish is emerged enough to collide with the player or demon. */
  collidable: boolean;
  /** Whether the surface ripple ring should be rendered. */
  rippleVisible: boolean;
  /** Scale multiplier for the surface ripple ring. */
  rippleScaleMul: number;
  /** Opacity (0..1) for the surface ripple ring. */
  rippleOpacity: number;
}

/**
 * Only a subset of river fish periodically dive up out of the water;
 * the majority stay quietly submerged inside the river.
 */
export function shouldFishSurface(segmentIndex: number, fishIndex: number): boolean {
  if (segmentIndex === 0) {
    return fishIndex === 0 || fishIndex === 3 || fishIndex === 6;
  }
  const safeIdx = Math.abs(Math.floor(segmentIndex)) + Math.abs(Math.floor(fishIndex));
  return safeIdx % 3 === 0;
}

/**
 * Computes natural dive-and-emerge vertical motion, pitch, visibility, collision eligibility,
 * and surface splash ripples for a river fish.
 */
export function computeFishMotionState(params: {
  canSurface: boolean;
  now: number;
  phase: number;
  leapPeriod: number;
  leapDur?: number;
}): FishMotionState {
  const { canSurface, now, phase } = params;
  const leapPeriod = Math.max(2.0, params.leapPeriod);
  const leapDur = Math.max(0.6, Math.min(leapPeriod * 0.55, params.leapDur ?? 1.38));

  // Majority of fish stay peacefully inside the water, emitting only subtle underwater wake ripples
  if (!canSurface) {
    const raw = (now * 0.42 + phase * 0.6) % 1.0;
    const pulse = raw < 0 ? raw + 1.0 : raw;
    return {
      y: -0.45,
      pitchX: 0,
      visible: false,
      collidable: false,
      rippleVisible: true,
      rippleScaleMul: 0.72 + pulse * 0.9,
      rippleOpacity: 0.24 * (1 - pulse),
    };
  }

  // Surfacing fish periodically rise from deep underwater, arc above the surface, and dive back in
  const rawCycle = (now + phase * 1.3) % leapPeriod;
  const cycle = rawCycle < 0 ? rawCycle + leapPeriod : rawCycle;

  if (cycle < leapDur) {
    const arc = cycle / leapDur; // 0..1
    const y = -0.78 + Math.sin(arc * Math.PI) * 2.38; // peaks around +1.60 above water
    const pitchX = -Math.cos(arc * Math.PI) * 0.95; // nose up on ascent, nose down on dive
    const visible = y > -0.32;
    const collidable = y > -0.02;

    if (arc < 0.28) {
      const p = arc / 0.28;
      return {
        y,
        pitchX,
        visible,
        collidable,
        rippleVisible: true,
        rippleScaleMul: 0.95 + p * 2.15,
        rippleOpacity: 0.78 * (1 - p),
      };
    }
    if (arc > 0.72) {
      const p = (arc - 0.72) / 0.28;
      return {
        y,
        pitchX,
        visible,
        collidable,
        rippleVisible: true,
        rippleScaleMul: 0.95 + p * 2.25,
        rippleOpacity: 0.82 * (1 - p),
      };
    }
    return {
      y,
      pitchX,
      visible,
      collidable,
      rippleVisible: false,
      rippleScaleMul: 1.0,
      rippleOpacity: 0,
    };
  }

  // Submerged resting phase between dives; show a gentle rising swirl just before breaking surface
  const timeUntilRise = leapPeriod - cycle;
  if (timeUntilRise <= 0.65) {
    const p = 1 - timeUntilRise / 0.65;
    return {
      y: -0.78,
      pitchX: 0,
      visible: false,
      collidable: false,
      rippleVisible: true,
      rippleScaleMul: 0.65 + p * 0.8,
      rippleOpacity: 0.48 * p,
    };
  }

  const raw = (now * 0.36 + phase * 0.5) % 1.0;
  const pulse = raw < 0 ? raw + 1.0 : raw;
  return {
    y: -0.78,
    pitchX: 0,
    visible: false,
    collidable: false,
    rippleVisible: true,
    rippleScaleMul: 0.68 + pulse * 0.85,
    rippleOpacity: 0.2 * (1 - pulse),
  };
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

export const OBSTACLE_LABELS: Record<ObstacleKind, string> = {
  haystack: 'Haystack',
  boulder: 'Mountain Boulder',
  fence: 'Wooden Barrier',
  chicken: 'Running Chicken',
  goat: 'Mountain Goat',
  yak: 'Charging Yak',
  bus: 'Highway Bus',
  car: 'Speeding Car',
  bike: 'Motorbike',
  train: 'Commuter Train',
  stupa_pillar: 'Stone Pillar',
};

export const OBSTACLE_TIPS: Record<ObstacleKind, string> = {
  haystack: 'Steer around or jump cleanly over the bales.',
  boulder: 'Switch lane early — boulders hit hard on impact.',
  fence: 'Time a quick jump or carve into an open lane.',
  chicken: 'Watch side dashes — steer opposite its crossing path.',
  goat: 'Mountain goats hop across lanes; jump or dodge wide.',
  yak: 'Big hitbox! Give yaks plenty of room to the side.',
  bus: 'Listen for the horn and dodge out of the bus lane early.',
  car: 'Cars cross fast — anticipate their direction before arriving.',
  bike: 'Narrow but fast! Avoid sudden lane merges near bikes.',
  train: 'Stay off the rail lane or launch over it from a ramp.',
  stupa_pillar: 'Carve smoothly around pillars — never clip the edge.',
};

export function getObstacleDisplayName(kind?: ObstacleKind | null): string {
  if (!kind) return 'Track Obstacle';
  return OBSTACLE_LABELS[kind] ?? 'Track Obstacle';
}

export function getObstacleCounterTip(kind?: ObstacleKind | null): string {
  if (!kind) return 'Watch oncoming traffic and jump or switch lane early.';
  return OBSTACLE_TIPS[kind] ?? 'Watch oncoming traffic and jump or switch lane early.';
}

/**
 * Checks sphere/cylinder-style collision and close-shave near-misses.
 * Hitboxes closely match the visible 3D mesh so bumping an obstacle deducts a life right away.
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
    const combinedR = playerRadius + obs.radius * 0.94;
    const withinVertical = py < obs.y + obs.height * 0.94 && py + 1.15 > obs.y;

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

export interface RoofWallCollisionOutcome {
  hitRoof: RoofPlatformSpec | null;
  resolvedX: number;
  sideDeflected: boolean;
}

/**
 * Prevents the player from ever clipping inside a rideable building/rooftop platform.
 * - Head-on collision against the front wall below the roof deck reports a solid impact and ejects
 *   the player cleanly into the nearest open lane.
 * - Lateral brushing against side walls smoothly deflects the player outside the facade.
 */
export function resolveRoofWallCollision(
  prevPx: number,
  px: number,
  py: number,
  prevPz: number,
  pz: number,
  playerRadius: number,
  roofs: readonly RoofPlatformSpec[],
  onRamp: boolean,
  invulnTimer: number
): RoofWallCollisionOutcome {
  if (onRamp) {
    return { hitRoof: null, resolvedX: px, sideDeflected: false };
  }

  let resolvedX = px;
  let sideDeflected = false;
  let hitRoof: RoofPlatformSpec | null = null;

  for (let i = 0; i < roofs.length; i++) {
    const roof = roofs[i];
    // Above or near the roof deck lip — safe to run/land on top!
    if (py >= roof.y - 0.65) continue;

    const halfW = roof.width * 0.5 + playerRadius * 0.85;
    const zFront = roof.z + roof.length * 0.5;
    const zBack = roof.z - roof.length * 0.5;

    if (pz > zFront + playerRadius * 0.72 || pz < zBack - playerRadius * 0.35) continue;

    const dx = resolvedX - roof.x;
    if (Math.abs(dx) >= halfW) continue;

    const pushDir = dx >= 0 ? 1 : -1;
    const clampedOut = clampTrackX(
      roof.x + pushDir * (halfW + 0.12),
      -TRACK_HALF_WIDTH,
      TRACK_HALF_WIDTH
    );
    const wasOutsideSide = Math.abs(prevPx - roof.x) >= halfW - 0.35;
    const crossedFrontWall = prevPz >= zFront - 0.45 && pz <= zFront + playerRadius * 0.72;

    if (crossedFrontWall && !wasOutsideSide) {
      resolvedX = clampedOut;
      if (invulnTimer <= 0) {
        hitRoof = roof;
        break;
      }
      sideDeflected = true;
    } else {
      resolvedX = clampedOut;
      sideDeflected = true;
    }
  }

  return { hitRoof, resolvedX, sideDeflected };
}

function clampTrackX(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface GatePillarSpec {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface BridgeRailCollisionOutcome {
  hitRail: boolean;
  shouldTakeHit: boolean;
  resolvedX: number;
  bounceDir: number;
  impactX: number;
}

/**
 * Prevents the player from clipping sideways through suspension bridge (pul) railings and wooden pylons.
 * - While on the bridge deck below handrail height, steering into left/right cables clamps the player
 *   safely on the deck and reports a side collision bounce.
 * - While outside the bridge below handrail height, steering sideways into the exterior pylons/cables
 *   deflects the player outward and reports a collision bounce.
 * - Jumping cleanly above the top handrail cable (py >= 1.55) clears it freely.
 */
export function resolveBridgeRailCollision(
  prevPx: number,
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  segments: readonly TrackSegmentSpec[],
  invulnTimer: number
): BridgeRailCollisionOutcome {
  const railTopY = 1.55;
  let resolvedX = px;
  if (py >= railTopY) {
    return { hitRail: false, shouldTakeHit: false, resolvedX, bounceDir: 0, impactX: px };
  }

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (
      !seg.hasChasm ||
      seg.bridgeX === undefined ||
      seg.bridgeWidth === undefined ||
      seg.chasmZStart === undefined ||
      seg.chasmZEnd === undefined
    ) {
      continue;
    }

    // Bridge deck & pylons extend ~1.3m beyond each chasm edge
    if (pz > seg.chasmZStart + 1.15 || pz < seg.chasmZEnd - 1.15) continue;

    const bridgeHalf = seg.bridgeWidth * 0.5;
    const innerLimit = bridgeHalf - playerRadius * 0.55;
    const outerLimit = bridgeHalf + playerRadius * 0.55;
    const prevRelX = prevPx - seg.bridgeX;
    const relX = resolvedX - seg.bridgeX;

    // Case 1: Riding ON the bridge deck and steering sideways into left/right railing cable
    if (Math.abs(prevRelX) <= innerLimit + 0.3) {
      if (Math.abs(relX) > innerLimit) {
        const side = relX >= 0 ? 1 : -1;
        resolvedX = seg.bridgeX + side * innerLimit;
        return {
          hitRail: true,
          shouldTakeHit: invulnTimer <= 0,
          resolvedX,
          bounceDir: -side,
          impactX: seg.bridgeX + side * bridgeHalf,
        };
      }
    } else if (Math.abs(relX) < outerLimit) {
      // Case 2: Outside the bridge and steering sideways into exterior bridge pylon/cable
      const side = prevRelX >= 0 ? 1 : -1;
      resolvedX = seg.bridgeX + side * outerLimit;
      return {
        hitRail: true,
        shouldTakeHit: invulnTimer <= 0,
        resolvedX,
        bounceDir: side,
        impactX: seg.bridgeX + side * bridgeHalf,
      };
    }
  }

  return { hitRail: false, shouldTakeHit: false, resolvedX, bounceDir: 0, impactX: px };
}

export interface GatePillarCollisionOutcome {
  hitPillar: GatePillarSpec | null;
  shouldTakeHit: boolean;
  resolvedX: number;
  bounceDir: number;
}

/**
 * Checks collision against solid stone/timber pillars on country archway gates so players cannot
 * clip sideways through them when hugging the left or right edges of the corridor.
 */
export function resolveGatePillarCollision(
  px: number,
  py: number,
  pz: number,
  playerRadius: number,
  pillars: readonly GatePillarSpec[],
  invulnTimer: number
): GatePillarCollisionOutcome {
  let resolvedX = px;

  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    if (py >= p.height) continue;
    const combinedR = playerRadius + p.radius;
    const dz = Math.abs(pz - p.z);
    if (dz >= combinedR) continue;
    const dx = resolvedX - p.x;
    if (Math.abs(dx) >= combinedR) continue;

    // Push player cleanly toward center corridor
    const bounceDir = p.x >= 0 ? -1 : 1;
    resolvedX = clampTrackX(p.x + bounceDir * (combinedR + 0.08), -TRACK_HALF_WIDTH, TRACK_HALF_WIDTH);
    return {
      hitPillar: p,
      shouldTakeHit: invulnTimer <= 0,
      resolvedX,
      bounceDir,
    };
  }

  return { hitPillar: null, shouldTakeHit: false, resolvedX, bounceDir: 0 };
}

export interface TrackSideWallBounceOutcome {
  resolvedX: number;
  newVx: number;
  bounced: boolean;
  side: number;
}

/**
 * Gives the outer corridor curbs/banks crisp physical bounce recoil instead of silent clamping
 * when the player steers actively into the left or right edge wall.
 */
export function resolveTrackSideWallBounce(
  rawPx: number,
  vx: number,
  halfWidth = TRACK_HALF_WIDTH
): TrackSideWallBounceOutcome {
  if (rawPx < -halfWidth) {
    const pushingIntoWall = vx < -1.8;
    return {
      resolvedX: -halfWidth + (pushingIntoWall ? 0.14 : 0),
      newVx: pushingIntoWall ? Math.max(3.4, Math.abs(vx) * 0.36) : vx,
      bounced: pushingIntoWall,
      side: -1,
    };
  }
  if (rawPx > halfWidth) {
    const pushingIntoWall = vx > 1.8;
    return {
      resolvedX: halfWidth - (pushingIntoWall ? 0.14 : 0),
      newVx: pushingIntoWall ? -Math.max(3.4, Math.abs(vx) * 0.36) : vx,
      bounced: pushingIntoWall,
      side: 1,
    };
  }
  return { resolvedX: rawPx, newVx: vx, bounced: false, side: 0 };
}

/**
 * Scans slightly ahead of the player to surface a concise, actionable hazard warning
 * before an imminent chasm or lane obstacle.
 */
export function detectUpcomingHazardWarning(
  px: number,
  py: number,
  pz: number,
  forwardSpeed: number,
  segments: readonly TrackSegmentSpec[],
  obstacles: readonly ObstacleSpec[],
  isSafeAirPower: boolean
): HazardWarningSpec | null {
  if (isSafeAirPower || py > 5.2) return null;

  const lookAheadM = Math.min(42, Math.max(20, forwardSpeed * 0.95));
  let best: HazardWarningSpec | null = null;

  // Chasm ahead check (highest priority — instant fatal fall!)
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg.hasChasm || seg.chasmZStart === undefined || seg.chasmZEnd === undefined) continue;
    const distToChasm = pz - seg.chasmZStart;
    if (distToChasm > 2 && distToChasm <= lookAheadM + 6) {
      const bridgeCenter = seg.bridgeX ?? 0;
      const bridgeHalf = (seg.bridgeWidth ?? 3.2) * 0.5;
      const alignedWithBridge = Math.abs(px - bridgeCenter) <= bridgeHalf + 0.35;
      if (!alignedWithBridge) {
        const action = px < bridgeCenter ? 'Steer Right to Bridge or Jump!' : 'Steer Left to Bridge or Jump!';
        const cand: HazardWarningSpec = {
          kind: 'chasm',
          label: 'Chasm Ahead',
          action,
          distanceM: Math.round(distToChasm),
        };
        if (!best || cand.distanceM < best.distanceM) {
          best = cand;
        }
      }
    }
  }

  // Imminent obstacle in or crossing the player's path
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.hit) continue;
    const distAhead = pz - obs.z;
    if (distAhead < 2.2 || distAhead > lookAheadM) continue;
    if (py >= obs.y + obs.height * 0.94 + 0.4) continue;

    const dx = obs.x - px;
    const willCrossPath =
      obs.vx !== 0 &&
      Math.abs(dx) < obs.radius + 4.4 &&
      ((obs.vx > 0 && dx < 0.8) || (obs.vx < 0 && dx > -0.8));
    const inLane = Math.abs(dx) <= obs.radius + PLAYER_RADIUS + 0.75;

    if (!inLane && !willCrossPath) continue;

    const label = OBSTACLE_LABELS[obs.kind];
    const isTall = obs.kind === 'train' || obs.kind === 'bus' || obs.kind === 'stupa_pillar';
    const action = isTall
      ? dx >= 0
        ? 'Steer Left Now!'
        : 'Steer Right Now!'
      : obs.vx !== 0
      ? 'Jump or Dodge Lane!'
      : 'Jump or Steer Clear!';

    const cand: HazardWarningSpec = {
      kind: 'obstacle',
      obstacleKind: obs.kind,
      label: obs.vx !== 0 ? `${label} Crossing` : label,
      action,
      distanceM: Math.round(distAhead),
    };

    if (!best || (best.kind !== 'chasm' && cand.distanceM < best.distanceM)) {
      best = cand;
    }
  }

  return best;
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
  rocketTimer: number,
  boostDurationSec = TURBO_BOOST_DURATION_SEC
): BoostActivationOutcome {
  if (boostCharge >= 1 && boostTimer <= 0 && rocketTimer <= 0) {
    return {
      activated: true,
      boostCharge: 0,
      boostTimer: boostDurationSec,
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
    unlockedTubes: ['classic'],
    selectedTube: 'classic',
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
    const validTubeIds = new Set<TubeId>(SHOP_TUBES.map((t) => t.id));

    const unlockedCharacters = Array.isArray(parsed.unlockedCharacters)
      ? Array.from(new Set<CharacterId>(['rabbit', ...parsed.unlockedCharacters.filter((c): c is CharacterId => validCharIds.has(c))]))
      : defaults.unlockedCharacters;
    const unlockedLocations = Array.isArray(parsed.unlockedLocations)
      ? Array.from(new Set<BiomeType>(['lake', 'city', ...parsed.unlockedLocations.filter((l): l is BiomeType => validLocIds.has(l))]))
      : defaults.unlockedLocations;
    const unlockedTubes = Array.isArray(parsed.unlockedTubes)
      ? Array.from(new Set<TubeId>(['classic', ...parsed.unlockedTubes.filter((t): t is TubeId => validTubeIds.has(t))]))
      : defaults.unlockedTubes;

    const selectedCharacter =
      parsed.selectedCharacter && unlockedCharacters.includes(parsed.selectedCharacter)
        ? parsed.selectedCharacter
        : 'rabbit';
    const selectedLocation =
      parsed.selectedLocation && unlockedLocations.includes(parsed.selectedLocation)
        ? parsed.selectedLocation
        : 'lake';
    const selectedTube =
      parsed.selectedTube && unlockedTubes.includes(parsed.selectedTube)
        ? parsed.selectedTube
        : 'classic';

    return {
      bestDistance: Math.max(best.bestDistance, Math.max(0, Math.round(Number(parsed.bestDistance) || 0))),
      bestScore: Math.max(best.bestScore, Math.max(0, Math.round(Number(parsed.bestScore) || 0))),
      coinsBank: Math.max(0, Math.round(Number(parsed.coinsBank ?? defaults.coinsBank) || 0)),
      diamondsBank: Math.max(0, Math.round(Number(parsed.diamondsBank ?? defaults.diamondsBank) || 0)),
      unlockedCharacters,
      selectedCharacter,
      unlockedLocations,
      selectedLocation,
      unlockedTubes,
      selectedTube,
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

export function purchaseOrSelectTube(
  progress: PlayerProgress,
  tubeId: TubeId
): { progress: PlayerProgress; ok: boolean; currency?: 'free' | 'coins' | 'diamonds' } {
  if (progress.unlockedTubes.includes(tubeId)) {
    return {
      ok: true,
      currency: 'free',
      progress: { ...progress, selectedTube: tubeId },
    };
  }
  const item = SHOP_TUBES.find((t) => t.id === tubeId);
  if (!item) {
    return { ok: false, progress };
  }
  if (item.diamondCost > 0) {
    if (progress.diamondsBank < item.diamondCost) {
      return { ok: false, progress };
    }
    return {
      ok: true,
      currency: 'diamonds',
      progress: {
        ...progress,
        diamondsBank: progress.diamondsBank - item.diamondCost,
        unlockedTubes: [...progress.unlockedTubes, tubeId],
        selectedTube: tubeId,
      },
    };
  }
  if (progress.coinsBank < item.cost) {
    return { ok: false, progress };
  }
  return {
    ok: true,
    currency: 'coins',
    progress: {
      ...progress,
      coinsBank: progress.coinsBank - item.cost,
      unlockedTubes: [...progress.unlockedTubes, tubeId],
      selectedTube: tubeId,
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

