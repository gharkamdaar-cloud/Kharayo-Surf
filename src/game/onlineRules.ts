import { SHOP_CHARACTERS, SHOP_LOCATIONS, SHOP_TUBES } from './rules';
import type { BiomeType, CharacterId, PlayerProgress, RunSummary, TubeId } from './types';

export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_PHOTO_URL_LENGTH = 500;
export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export const MAX_DISTANCE_BOUND = 1_000_000;
export const MAX_SCORE_BOUND = 100_000_000;
export const MAX_COINS_BANK_BOUND = 10_000_000;
export const MAX_DIAMONDS_BANK_BOUND = 1_000_000;
export const MAX_RUN_COINS_BOUND = 100_000;
export const MAX_NEAR_MISS_BOUND = 10_000;
export const MAX_COMBO_BOUND = 100;
export const ADMIN_EMAIL = 'gharkamdaar@gmail.com';
export const PAYMENT_REFERENCE_PATTERN = /^[a-zA-Z0-9_\-./]{4,64}$/;

export interface LeaderboardEntryData {
  userId: string;
  displayName: string;
  photoURL: string;
  bestScore: number;
  bestDistance: number;
  selectedCharacter: CharacterId;
  selectedLocation: BiomeType;
  updatedAtMs: number;
}

export interface CloudRunRecord {
  runId: string;
  userId: string;
  distance: number;
  score: number;
  coins: number;
  nearMissCount: number;
  maxCombo: number;
  biome: BiomeType;
  character: CharacterId;
  causeOfEnd: 'obstacles' | 'chasm';
  createdAtMs: number;
}

export interface CloudUserProfile {
  userId: string;
  displayName: string;
  photoURL: string;
  bestDistance: number;
  bestScore: number;
  coinsBank: number;
  diamondsBank: number;
  totalRuns: number;
  totalCoinsEarned: number;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  unlockedLocations: BiomeType[];
  selectedLocation: BiomeType;
  unlockedTubes: TubeId[];
  selectedTube: TubeId;
}

const VALID_CHARACTERS = new Set<CharacterId>(SHOP_CHARACTERS.map((c) => c.id));
const VALID_TUBES = new Set<TubeId>(SHOP_TUBES.map((t) => t.id));
const VALID_BIOMES = new Set<BiomeType>([
  'lake',
  'city',
  'pokhara',
  'mustang',
  'kathmandu',
  'everest',
  'chitwan',
  'lumbini',
  'china',
  'america',
  'india',
]);

export function isSafeId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && SAFE_ID_PATTERN.test(id);
}

export function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Racer'): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned.length > 0 ? cleaned : fallback;
  return base.slice(0, MAX_DISPLAY_NAME_LENGTH);
}

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_URL_LENGTH) return '';
  if (!trimmed.startsWith('https://')) return '';
  return trimmed;
}

export function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function sanitizeCharacter(raw: unknown): CharacterId {
  if (typeof raw === 'string' && VALID_CHARACTERS.has(raw as CharacterId)) {
    return raw as CharacterId;
  }
  return 'rabbit';
}

export function sanitizeBiome(raw: unknown): BiomeType {
  if (typeof raw === 'string' && VALID_BIOMES.has(raw as BiomeType)) {
    return raw as BiomeType;
  }
  return 'lake';
}

export function sanitizeUnlockedCharacters(raw: unknown): CharacterId[] {
  const items = Array.isArray(raw) ? raw : [];
  const valid = items
    .map((c) => (typeof c === 'string' && VALID_CHARACTERS.has(c as CharacterId) ? (c as CharacterId) : null))
    .filter((c): c is CharacterId => c !== null);
  return Array.from(new Set<CharacterId>(['rabbit', ...valid])).slice(0, 7);
}

export function sanitizeUnlockedLocations(raw: unknown): BiomeType[] {
  const validShopIds = new Set<BiomeType>(SHOP_LOCATIONS.map((l) => l.id));
  const items = Array.isArray(raw) ? raw : [];
  const valid = items
    .map((l) =>
      typeof l === 'string' && (VALID_BIOMES.has(l as BiomeType) || validShopIds.has(l as BiomeType))
        ? (l as BiomeType)
        : null
    )
    .filter((l): l is BiomeType => l !== null);
  return Array.from(new Set<BiomeType>(['lake', 'city', ...valid])).slice(0, 11);
}

export function sanitizeTube(raw: unknown): TubeId {
  if (typeof raw === 'string' && VALID_TUBES.has(raw as TubeId)) {
    return raw as TubeId;
  }
  return 'classic';
}

export function sanitizeUnlockedTubes(raw: unknown): TubeId[] {
  const items = Array.isArray(raw) ? raw : [];
  const valid = items
    .map((t) => (typeof t === 'string' && VALID_TUBES.has(t as TubeId) ? (t as TubeId) : null))
    .filter((t): t is TubeId => t !== null);
  return Array.from(new Set<TubeId>(['classic', ...valid])).slice(0, 8);
}

/**
 * Non-destructively merges local guest progress with a cloud account save so
 * players never lose earned coins, records, or unlocked items across devices.
 */
