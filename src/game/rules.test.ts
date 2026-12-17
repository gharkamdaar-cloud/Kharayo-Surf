import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCoinsToBank,
  checkCollectiblePickup,
  computeScore,
  createDefaultProgress,
  evaluateJump,
  evaluateObstacleCollisions,
  getBiomeForSegmentIndex,
  getDifficultyAtDistance,
  JUMP_VELOCITY,
  purchaseOrSelectCharacter,
  purchaseOrSelectLocation,
  resolveSupportHeight,
} from './rules';
import type { CollectibleSpec, ObstacleSpec, RampSpec, RoofPlatformSpec, TrackSegmentSpec } from './types';

test('biome progression starts on selected Nepal location and cycles through all 7 regions', () => {
  assert.equal(getBiomeForSegmentIndex(0), 'lake');
  assert.equal(getBiomeForSegmentIndex(1), 'lake');
  assert.equal(getBiomeForSegmentIndex(2), 'pokhara');
  assert.equal(getBiomeForSegmentIndex(5), 'mustang');
  assert.equal(getBiomeForSegmentIndex(8), 'kathmandu');
  assert.equal(getBiomeForSegmentIndex(11), 'everest');
  assert.equal(getBiomeForSegmentIndex(14), 'chitwan');
  assert.equal(getBiomeForSegmentIndex(17), 'lumbini');
  assert.equal(getBiomeForSegmentIndex(0, 'everest'), 'everest');
  assert.equal(getBiomeForSegmentIndex(2, 'everest'), 'chitwan');
});

test('shop unlocks and equips new animals and locations cleanly', () => {
  let prog = createDefaultProgress();
  assert.equal(prog.selectedCharacter, 'rabbit');
  assert.equal(prog.coinsBank, 20);

  // Insufficient coins for penguin (45)
  const failRes = purchaseOrSelectCharacter(prog, 'penguin');
  assert.equal(failRes.ok, false);
  assert.equal(failRes.progress.selectedCharacter, 'rabbit');

  // Enough coins for mouse (15)
  const buyMouse = purchaseOrSelectCharacter(prog, 'mouse');
  assert.equal(buyMouse.ok, true);
  assert.equal(buyMouse.progress.coinsBank, 5);
  assert.equal(buyMouse.progress.selectedCharacter, 'mouse');
  assert.ok(buyMouse.progress.unlockedCharacters.includes('mouse'));

  // Bank run coins and unlock Everest location (25)
  prog = addCoinsToBank(buyMouse.progress, 30);
  const buyEverest = purchaseOrSelectLocation(prog, 'everest');
  assert.equal(buyEverest.ok, true);
  assert.equal(buyEverest.progress.coinsBank, 10);
  assert.equal(buyEverest.progress.selectedLocation, 'everest');

  // Switching back to already-unlocked rabbit is free
  const equipRabbit = purchaseOrSelectCharacter(buyEverest.progress, 'rabbit');
  assert.equal(equipRabbit.ok, true);
  assert.equal(equipRabbit.progress.coinsBank, 10);
  assert.equal(equipRabbit.progress.selectedCharacter, 'rabbit');
});

test('difficulty scales smoothly with distance and keeps opening gentle', () => {
  const start = getDifficultyAtDistance(0);
  const mid = getDifficultyAtDistance(900);
  const late = getDifficultyAtDistance(2000);

  assert.equal(start.chasmChance, 0);
  assert.ok(start.forwardSpeed < mid.forwardSpeed);
  assert.ok(mid.forwardSpeed < late.forwardSpeed);
  assert.ok(start.obstacleDensity < late.obstacleDensity);
});

