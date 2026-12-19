import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  clampInt,
  isSafeId,
  MAX_COINS_BANK_BOUND,
  MAX_DISTANCE_BOUND,
  MAX_SCORE_BOUND,
  mergeLocalAndCloudProgress,
  sanitizeBiome,
  sanitizeCharacter,
  sanitizeDisplayName,
  sanitizePhotoUrl,
  sanitizeRunPayload,
  sanitizeUnlockedCharacters,
  sanitizeUnlockedLocations,
  type CloudRunRecord,
  type CloudUserProfile,
  type LeaderboardEntryData,
} from '../game/onlineRules';
import { clampGameSettings } from '../game/rules';
import type {
  BiomeType,
  CharacterId,
  GameSettings,
  PlayerProgress,
  RunSummary,
} from '../game/types';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return 0;
}

function buildSafeProfilePayload(
  uid: string,
  displayName: string,
  photoURL: string,
  progress: PlayerProgress,
  totalRuns: number,
  totalCoinsEarned: number
) {
  return {
    userId: uid,
    displayName: sanitizeDisplayName(displayName),
    photoURL: sanitizePhotoUrl(photoURL),
    bestDistance: clampInt(progress.bestDistance, 0, 0, MAX_DISTANCE_BOUND),
    bestScore: clampInt(progress.bestScore, 0, 0, MAX_SCORE_BOUND),
    coinsBank: clampInt(progress.coinsBank, 0, 0, MAX_COINS_BANK_BOUND),
    totalRuns: clampInt(totalRuns, 0, 0, 1_000_000),
    totalCoinsEarned: clampInt(totalCoinsEarned, 0, 0, MAX_SCORE_BOUND),
    unlockedCharacters: sanitizeUnlockedCharacters(progress.unlockedCharacters),
    selectedCharacter: sanitizeCharacter(progress.selectedCharacter),
    unlockedLocations: sanitizeUnlockedLocations(progress.unlockedLocations),
    selectedLocation: sanitizeBiome(progress.selectedLocation),
  };
}

