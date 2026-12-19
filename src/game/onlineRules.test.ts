import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePlayerRank,
  isSafeId,
  mergeLocalAndCloudProgress,
  sanitizeDisplayName,
  sanitizePhotoUrl,
  sanitizeRunPayload,
} from './onlineRules';
import type { PlayerProgress, RunSummary } from './types';

test('sanitizeDisplayName strips control chars, trims, falls back, and enforces 40-char limit', () => {
  assert.equal(sanitizeDisplayName('  Sita\n\tRai  '), 'Sita Rai');
  assert.equal(sanitizeDisplayName('   '), 'Racer');
  assert.equal(sanitizeDisplayName('A'.repeat(65)).length, 40);
});

test('sanitizePhotoUrl allows only https URLs under 500 chars', () => {
  assert.equal(sanitizePhotoUrl('https://lh3.googleusercontent.com/a/avatar.png'), 'https://lh3.googleusercontent.com/a/avatar.png');
  assert.equal(sanitizePhotoUrl('javascript:alert(1)'), '');
  assert.equal(sanitizePhotoUrl('http://insecure.example.com/a.png'), '');
  assert.equal(sanitizePhotoUrl(`https://example.com/${'a'.repeat(500)}`), '');
});

test('isSafeId matches Firestore safe ID pattern and length limit', () => {
  assert.equal(isSafeId('user_123-ABC'), true);
  assert.equal(isSafeId('bad/id!'), false);
  assert.equal(isSafeId(''), false);
  assert.equal(isSafeId('x'.repeat(129)), false);
});

test('mergeLocalAndCloudProgress unions unlocks and keeps highest records non-destructively', () => {
  const local: PlayerProgress = {
    bestDistance: 320,
    bestScore: 1200,
    coinsBank: 45,
    unlockedCharacters: ['rabbit', 'mouse'],
    selectedCharacter: 'mouse',
    unlockedLocations: ['lake', 'city', 'china'],
    selectedLocation: 'china',
  };
  const cloud: Partial<PlayerProgress> = {
    bestDistance: 540,
    bestScore: 980,
    coinsBank: 30,
    unlockedCharacters: ['rabbit', 'penguin'],
    selectedCharacter: 'penguin',
    unlockedLocations: ['lake', 'city', 'america'],
    selectedLocation: 'america',
  };

  const merged = mergeLocalAndCloudProgress(local, cloud);
  assert.equal(merged.bestDistance, 540);
  assert.equal(merged.bestScore, 1200);
  assert.equal(merged.coinsBank, 45);
  assert.deepEqual(merged.unlockedCharacters.sort(), ['mouse', 'penguin', 'rabbit']);
  assert.deepEqual(merged.unlockedLocations.sort(), ['america', 'china', 'city', 'lake']);
  assert.equal(merged.selectedCharacter, 'penguin');
  assert.equal(merged.selectedLocation, 'america');
});

test('sanitizeRunPayload clamps bounds and computePlayerRank locates active user', () => {
  const summary: RunSummary = {
    distance: 99999999,
    bestDistance: 99999999,
    coins: -5,
    score: 5000,
    bestScore: 5000,
    maxCombo: 250,
    nearMissCount: 12,
    isNewBest: true,
    causeOfEnd: 'chasm',
  };
  const clean = sanitizeRunPayload(summary, 'lake', 'rabbit');
  assert.equal(clean.distance, 1_000_000);
  assert.equal(clean.coins, 0);
  assert.equal(clean.maxCombo, 100);
  assert.equal(clean.causeOfEnd, 'chasm');

  const rank = computePlayerRank(
    [
      { userId: 'u1', displayName: 'A', photoURL: '', bestScore: 500, bestDistance: 100, selectedCharacter: 'rabbit', selectedLocation: 'lake', updatedAtMs: 1 },
      { userId: 'u2', displayName: 'B', photoURL: '', bestScore: 300, bestDistance: 80, selectedCharacter: 'cat', selectedLocation: 'city', updatedAtMs: 1 },
    ],
    'u2'
  );
  assert.equal(rank, 2);
  assert.equal(computePlayerRank([], 'u2'), null);
});
