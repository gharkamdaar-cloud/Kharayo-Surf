import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCoinsToBank,
  checkCollectiblePickup,
  clampGameSettings,
  computeScore,
  consumeShieldOnHit,
  createDefaultProgress,
  DEFAULT_GAME_SETTINGS,
  evaluateJump,
  evaluateObstacleCollisions,
  getBiomeForSegmentIndex,
  getDailyWeatherForDate,
  getDifficultyAtDistance,
  getNextWeather,
  isDoubleTapGesture,
  JUMP_VELOCITY,
  purchaseOrSelectCharacter,
  purchaseOrSelectLocation,
  resolveSupportHeight,
  ROCKET_FLIGHT_ALTITUDE,
  stepMagnetPull,
  tryActivateTimedBoost,
  TURBO_BOOST_DURATION_SEC,
} from './rules';
import type { CollectibleSpec, ObstacleSpec, RampSpec, RoofPlatformSpec, TrackSegmentSpec } from './types';

test('biome progression starts on selected location and cycles through Nepal (Pokhara), Main City, China, India, and America', () => {
  assert.equal(getBiomeForSegmentIndex(0), 'lake');
  assert.equal(getBiomeForSegmentIndex(1), 'lake');
  assert.equal(getBiomeForSegmentIndex(2), 'city');
  assert.equal(getBiomeForSegmentIndex(5), 'china');
  assert.equal(getBiomeForSegmentIndex(8), 'india');
  assert.equal(getBiomeForSegmentIndex(11), 'america');
  assert.equal(getBiomeForSegmentIndex(14), 'lake');
  assert.equal(getBiomeForSegmentIndex(0, 'city'), 'city');
  assert.equal(getBiomeForSegmentIndex(2, 'city'), 'china');
  assert.equal(getBiomeForSegmentIndex(0, 'america'), 'america');
  assert.equal(getBiomeForSegmentIndex(2, 'america'), 'lake');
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

  // Bank run coins and unlock China location (45)
  prog = addCoinsToBank(buyMouse.progress, 50);
  const buyChina = purchaseOrSelectLocation(prog, 'china');
  assert.equal(buyChina.ok, true);
  assert.equal(buyChina.progress.coinsBank, 10);
  assert.equal(buyChina.progress.selectedLocation, 'china');

  // Switching back to already-unlocked rabbit is free
  const equipRabbit = purchaseOrSelectCharacter(buyChina.progress, 'rabbit');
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

test('evaluateObstacleCollisions works accurately for car, bike, and goat obstacles', () => {
  const mixed: ObstacleSpec[] = [
    {
      id: 10,
      kind: 'car',
      x: 0,
      y: 0,
      z: -60,
      radius: 1.28,
      height: 1.48,
      vx: 4.5,
      minX: -5,
      maxX: 5,
      hit: false,
      nearMissed: false,
      telegraphTriggered: false,
    },
    {
      id: 11,
      kind: 'bike',
      x: 3.2,
      y: 0,
      z: -75,
      radius: 0.8,
      height: 1.55,
      vx: -5.0,
      minX: -5,
      maxX: 5,
      hit: false,
      nearMissed: false,
      telegraphTriggered: false,
    },
    {
      id: 12,
      kind: 'goat',
      x: -2.4,
      y: 0,
      z: -90,
      radius: 0.75,
      height: 1.18,
      vx: 2.5,
      minX: -5,
      maxX: 5,
      hit: false,
      nearMissed: false,
      telegraphTriggered: false,
    },
  ];

  // Hitting car vs jumping cleanly over it
  assert.equal(evaluateObstacleCollisions(0.4, 0, -60, 0.65, mixed, 0).hitObstacle?.kind, 'car');
  assert.equal(evaluateObstacleCollisions(0.4, 1.85, -60, 0.65, mixed, 0).hitObstacle, null);

  // Narrow motorbike hitbox leaves adjacent lane clear
  assert.equal(evaluateObstacleCollisions(1.2, 0, -75, 0.65, mixed, 0).hitObstacle, null);
  assert.equal(evaluateObstacleCollisions(3.0, 0, -75, 0.65, mixed, 0).hitObstacle?.kind, 'bike');

  // Mountain goat near-miss and hit
  assert.equal(evaluateObstacleCollisions(-2.2, 0, -90, 0.65, mixed, 0).hitObstacle?.kind, 'goat');
});

test('daily weather changes deterministically across dates and cycles cleanly', () => {
  const dayA = new Date(2026, 11, 17);
  const dayASame = new Date(2026, 11, 17, 23, 59);
  assert.equal(getDailyWeatherForDate(dayA), getDailyWeatherForDate(dayASame));

  // Verify consecutive days cover sunny, windy, and rainy
  const seen = new Set<string>();
  for (let d = 1; d <= 14; d++) {
    seen.add(getDailyWeatherForDate(new Date(2026, 11, d)));
  }
  assert.equal(seen.has('sunny'), true);
  assert.equal(seen.has('windy'), true);
  assert.equal(seen.has('rainy'), true);

  assert.equal(getNextWeather('sunny'), 'windy');
  assert.equal(getNextWeather('windy'), 'rainy');
  assert.equal(getNextWeather('rainy'), 'sunny');
});

test('Main City, China, India, and America locations unlock cleanly in shop and resolve stone surfaces', () => {
  let prog = addCoinsToBank(createDefaultProgress(), 250);
  for (const countryLoc of ['city', 'china', 'india', 'america'] as const) {
    const res = purchaseOrSelectLocation(prog, countryLoc);
    assert.equal(res.ok, true);
    assert.equal(res.progress.selectedLocation, countryLoc);
    prog = res.progress;
  }

  const segs: TrackSegmentSpec[] = [
    { id: 0, zStart: 10, zEnd: -38, length: 48, biome: 'city', hasChasm: false },
    { id: 1, zStart: -38, zEnd: -86, length: 48, biome: 'china', hasChasm: false },
    { id: 2, zStart: -86, zEnd: -134, length: 48, biome: 'america', hasChasm: false },
    { id: 3, zStart: -134, zEnd: -182, length: 48, biome: 'india', hasChasm: false },
  ];
  assert.equal(resolveSupportHeight(0, 0, -10, segs, [], []).surface, 'stone');
  assert.equal(resolveSupportHeight(0, 0, -50, segs, [], []).surface, 'stone');
  assert.equal(resolveSupportHeight(0, 0, -100, segs, [], []).surface, 'stone');
  assert.equal(resolveSupportHeight(0, 0, -150, segs, [], []).surface, 'stone');
});

test('double-tap gesture and timed turbo boost rules behave accurately', () => {
  // Valid quick second tap near first tap
  assert.equal(isDoubleTapGesture(1240, 1050, 10, -8), true);
  // Too slow (> 320ms) or too far apart (> 64px)
  assert.equal(isDoubleTapGesture(1500, 1050, 5, 5), false);
  assert.equal(isDoubleTapGesture(1200, 1050, 90, 0), false);

  // Timed boost activates when charged and inactive, then blocks re-trigger while active
  const act = tryActivateTimedBoost(1, 0, 0);
  assert.equal(act.activated, true);
  assert.equal(act.boostCharge, 0);
  assert.equal(act.boostTimer, TURBO_BOOST_DURATION_SEC);

  const blocked = tryActivateTimedBoost(1, 2.0, 0);
  assert.equal(blocked.activated, false);

  const blockedByRocket = tryActivateTimedBoost(1, 0, 3.5);
  assert.equal(blockedByRocket.activated, false);
});

test('magnet pulls nearby coins and crystals smoothly while leaving other items unaffected', () => {
  const nearCoin: CollectibleSpec = { id: 1, kind: 'coin', x: 5, y: 0.8, z: -20, radius: 0.55, collected: false };
  const pulled = stepMagnetPull(0, 0, -20, nearCoin, 0.1, true, 12, 24);
  assert.equal(pulled.pulled, true);
  assert.ok(pulled.x < 5);

  // Far coin outside pull radius stays still
  const farCoin: CollectibleSpec = { id: 2, kind: 'coin', x: 25, y: 0.8, z: -20, radius: 0.55, collected: false };
  assert.equal(stepMagnetPull(0, 0, -20, farCoin, 0.1, true, 12, 24).pulled, false);

  // Non-coin powerups (rocket/shield) are never pulled by magnet
  const rocketItem: CollectibleSpec = { id: 3, kind: 'rocket', x: 4, y: 1.0, z: -20, radius: 0.85, collected: false };
  assert.equal(stepMagnetPull(0, 0, -20, rocketItem, 0.1, true, 12, 24).pulled, false);

  // Inactive magnet does not pull coins
  assert.equal(stepMagnetPull(0, 0, -20, nearCoin, 0.1, false, 12, 24).pulled, false);
});

test('shield bubble absorbs obstacle impact and grants brief invulnerability', () => {
  const shielded = consumeShieldOnHit(6.5);
  assert.equal(shielded.absorbed, true);
  assert.equal(shielded.remainingShieldSec, 0);
  assert.ok(shielded.grantedInvulnSec > 0);

  const unshielded = consumeShieldOnHit(0);
  assert.equal(unshielded.absorbed, false);
  assert.equal(unshielded.grantedInvulnSec, 0);
});

test('city commuter train obstacle detects ground hits cleanly and clears when boosted or airborne above it', () => {
  const trainObs: ObstacleSpec[] = [
    {
      id: 99,
      kind: 'train',
      x: 0,
      y: 0,
      z: -48,
      radius: 1.55,
      height: 2.35,
      vx: 5.5,
      minX: -9,
      maxX: 9,
      hit: false,
      nearMissed: false,
      telegraphTriggered: false,
    },
  ];
  assert.equal(evaluateObstacleCollisions(0.4, 0, -48, 0.65, trainObs, 0).hitObstacle?.kind, 'train');
  assert.equal(evaluateObstacleCollisions(0.4, 2.5, -48, 0.65, trainObs, 0).hitObstacle, null);
  assert.equal(evaluateObstacleCollisions(4.8, 0, -48, 0.65, trainObs, 0).hitObstacle, null);
});

test('rocket flight cruise altitude clears all country gates and elevated train viaducts with safety margin', () => {
  const maxGateTopMeters = 8.22; // India Torana spire & Main City gantry board top
  const maxViaductCatenaryMeters = 13.75; // Elevated viaduct mast & overhead power wire
  assert.ok(ROCKET_FLIGHT_ALTITUDE - maxGateTopMeters >= 5.0);
  assert.ok(ROCKET_FLIGHT_ALTITUDE - maxViaductCatenaryMeters >= 1.0);
});

test('game settings clamp out-of-range sliders and fallback safely on invalid presets', () => {
  const clean = clampGameSettings({
    musicTrack: 'coastal',
    musicVolume: 2.5,
    sfxVolume: -0.4,
    ambienceVolume: 0.55,
    graphicsQuality: 'performance',
    brightness: 9.0,
    fov: 120,
    steerSensitivity: 0.1,
    cameraShake: false,
    autoWeather: false,
    showControlHints: false,
  });

  assert.equal(clean.musicTrack, 'coastal');
  assert.equal(clean.musicVolume, 1);
  assert.equal(clean.sfxVolume, 0);
  assert.equal(clean.ambienceVolume, 0.55);
  assert.equal(clean.graphicsQuality, 'performance');
  assert.equal(clean.brightness, 1.35);
  assert.equal(clean.fov, 70);
  assert.equal(clean.steerSensitivity, 0.6);
  assert.equal(clean.cameraShake, false);
  assert.equal(clean.autoWeather, false);
  assert.equal(clean.showControlHints, false);

  const fallback = clampGameSettings({
    musicTrack: 'unknown' as never,
    graphicsQuality: 'ultra_invalid' as never,
  });
  assert.equal(fallback.musicTrack, DEFAULT_GAME_SETTINGS.musicTrack);
  assert.equal(fallback.graphicsQuality, DEFAULT_GAME_SETTINGS.graphicsQuality);
});