test('resolveSupportHeight handles lake, ramp slope, elevated roof, bridge, and chasm void', () => {
  const segments: TrackSegmentSpec[] = [
    { id: 0, zStart: 10, zEnd: -40, length: 50, biome: 'lake', hasChasm: false },
    {
      id: 1,
      zStart: -40,
      zEnd: -100,
      length: 60,
      biome: 'mustang',
      hasChasm: true,
      chasmZStart: -60,
      chasmZEnd: -76,
      bridgeX: -2,
      bridgeWidth: 3.2,
    },
  ];
  const ramps: RampSpec[] = [
    { id: 1, x: 0, y: 0, z: -20, width: 3.5, length: 8, height: 2.4, isBoostPad: true },
  ];
  const roofs: RoofPlatformSpec[] = [
    { id: 1, x: 3, y: 3.2, z: -30, width: 5, length: 10 },
  ];

  // Lake water
  const waterRes = resolveSupportHeight(0, 0, -5, segments, ramps, roofs);
  assert.equal(waterRes.surface, 'water');
  assert.equal(waterRes.groundY, 0);

  // Midpoint of ramp (zFront = -16, zBack = -24, z = -20 -> 50% up = 1.2m)
  const rampRes = resolveSupportHeight(0, 1.3, -20, segments, ramps, roofs);
  assert.equal(rampRes.surface, 'wood');
  assert.ok(Math.abs(rampRes.groundY - 1.2) < 0.05);
  assert.equal(rampRes.onRamp?.id, 1);

  // Elevated roof
  const roofRes = resolveSupportHeight(3, 3.3, -30, segments, ramps, roofs);
  assert.equal(roofRes.surface, 'roof');
  assert.equal(roofRes.groundY, 3.2);

  // Over wooden bridge across chasm
  const bridgeRes = resolveSupportHeight(-2, 0.3, -68, segments, ramps, roofs);
  assert.equal(bridgeRes.surface, 'wood');
  assert.equal(bridgeRes.groundY, 0.25);

  // Over chasm away from bridge
  const voidRes = resolveSupportHeight(4, 0.5, -68, segments, ramps, roofs);
  assert.equal(voidRes.surface, 'void');
  assert.ok(voidRes.groundY < -5);
});

test('evaluateJump respects coyote time and jump buffering', () => {
  // Coyote jump allowed right after leaving ledge
  const coyote = evaluateJump(-1, false, 0.08, 0.1);
  assert.equal(coyote.jumped, true);
  assert.equal(coyote.newVy, JUMP_VELOCITY);
  assert.equal(coyote.remainingBuffer, 0);

  // No coyote and not grounded -> no jump
  const air = evaluateJump(-2, false, 0, 0.1);
  assert.equal(air.jumped, false);
  assert.equal(air.newVy, -2);
});

test('evaluateObstacleCollisions detects direct hit, jump clearance, and near miss', () => {
  const obstacles: ObstacleSpec[] = [
    {
      id: 1,
      kind: 'haystack',
      x: 0,
      y: 0,
      z: -50,
      radius: 1.1,
      height: 1.5,
      vx: 0,
      minX: -5,
      maxX: 5,
      hit: false,
      nearMissed: false,
      telegraphTriggered: false,
    },
  ];

  // Direct hit on ground
  const hit = evaluateObstacleCollisions(0.2, 0, -50, 0.65, obstacles, 0);
  assert.equal(hit.hitObstacle?.id, 1);

  // Cleared by jumping high over haystack
  const jumpOver = evaluateObstacleCollisions(0, 2.1, -50, 0.65, obstacles, 0);
  assert.equal(jumpOver.hitObstacle, null);

  // Invulnerability prevents hit
  const invuln = evaluateObstacleCollisions(0, 0, -50, 0.65, obstacles, 0.5);
  assert.equal(invuln.hitObstacle, null);

  // Near miss just past obstacle
  const near = evaluateObstacleCollisions(1.9, 0, -50.8, 0.65, obstacles, 0);
  assert.equal(near.hitObstacle, null);
  assert.equal(near.nearMissObstacle?.id, 1);
});

test('collectible pickup and score math work accurately', () => {
  const coin: CollectibleSpec = {
    id: 1,
    kind: 'coin',
    x: 1,
    y: 1,
    z: -20,
    radius: 0.55,
    collected: false,
  };

  assert.equal(checkCollectiblePickup(1.2, 0.5, -20.1, coin), true);
  assert.equal(checkCollectiblePickup(4.5, 0.5, -20.1, coin), false);
  assert.equal(computeScore(500, 12, 3), 500 * 2 + 12 * 25 + 3 * 40);
});
