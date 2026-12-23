import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  clampInt,
  isSafeId,
  isValidPaymentReference,
  MAX_COINS_BANK_BOUND,
  MAX_DIAMONDS_BANK_BOUND,
  MAX_DISTANCE_BOUND,
  MAX_SCORE_BOUND,
  mergeLocalAndCloudProgress,
  sanitizeBiome,
  sanitizeCharacter,
  sanitizeDisplayName,
  sanitizePaymentReference,
  sanitizePhotoUrl,
  sanitizeRunPayload,
  sanitizeSenderInfo,
  sanitizeTube,
  sanitizeUnlockedCharacters,
  sanitizeUnlockedLocations,
  sanitizeUnlockedTubes,
  type CloudRunRecord,
  type CloudUserProfile,
  type LeaderboardEntryData,
} from '../game/onlineRules';
import { clampGameSettings, getDiamondPackById } from '../game/rules';
import type {
  BiomeType,
  CharacterId,
  GameSettings,
  PaymentGatewayConfig,
  PaymentMethod,
  PaymentOrderRecord,
  PlayerProgress,
  RunSummary,
  TubeId,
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
    diamondsBank: clampInt(progress.diamondsBank, 0, 0, MAX_DIAMONDS_BANK_BOUND),
    totalRuns: clampInt(totalRuns, 0, 0, 1_000_000),
    totalCoinsEarned: clampInt(totalCoinsEarned, 0, 0, MAX_SCORE_BOUND),
    unlockedCharacters: sanitizeUnlockedCharacters(progress.unlockedCharacters),
    selectedCharacter: sanitizeCharacter(progress.selectedCharacter),
    unlockedLocations: sanitizeUnlockedLocations(progress.unlockedLocations),
    selectedLocation: sanitizeBiome(progress.selectedLocation),
    unlockedTubes: sanitizeUnlockedTubes(progress.unlockedTubes),
    selectedTube: sanitizeTube(progress.selectedTube),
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
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const [prefsSnap, lbSnap] = await Promise.all([
    userSnap.exists()
      ? getDoc(prefsRef).catch((error) => handleFirestoreError(error, OperationType.GET, prefsPath))
      : Promise.resolve(null),
    getDoc(lbRef).catch((error) => handleFirestoreError(error, OperationType.GET, lbPath)),
  ]);

  const existingUser = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : null;
  const existingPrefs = prefsSnap && prefsSnap.exists() ? (prefsSnap.data() as Partial<GameSettings>) : null;
  const existingLb = lbSnap.exists() ? (lbSnap.data() as Record<string, unknown>) : null;

  const mergedProgress = existingUser
    ? mergeLocalAndCloudProgress(localProgress, {
        bestDistance: Number(existingUser.bestDistance) || 0,
        bestScore: Number(existingUser.bestScore) || 0,
        coinsBank: Number(existingUser.coinsBank) || 0,
        diamondsBank: Number(existingUser.diamondsBank) || 0,
        unlockedCharacters: existingUser.unlockedCharacters as CharacterId[],
        selectedCharacter: existingUser.selectedCharacter as CharacterId,
        unlockedLocations: existingUser.unlockedLocations as BiomeType[],
        selectedLocation: existingUser.selectedLocation as BiomeType,
        unlockedTubes: existingUser.unlockedTubes as TubeId[],
        selectedTube: existingUser.selectedTube as TubeId,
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
    existingUser ? mergedProgress : { ...mergedProgress, diamondsBank: 0 },
    totalRuns,
    totalCoinsEarned
  );

  const batch = writeBatch(db);
  if (existingUser) {
    const { userId: _omit, diamondsBank: _omitDiamonds, ...updatable } = profileData;
    batch.update(userRef, {
      ...updatable,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(userRef, {
      ...profileData,
      diamondsBank: 0,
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
  opts?: { coinsEarnedDelta?: number; displayNameOverride?: string; spentDiamonds?: boolean }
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

  const batch = writeBatch(db);
  if (opts?.spentDiamonds) {
    const { userId: _omit, ...updatable } = nextProfile;
    batch.update(userRef, {
      ...updatable,
      updatedAt: serverTimestamp(),
    });
  } else {
    const { userId: _omit, diamondsBank: _omitDiamonds, ...updatable } = nextProfile;
    batch.update(userRef, {
      ...updatable,
      updatedAt: serverTimestamp(),
    });
  }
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

  const { userId: _omit, diamondsBank: _omitDiamonds, ...updatable } = nextProfile;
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

export async function fetchPaymentGatewayConfig(): Promise<PaymentGatewayConfig> {
  const fallback: PaymentGatewayConfig = {
    esewaGatewayEnabled: false,
    esewaEnv: 'uat',
    esewaDisplayId: '',
    esewaAccountName: '',
    bankConfigured: false,
    bankName: '',
    bankAccountName: '',
    bankAccountNumber: '',
    bankBranch: '',
  };
  try {
    const resp = await fetch('/api/payments/config');
    if (!resp.ok) return fallback;
    const data = (await resp.json()) as Partial<PaymentGatewayConfig>;
    return {
      esewaGatewayEnabled: Boolean(data.esewaGatewayEnabled),
      esewaEnv: data.esewaEnv === 'prod' ? 'prod' : 'uat',
      esewaDisplayId: String(data.esewaDisplayId || '').slice(0, 40),
      esewaAccountName: String(data.esewaAccountName || '').slice(0, 60),
      bankConfigured: Boolean(data.bankConfigured),
      bankName: String(data.bankName || '').slice(0, 80),
      bankAccountName: String(data.bankAccountName || '').slice(0, 80),
      bankAccountNumber: String(data.bankAccountNumber || '').slice(0, 50),
      bankBranch: String(data.bankBranch || '').slice(0, 80),
    };
  } catch {
    return fallback;
  }
}

export interface EsewaInitiateResponse {
  formUrl: string;
  transactionUuid: string;
  packId: string;
  amountNpr: number;
  diamonds: number;
  fields: Record<string, string>;
}

const ALLOWED_ESEWA_FORM_URLS = new Set([
  'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
  'https://epay.esewa.com.np/api/epay/main/v2/form',
]);

export async function initiateEsewaCheckout(user: User, packId: string): Promise<EsewaInitiateResponse> {
  const idToken = await user.getIdToken();
  const resp = await fetch('/api/payments/esewa/initiate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ packId }),
  });
  const body = (await resp.json().catch(() => ({}))) as Partial<EsewaInitiateResponse> & {
    error?: string;
    code?: string;
  };
  if (!resp.ok || !body.formUrl || !body.fields || !ALLOWED_ESEWA_FORM_URLS.has(body.formUrl)) {
    throw new Error(body.error || 'Could not start eSewa payment right now.');
  }
  return body as EsewaInitiateResponse;
}

function mapPaymentOrderDoc(id: string, data: Record<string, unknown>): PaymentOrderRecord {
  return {
    orderId: String(data.orderId ?? id),
    userId: String(data.userId ?? ''),
    userName: sanitizeDisplayName(typeof data.userName === 'string' ? data.userName : 'Racer'),
    packId:
      data.packId === 'bag' || data.packId === 'chest' || data.packId === 'vault' ? data.packId : 'pouch',
    packName: String(data.packName ?? 'Diamond Pack').slice(0, 40),
    diamonds: clampInt(data.diamonds, 0, 0, MAX_DIAMONDS_BANK_BOUND),
    amountNpr: clampInt(data.amountNpr, 0, 0, 1_000_000),
    paymentMethod: data.paymentMethod === 'bank_transfer' ? 'bank_transfer' : 'esewa',
    referenceId: String(data.referenceId ?? '').slice(0, 64),
    senderInfo: sanitizeSenderInfo(typeof data.senderInfo === 'string' ? data.senderInfo : ''),
    status:
      data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending_verification',
    adminNote: String(data.adminNote ?? '').slice(0, 160),
    reviewedBy: String(data.reviewedBy ?? '').slice(0, 128),
    createdAtMs: toMillis(data.createdAt),
    reviewedAtMs: toMillis(data.reviewedAt),
  };
}

export async function submitPaymentOrder(
  user: User,
  displayName: string,
  packId: string,
  paymentMethod: PaymentMethod,
  rawReferenceId: string,
  rawSenderInfo: string
): Promise<PaymentOrderRecord> {
  const uid = user.uid;
  if (!isSafeId(uid)) throw new Error('Invalid user account.');
  const pack = getDiamondPackById(packId);
  if (!pack) throw new Error('Invalid diamond pack selected.');

  const referenceId = sanitizePaymentReference(rawReferenceId);
  if (!isValidPaymentReference(referenceId)) {
    throw new Error('Please enter a valid transaction reference ID (4–64 letters/numbers).');
  }
  const senderInfo = sanitizeSenderInfo(rawSenderInfo);
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const orderRef = doc(db, 'paymentOrders', orderId);
  const userName = sanitizeDisplayName(displayName || user.displayName || 'Racer');

  try {
    await setDoc(orderRef, {
      orderId,
      userId: uid,
      userName,
      packId: pack.id,
      packName: pack.name,
      diamonds: pack.diamonds,
      amountNpr: pack.priceNpr,
      paymentMethod,
      referenceId,
      senderInfo,
      status: 'pending_verification',
      adminNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      reviewedAt: null,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `paymentOrders/${orderId}`);
  }

  return {
    orderId,
    userId: uid,
    userName,
    packId: pack.id,
    packName: pack.name,
    diamonds: pack.diamonds,
    amountNpr: pack.priceNpr,
    paymentMethod,
    referenceId,
    senderInfo,
    status: 'pending_verification',
    adminNote: '',
    reviewedBy: '',
    createdAtMs: Date.now(),
    reviewedAtMs: 0,
  };
}

export async function fetchUserPaymentOrders(userId: string, maxEntries = 20): Promise<PaymentOrderRecord[]> {
  if (!isSafeId(userId)) return [];
  const boundedLimit = Math.min(50, Math.max(1, Math.round(maxEntries)));
  const path = 'paymentOrders';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      limit(boundedLimit)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapPaymentOrderDoc(d.id, d.data() as Record<string, unknown>));
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminPaymentOrders(maxEntries = 30): Promise<PaymentOrderRecord[]> {
  const boundedLimit = Math.min(50, Math.max(1, Math.round(maxEntries)));
  const path = 'paymentOrders';
  try {
    const q = query(collection(db, path), limit(boundedLimit));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapPaymentOrderDoc(d.id, d.data() as Record<string, unknown>));
    list.sort((a, b) => {
      if (a.status === 'pending_verification' && b.status !== 'pending_verification') return -1;
      if (b.status === 'pending_verification' && a.status !== 'pending_verification') return 1;
      return b.createdAtMs - a.createdAtMs;
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewPaymentOrder(
  adminUser: User,
  order: PaymentOrderRecord,
  decision: 'approved' | 'rejected',
  adminNote = ''
): Promise<void> {
  if (!isSafeId(order.orderId) || !isSafeId(order.userId)) {
    throw new Error('Invalid order record.');
  }
  const orderRef = doc(db, 'paymentOrders', order.orderId);
  const targetUserRef = doc(db, 'users', order.userId);
  const batch = writeBatch(db);
  batch.update(orderRef, {
    status: decision,
    adminNote: adminNote.trim().slice(0, 160),
    reviewedBy: adminUser.uid,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  if (decision === 'approved') {
    batch.update(targetUserRef, {
      diamondsBank: increment(order.diamonds),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `paymentOrders/${order.orderId}`);
  }
}

export async function claimMilestoneDiamond(user: User): Promise<boolean> {
  const uid = user.uid;
  if (!isSafeId(uid)) return false;
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      diamondsBank: increment(1),
      lastMilestoneClaimAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.warn('Milestone diamond claim skipped:', error);
    return false;
  }
}

export function subscribeUserDiamonds(
  userId: string,
  onDiamonds: (diamonds: number) => void
): Unsubscribe {
  const userRef = doc(db, 'users', userId);
  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      if (typeof data.diamondsBank === 'number' && Number.isFinite(data.diamondsBank)) {
        onDiamonds(clampInt(data.diamondsBank, 0, 0, MAX_DIAMONDS_BANK_BOUND));
      }
    },
    () => {
      // Quietly ignore listener interruptions during sign-out
    }
  );
}

