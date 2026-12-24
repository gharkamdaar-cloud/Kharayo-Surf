import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeStereoPan,
  getCoinPitchPlan,
  getCollisionSoundProfile,
  getImpactMaterial,
  getNearMissAudioPlan,
} from './audioProfiles';

test('getImpactMaterial classifies obstacles and water animals into distinct physical families', () => {
  assert.equal(getImpactMaterial('train'), 'metal');
  assert.equal(getImpactMaterial('bus'), 'metal');
  assert.equal(getImpactMaterial('car'), 'metal');
  assert.equal(getImpactMaterial('bike'), 'metal');
  assert.equal(getImpactMaterial('fence'), 'wood');
  assert.equal(getImpactMaterial('boulder'), 'stone');
  assert.equal(getImpactMaterial('stupa_pillar'), 'stone');
  assert.equal(getImpactMaterial('wall'), 'stone');
  assert.equal(getImpactMaterial('fish'), 'splash');
  assert.equal(getImpactMaterial('gharial'), 'splash');
  assert.equal(getImpactMaterial('dolphin'), 'splash');
  assert.equal(getImpactMaterial('yak'), 'organic');
  assert.equal(getImpactMaterial('haystack'), 'organic');
});

test('getCollisionSoundProfile differentiates material acoustics and scales intensity with speed', () => {
  const slowTrain = getCollisionSoundProfile('train', 0.1);
  const fastTrain = getCollisionSoundProfile('train', 0.95);
  assert.equal(slowTrain.material, 'metal');
  assert.ok(fastTrain.subGain >= slowTrain.subGain);
  assert.ok(fastTrain.crunchCutoffHz > slowTrain.crunchCutoffHz);
  assert.ok(slowTrain.ringHz.length >= 3);
  assert.ok(slowTrain.debrisClicks >= 4);

  const fishHit = getCollisionSoundProfile('fish', 0.5);
  const gharialHit = getCollisionSoundProfile('gharial', 0.5);
  assert.equal(fishHit.material, 'splash');
  assert.ok(gharialHit.splashDroplets > fishHit.splashDroplets);
  assert.ok(fishHit.splashDroplets >= 3);

  const woodHit = getCollisionSoundProfile('fence', 0.4);
  const stoneHit = getCollisionSoundProfile('boulder', 0.7);
  assert.ok(woodHit.subStartHz > stoneHit.subStartHz);
  assert.ok(stoneHit.subGain > woodHit.subGain);
});

test('getCoinPitchPlan escalates across streaks, triggers milestones, and trims rapid magnet bursts', () => {
  const first = getCoinPitchPlan(1, 1, 1200);
  const streakFive = getCoinPitchPlan(3, 5, 180);
  const streakTen = getCoinPitchPlan(5, 10, 220);
  const rapid = getCoinPitchPlan(4, 6, 40);

  assert.ok(streakFive.baseHz > first.baseHz);
  assert.ok(streakTen.baseHz >= streakFive.baseHz);
  assert.equal(first.sparkleHz, null);
  assert.ok(streakFive.sparkleHz !== null);
  assert.equal(streakFive.isStreakMilestone, true);
  assert.equal(streakTen.isJackpotBurst, true);
  assert.ok(rapid.gainScale < first.gainScale);
  assert.ok(rapid.gainScale >= 0.7);
});

test('getNearMissAudioPlan pans accurately toward obstacle side and scales Doppler with speed and vehicle weight', () => {
  assert.ok(computeStereoPan(0, -3) < 0);
  assert.ok(computeStereoPan(0, 3) > 0);
  assert.equal(computeStereoPan(0, 50), 0.78);
  assert.equal(computeStereoPan(0, -50), -0.78);

  const slowFence = getNearMissAudioPlan(0, 1.5, 0.2, 1, 'fence');
  const fastTrain = getNearMissAudioPlan(0, -2.5, 0.9, 5, 'train');

  assert.ok(slowFence.pan > 0);
  assert.ok(fastTrain.pan < 0);
  assert.equal(fastTrain.isHeavyVehicle, true);
  assert.equal(slowFence.isHeavyVehicle, false);
  assert.ok(fastTrain.whooshStartHz > slowFence.whooshStartHz);
  assert.ok(fastTrain.whooshGain > slowFence.whooshGain);
  assert.ok(fastTrain.thrillEndHz > slowFence.thrillEndHz);
  assert.equal(slowFence.whistleHz, null);
  assert.ok(fastTrain.whistleHz !== null);
});