function buildSafeSettingsPayload(uid: string, settings: GameSettings) {
  const clean = clampGameSettings(settings);
  return {
    userId: uid,
    muted: clean.muted,
    musicTrack: clean.musicTrack,
    musicVolume: clean.musicVolume,
    sfxVolume: clean.sfxVolume,
    ambienceVolume: clean.ambienceVolume,
    graphicsQuality: clean.graphicsQuality,
    brightness: clean.brightness,
    fov: Math.round(clean.fov),
    cameraShake: clean.cameraShake,
    autoWeather: clean.autoWeather,
    showControlHints: clean.showControlHints,
    steerSensitivity: clean.steerSensitivity,
    updatedAt: serverTimestamp(),
  };
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

export interface SignInSyncResult {
  profile: CloudUserProfile;
  progress: PlayerProgress;
  settings: GameSettings;
}

/**
 * Loads existing cloud profile/settings/leaderboard entry, merges cleanly with local state,
 * and atomically ensures /users/{uid}, /users/{uid}/settings/preferences, and /leaderboard/{uid} exist.
 */
export async function syncOnSignIn(
  user: User,
  localProgress: PlayerProgress,
  localSettings: GameSettings
): Promise<SignInSyncResult> {
  const uid = user.uid;
  if (!isSafeId(uid)) {
    throw new Error('Invalid authenticated user ID.');
  }

  const userPath = `users/${uid}`;
  const prefsPath = `users/${uid}/settings/preferences`;
  const lbPath = `leaderboard/${uid}`;

  const userRef = doc(db, 'users', uid);
  const prefsRef = doc(db, 'users', uid, 'settings', 'preferences');
  const lbRef = doc(db, 'leaderboard', uid);

  let userSnap;
  let prefsSnap;
  let lbSnap;

  try {
    [userSnap, prefsSnap, lbSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(prefsRef),
      getDoc(lbRef),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const existingUser = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : null;
  const existingPrefs = prefsSnap.exists() ? (prefsSnap.data() as Partial<GameSettings>) : null;
  const existingLb = lbSnap.exists() ? (lbSnap.data() as Record<string, unknown>) : null;

  const mergedProgress = existingUser
    ? mergeLocalAndCloudProgress(localProgress, {
        bestDistance: Number(existingUser.bestDistance) || 0,
        bestScore: Number(existingUser.bestScore) || 0,
        coinsBank: Number(existingUser.coinsBank) || 0,
        unlockedCharacters: existingUser.unlockedCharacters as CharacterId[],
        selectedCharacter: existingUser.selectedCharacter as CharacterId,
        unlockedLocations: existingUser.unlockedLocations as BiomeType[],
        selectedLocation: existingUser.selectedLocation as BiomeType,
      })
    : mergeLocalAndCloudProgress(localProgress, {});

  const displayName = sanitizeDisplayName(
    typeof existingUser?.displayName === 'string' && existingUser.displayName.trim()
      ? existingUser.displayName
      : user.displayName || user.email?.split('@')[0] || 'Racer'
  );
  const photoURL = sanitizePhotoUrl(
    user.photoURL || (typeof existingUser?.photoURL === 'string' ? existingUser.photoURL : '')
  );
  const totalRuns = clampInt(existingUser?.totalRuns, 0, 0, 1_000_000);
  const totalCoinsEarned = clampInt(existingUser?.totalCoinsEarned, mergedProgress.coinsBank, 0, MAX_SCORE_BOUND);

  const mergedSettings = existingPrefs ? clampGameSettings(existingPrefs) : clampGameSettings(localSettings);

  // Enforce monotonic leaderboard scores
  const lbBestScore = Math.max(
    mergedProgress.bestScore,
    clampInt(existingLb?.bestScore, 0, 0, MAX_SCORE_BOUND)
  );
  const lbBestDistance = Math.max(
    mergedProgress.bestDistance,
    clampInt(existingLb?.bestDistance, 0, 0, MAX_DISTANCE_BOUND)
  );
  mergedProgress.bestScore = lbBestScore;
  mergedProgress.bestDistance = lbBestDistance;

  const profileData = buildSafeProfilePayload(
    uid,
    displayName,
    photoURL,
    mergedProgress,
    totalRuns,
    totalCoinsEarned
  );

  const batch = writeBatch(db);
  if (existingUser) {
    const { userId: _omit, ...updatable } = profileData;
    batch.update(userRef, {
      ...updatable,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(userRef, {
      ...profileData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!existingPrefs) {
    batch.set(prefsRef, buildSafeSettingsPayload(uid, mergedSettings));
  }

  const lbBase = {
    displayName: profileData.displayName,
    photoURL: profileData.photoURL,
    bestScore: lbBestScore,
    bestDistance: lbBestDistance,
    selectedCharacter: profileData.selectedCharacter,
    selectedLocation: profileData.selectedLocation,
    updatedAt: serverTimestamp(),
  };

  if (existingLb) {
    batch.update(lbRef, lbBase);
  } else {
    batch.set(lbRef, {
      userId: uid,
      ...lbBase,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} | ${prefsPath} | ${lbPath}`);
  }

  return {
    profile: profileData,
    progress: mergedProgress,
    settings: mergedSettings,
  };
}

export async function syncProfileAndShop(
  user: User,
  profile: CloudUserProfile,
  progress: PlayerProgress,
  opts?: { coinsEarnedDelta?: number; displayNameOverride?: string }
): Promise<CloudUserProfile> {
  const uid = user.uid;
  if (!isSafeId(uid)) return profile;

  const nextBestScore = Math.max(profile.bestScore, progress.bestScore);
  const nextBestDistance = Math.max(profile.bestDistance, progress.bestDistance);
  const nextTotalCoins = profile.totalCoinsEarned + Math.max(0, Math.round(opts?.coinsEarnedDelta ?? 0));
  const nextDisplayName = sanitizeDisplayName(opts?.displayNameOverride ?? profile.displayName);

  const nextProfile = buildSafeProfilePayload(
    uid,
    nextDisplayName,
    profile.photoURL || user.photoURL || '',
    {
      ...progress,
      bestScore: nextBestScore,
      bestDistance: nextBestDistance,
    },
    profile.totalRuns,
    nextTotalCoins
  );

  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboard', uid);

  const { userId: _omit, ...updatable } = nextProfile;
  const batch = writeBatch(db);
  batch.update(userRef, {
    ...updatable,
    updatedAt: serverTimestamp(),
  });
  batch.update(lbRef, {
    displayName: nextProfile.displayName,
    photoURL: nextProfile.photoURL,
    bestScore: nextProfile.bestScore,
    bestDistance: nextProfile.bestDistance,
    selectedCharacter: nextProfile.selectedCharacter,
    selectedLocation: nextProfile.selectedLocation,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  return nextProfile;
}

export async function recordCompletedRun(
  user: User,
  profile: CloudUserProfile,
  summary: RunSummary,
  biome: BiomeType,
  character: CharacterId,
  progress: PlayerProgress
): Promise<CloudUserProfile> {
  const uid = user.uid;
  if (!isSafeId(uid)) return profile;

  const cleanRun = sanitizeRunPayload(summary, biome, character);
  const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const nextBestScore = Math.max(profile.bestScore, progress.bestScore, cleanRun.score);
  const nextBestDistance = Math.max(profile.bestDistance, progress.bestDistance, cleanRun.distance);
  const nextTotalRuns = profile.totalRuns + 1;

  const nextProfile = buildSafeProfilePayload(
    uid,
    profile.displayName,
    profile.photoURL || user.photoURL || '',
    {
      ...progress,
      bestScore: nextBestScore,
      bestDistance: nextBestDistance,
    },
    nextTotalRuns,
    profile.totalCoinsEarned
  );

  const userRef = doc(db, 'users', uid);
  const runRef = doc(db, 'users', uid, 'runs', runId);
  const lbRef = doc(db, 'leaderboard', uid);

  const { userId: _omit, ...updatable } = nextProfile;
  const batch = writeBatch(db);

  batch.update(userRef, {
    ...updatable,
    updatedAt: serverTimestamp(),
  });

  batch.set(runRef, {
    runId,
    userId: uid,
    ...cleanRun,
    createdAt: serverTimestamp(),
  });

  batch.update(lbRef, {
    displayName: nextProfile.displayName,
    photoURL: nextProfile.photoURL,
    bestScore: nextProfile.bestScore,
    bestDistance: nextProfile.bestDistance,
    selectedCharacter: nextProfile.selectedCharacter,
    selectedLocation: nextProfile.selectedLocation,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/runs/${runId}`);
  }

  return nextProfile;
}

export async function saveCloudSettings(user: User, settings: GameSettings): Promise<void> {
  const uid = user.uid;
  if (!isSafeId(uid)) return;
  const prefsRef = doc(db, 'users', uid, 'settings', 'preferences');
  const payload = buildSafeSettingsPayload(uid, settings);

  try {
    const batch = writeBatch(db);
    const { userId: _omit, ...updatable } = payload;
    batch.update(prefsRef, updatable);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/settings/preferences`);
  }
}

export function subscribeLeaderboard(
  maxEntries: number,
  onData: (entries: LeaderboardEntryData[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const boundedLimit = Math.min(50, Math.max(1, Math.round(maxEntries)));
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('bestScore', '>=', 0),
    orderBy('bestScore', 'desc'),
    limit(boundedLimit)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: LeaderboardEntryData[] = snapshot.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          userId: String(data.userId ?? d.id),
          displayName: sanitizeDisplayName(typeof data.displayName === 'string' ? data.displayName : 'Racer'),
          photoURL: sanitizePhotoUrl(typeof data.photoURL === 'string' ? data.photoURL : ''),
          bestScore: clampInt(data.bestScore, 0, 0, MAX_SCORE_BOUND),
          bestDistance: clampInt(data.bestDistance, 0, 0, MAX_DISTANCE_BOUND),
          selectedCharacter: sanitizeCharacter(data.selectedCharacter),
          selectedLocation: sanitizeBiome(data.selectedLocation),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(rows);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error already logged cleanly via handleFirestoreError
      }
    }
  );
}

export async function fetchRecentRuns(userId: string, maxEntries = 20): Promise<CloudRunRecord[]> {
  if (!isSafeId(userId)) return [];
  const boundedLimit = Math.min(50, Math.max(1, Math.round(maxEntries)));
  const path = `users/${userId}/runs`;

  try {
    const q = query(
      collection(db, 'users', userId, 'runs'),
      where('userId', '==', userId),
      limit(boundedLimit)
    );
    const snap = await getDocs(q);
    const items: CloudRunRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        runId: String(data.runId ?? d.id),
        userId: String(data.userId ?? userId),
        distance: clampInt(data.distance, 0, 0, MAX_DISTANCE_BOUND),
        score: clampInt(data.score, 0, 0, MAX_SCORE_BOUND),
        coins: clampInt(data.coins, 0, 0, 100_000),
        nearMissCount: clampInt(data.nearMissCount, 0, 0, 10_000),
        maxCombo: clampInt(data.maxCombo, 1, 1, 100),
        biome: sanitizeBiome(data.biome),
        character: sanitizeCharacter(data.character),
        causeOfEnd: data.causeOfEnd === 'chasm' ? 'chasm' : 'obstacles',
        createdAtMs: toMillis(data.createdAt),
      };
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