export function mergeLocalAndCloudProgress(
  local: PlayerProgress,
  cloud: Partial<PlayerProgress>
): PlayerProgress {
  const unlockedCharacters = sanitizeUnlockedCharacters([
    ...local.unlockedCharacters,
    ...(Array.isArray(cloud.unlockedCharacters) ? cloud.unlockedCharacters : []),
  ]);
  const unlockedLocations = sanitizeUnlockedLocations([
    ...local.unlockedLocations,
    ...(Array.isArray(cloud.unlockedLocations) ? cloud.unlockedLocations : []),
  ]);
  const unlockedTubes = sanitizeUnlockedTubes([
    ...local.unlockedTubes,
    ...(Array.isArray(cloud.unlockedTubes) ? cloud.unlockedTubes : []),
  ]);

  const preferredChar = cloud.selectedCharacter ? sanitizeCharacter(cloud.selectedCharacter) : local.selectedCharacter;
  const selectedCharacter = unlockedCharacters.includes(preferredChar) ? preferredChar : 'rabbit';

  const preferredLoc = cloud.selectedLocation ? sanitizeBiome(cloud.selectedLocation) : local.selectedLocation;
  const selectedLocation = unlockedLocations.includes(preferredLoc) ? preferredLoc : 'lake';

  const preferredTube = cloud.selectedTube ? sanitizeTube(cloud.selectedTube) : local.selectedTube;
  const selectedTube = unlockedTubes.includes(preferredTube) ? preferredTube : 'classic';

  return {
    bestDistance: clampInt(Math.max(local.bestDistance, Number(cloud.bestDistance) || 0), 0, 0, MAX_DISTANCE_BOUND),
    bestScore: clampInt(Math.max(local.bestScore, Number(cloud.bestScore) || 0), 0, 0, MAX_SCORE_BOUND),
    coinsBank: clampInt(Math.max(local.coinsBank, Number(cloud.coinsBank) || 0), 0, 0, MAX_COINS_BANK_BOUND),
    // Paid diamonds are authoritative from the cloud account (never inflated by local storage)
    diamondsBank:
      cloud.diamondsBank !== undefined && cloud.diamondsBank !== null
        ? clampInt(cloud.diamondsBank, 0, 0, MAX_DIAMONDS_BANK_BOUND)
        : 0,
    unlockedCharacters,
    selectedCharacter,
    unlockedLocations,
    selectedLocation,
    unlockedTubes,
    selectedTube,
  };
}

export function sanitizeRunPayload(
  summary: RunSummary,
  biome: BiomeType,
  character: CharacterId
): {
  distance: number;
  score: number;
  coins: number;
  nearMissCount: number;
  maxCombo: number;
  biome: BiomeType;
  character: CharacterId;
  causeOfEnd: 'obstacles' | 'chasm';
} {
  return {
    distance: clampInt(summary.distance, 0, 0, MAX_DISTANCE_BOUND),
    score: clampInt(summary.score, 0, 0, MAX_SCORE_BOUND),
    coins: clampInt(summary.coins, 0, 0, MAX_RUN_COINS_BOUND),
    nearMissCount: clampInt(summary.nearMissCount, 0, 0, MAX_NEAR_MISS_BOUND),
    maxCombo: clampInt(summary.maxCombo, 1, 1, MAX_COMBO_BOUND),
    biome: sanitizeBiome(biome),
    character: sanitizeCharacter(character),
    causeOfEnd: summary.causeOfEnd === 'chasm' ? 'chasm' : 'obstacles',
  };
}

export function computePlayerRank(
  entries: readonly LeaderboardEntryData[],
  userId: string | null | undefined
): number | null {
  if (!userId) return null;
  const idx = entries.findIndex((e) => e.userId === userId);
  return idx >= 0 ? idx + 1 : null;
}

export function formatRelativeTime(ms: number, nowMs = Date.now()): string {
  if (!Number.isFinite(ms) || ms <= 0) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString();
}

export type PlayAccessMode = 'unselected' | 'google' | 'guest';

export const GUEST_MODE_STORAGE_KEY = 'kharayo_surf_guest_mode';

export function resolvePlayAccessMode(isSignedIn: boolean, guestSelected: boolean): PlayAccessMode {
  if (isSignedIn) return 'google';
  if (guestSelected) return 'guest';
  return 'unselected';
}

export function canStartGame(isSignedIn: boolean, guestSelected: boolean): boolean {
  return resolvePlayAccessMode(isSignedIn, guestSelected) !== 'unselected';
}

export function shouldShowEntryGate(
  authReady: boolean,
  isSignedIn: boolean,
  guestSelected: boolean,
  autoStart: boolean
): boolean {
  if (autoStart || !authReady) return false;
  return !canStartGame(isSignedIn, guestSelected);
}

export function sanitizePaymentReference(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, '')
    .slice(0, 64);
}

export function isValidPaymentReference(raw: string): boolean {
  return PAYMENT_REFERENCE_PATTERN.test(raw);
}

export function sanitizeSenderInfo(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function isAdminEmail(email: string | null | undefined, emailVerified?: boolean | null): boolean {
  if (!email || !emailVerified) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

