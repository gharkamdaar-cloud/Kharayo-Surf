import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceDemonChaseTimer,
  addCoinsToBank,
  addDiamondsToBank,
  BOOST_CHARGE_COIN,
  checkCollectiblePickup,
  checkWaterAnimalCollision,
  clampGameSettings,
  computeCoinPickupReward,
  computeDemonTargetOffsetZ,
  computeDragonFireState,
  computeDragonSlowMoScale,
  computeFishMotionState,
  computeMilestoneDiamonds,
  computeNewMilestoneDiamonds,
  computeScore,
  consumeShieldOnHit,
  createDefaultProgress,
  BIOME_ORDER,
  DEFAULT_GAME_SETTINGS,
  DEMON_CLOSE_DURATION_SEC,
  DEMON_CLOSE_OFFSET_Z,
  DEMON_FAR_OFFSET_Z,
  DEMON_INTRO_OFFSET_Z,
  detectUpcomingHazardWarning,
  DIAMOND_MILESTONE_INTERVAL_M,
  DIAMOND_SHOP_PACKS,
  EQUIPMENT_FIRST_SEGMENT,
  EQUIPMENT_MIN_SEGMENT_GAP,
  EQUIPMENT_ORDER,
  evaluateDemonChaseOnHit,
  evaluateDemonHazardSlowdown,
  evaluateJump,
  evaluateObstacleCollisions,
  formatNpr,
  getBiomeForSegmentIndex,
  getBiomeGameplayProfile,
  getCharacterPowerProfile,
  getDailyWeatherForDate,
  getDiamondPackById,
  getDifficultyAtDistance,
  getMilestoneInSegment,
  getNextWeather,
  getObstacleCounterTip,
  getObstacleDisplayName,
  getRiverWildlifeKindsForDistance,
  HEART_FIRST_SEGMENT,
  HEART_MIN_SEGMENT_GAP,
  HEART_SPAWN_CHANCE,
  INVULNERABILITY_SEC,
  isDoubleTapGesture,
  JUMP_VELOCITY,
  OBSTACLE_LABELS,
  OBSTACLE_TIPS,
  pickNextEquipmentSpawn,
  purchaseOrSelectCharacter,
  purchaseOrSelectLocation,
  purchaseOrSelectTube,
  resolveBridgeRailCollision,
  resolveGatePillarCollision,
  resolveRoofWallCollision,
  resolveSupportHeight,
  resolveTrackSideWallBounce,
  resolveTrickyDiamondPlacement,
  RIVER_WILDLIFE_TIERS,
  shouldFishSurface,
  ROCKET_FLIGHT_ALTITUDE,
  SHOP_CHARACTERS,
  SHOP_TUBES,
  shouldSpawnHeartPickup,
  stepMagnetPull,
  tryActivateTimedBoost,
  TURBO_BOOST_DURATION_SEC,
  WATER_ANIMAL_HIT_RADII,
  WATER_ANIMAL_LABELS,
} from './rules';
import type { CollectibleSpec, EquipmentKind, ObstacleSpec, RampSpec, RoofPlatformSpec, TrackSegmentSpec } from './types';

test('Pokhara stays river-only while other World Tour locations cycle in long 6-segment stretches', () => {
  // Pokhara ('lake' and 'pokhara') stays river-only forever
  for (const seg of [0, 5, 6, 11, 12, 18, 24, 30, 50]) {
    assert.equal(getBiomeForSegmentIndex(seg), 'lake');
    assert.equal(getBiomeForSegmentIndex(seg, 'lake'), 'lake');
    assert.equal(getBiomeForSegmentIndex(seg, 'pokhara'), 'lake');
  }
  // Other destinations keep cycling every 6 segments across World Tour
  assert.equal(getBiomeForSegmentIndex(0, 'city'), 'city');
  assert.equal(getBiomeForSegmentIndex(5, 'city'), 'city');
  assert.equal(getBiomeForSegmentIndex(6, 'city'), 'china');
  assert.equal(getBiomeForSegmentIndex(12, 'city'), 'india');
  assert.equal(getBiomeForSegmentIndex(18, 'city'), 'america');
  assert.equal(getBiomeForSegmentIndex(24, 'city'), 'lake');
  assert.equal(getBiomeForSegmentIndex(0, 'america'), 'america');
  assert.equal(getBiomeForSegmentIndex(6, 'america'), 'lake');
});

test('river wildlife unlocks progressively as distance in meters grows', () => {
  assert.deepEqual(getRiverWildlifeKindsForDistance(-50), ['fish', 'heron']);
  assert.deepEqual(getRiverWildlifeKindsForDistance(0), ['fish', 'heron']);
  assert.deepEqual(getRiverWildlifeKindsForDistance(119), ['fish', 'heron']);
  assert.deepEqual(getRiverWildlifeKindsForDistance(120), ['fish', 'heron', 'turtle']);
  assert.deepEqual(getRiverWildlifeKindsForDistance(250), ['fish', 'heron', 'turtle', 'frog']);
  assert.deepEqual(getRiverWildlifeKindsForDistance(420), ['fish', 'heron', 'turtle', 'frog', 'otter']);
  assert.deepEqual(getRiverWildlifeKindsForDistance(650), ['fish', 'heron', 'turtle', 'frog', 'otter', 'dolphin']);
  assert.deepEqual(getRiverWildlifeKindsForDistance(900), ['fish', 'heron', 'turtle', 'frog', 'otter', 'dolphin', 'gharial']);
  assert.equal(getRiverWildlifeKindsForDistance(2500).length, RIVER_WILDLIFE_TIERS.length);
});

test('water animal collisions hit on direct contact and clear cleanly over or under', () => {
  const kinds = ['fish', 'turtle', 'frog', 'otter', 'dolphin', 'gharial'] as const;
  for (const kind of kinds) {
    assert.ok(WATER_ANIMAL_HIT_RADII[kind] > 0);
    assert.ok(WATER_ANIMAL_LABELS[kind].length > 0);
    // Direct water-surface contact hits
    assert.equal(
      checkWaterAnimalCollision(2.5, 0.0, -14.0, { kind, x: 2.5, y: 0.14, z: -14.0, scale: 1.5 }),
      true,
      `Expected direct hit for ${kind}`
    );
    // Jumping cleanly above swimming animal misses
    assert.equal(
      checkWaterAnimalCollision(2.5, 2.2, -14.0, { kind, x: 2.5, y: 0.14, z: -14.0, scale: 1.5 }),
      false,
      `Expected jump clear for ${kind}`
    );
    // Wide lateral dodge misses
    assert.equal(
      checkWaterAnimalCollision(0.0, 0.0, -14.0, { kind, x: 2.8, y: 0.14, z: -14.0, scale: 1.5 }),
      false,
      `Expected lateral miss for ${kind}`
    );
  }

  // Passing underneath a high-leaping dolphin or fish misses safely
  assert.equal(
    checkWaterAnimalCollision(1.0, 0.0, -20.0, { kind: 'dolphin', x: 1.0, y: 2.5, z: -20.0, scale: 1.5 }),
    false
  );
  assert.equal(
    checkWaterAnimalCollision(1.0, 0.0, -20.0, { kind: 'fish', x: 1.0, y: 1.9, z: -20.0, scale: 1.8 }),
    false
  );
});

test('only some fish dive up out of the water while the rest remain hidden underwater', () => {
  for (let seg = 0; seg < 6; seg++) {
    let surfacingCount = 0;
    for (let f = 0; f < 8; f++) {
      if (shouldFishSurface(seg, f)) surfacingCount++;
    }
    assert.ok(surfacingCount >= 2 && surfacingCount <= 3, `Expected 2-3 surfacing fish per segment, got ${surfacingCount}`);
  }

  // Submerged-only fish never become visible or collidable across a full timeline
  for (let step = 0; step < 80; step++) {
    const s = computeFishMotionState({ canSurface: false, now: step * 0.25, phase: 1.2, leapPeriod: 4.5 });
    assert.ok(s.y < 0);
    assert.equal(s.visible, false);
    assert.equal(s.collidable, false);
    assert.equal(s.rippleVisible, true);
  }

  // Surfacing fish start underwater, rise nose-up above water, plunge nose-down, and return underwater
  const start = computeFishMotionState({ canSurface: true, now: 0.0, phase: 0, leapPeriod: 5.0, leapDur: 1.4 });
  assert.ok(start.y < 0);
  assert.equal(start.collidable, false);
  assert.ok(start.pitchX < 0, 'Expected nose-up pitch on ascent');

  const peak = computeFishMotionState({ canSurface: true, now: 0.7, phase: 0, leapPeriod: 5.0, leapDur: 1.4 });
  assert.ok(peak.y > 1.2);
  assert.equal(peak.visible, true);
  assert.equal(peak.collidable, true);

  const dive = computeFishMotionState({ canSurface: true, now: 1.35, phase: 0, leapPeriod: 5.0, leapDur: 1.4 });
  assert.ok(dive.pitchX > 0, 'Expected nose-down pitch on dive');

  const rest = computeFishMotionState({ canSurface: true, now: 3.0, phase: 0, leapPeriod: 5.0, leapDur: 1.4 });
  assert.ok(rest.y < -0.5);
  assert.equal(rest.visible, false);
  assert.equal(rest.collidable, false);
});

test('every World Tour country has distinct gameplay mechanics, taglines, and sky palettes', () => {
  const profiles = BIOME_ORDER.map((b) => ({ biome: b, p: getBiomeGameplayProfile(b) }));
  const taglines = new Set(profiles.map((x) => x.p.tagline));
  const skies = new Set(profiles.map((x) => x.p.skyTopHex));
  assert.equal(taglines.size, BIOME_ORDER.length);
  assert.equal(skies.size, BIOME_ORDER.length);

  // Verify each country's signature mechanic stands out
  const lake = getBiomeGameplayProfile('lake');
  const city = getBiomeGameplayProfile('city');
  const china = getBiomeGameplayProfile('china');
  const india = getBiomeGameplayProfile('india');
  const america = getBiomeGameplayProfile('america');

  assert.ok(lake.gravityMultiplier < city.gravityMultiplier); // floaty lake glide vs crisp urban
  assert.ok(city.steerMultiplier > lake.steerMultiplier); // snappy 3-lane metro dodging
  assert.ok(china.jumpMultiplier > lake.jumpMultiplier && china.jumpMultiplier >= 1.15); // dragon high jump
  assert.ok(india.pickupRadiusBonus > 0.4 && india.crystalBonusCoins >= 2); // treasure frenzy
  assert.ok(america.speedMultiplier > china.speedMultiplier && america.crosswindX > 0 && america.chasmBonusChance > 0); // canyon speedway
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

test('diamond packs use real NPR pricing with zero free starter diamonds and unlock routes cleanly', () => {
  const prog = createDefaultProgress();
  assert.equal(prog.diamondsBank, 0);
  assert.ok(DIAMOND_SHOP_PACKS.length >= 4);

  const pouch = getDiamondPackById('pouch');
  assert.ok(pouch && pouch.priceNpr > 0 && pouch.diamonds > 0);
  assert.equal(getDiamondPackById('nonexistent'), null);
  assert.equal(formatNpr(499), 'Rs. 499');

  // Cannot unlock Red Palace (6 diamonds) with 0 diamonds
  assert.equal(purchaseOrSelectLocation(prog, 'china', 'diamonds').ok, false);

  // After verified real-money diamond credit (e.g., Starter Pouch = +10 diamonds)
  const credited = addDiamondsToBank(prog, pouch.diamonds);
  const unlockChina = purchaseOrSelectLocation(credited, 'china', 'diamonds');
  assert.equal(unlockChina.ok, true);
  assert.equal(unlockChina.progress.diamondsBank, 4);
  assert.equal(unlockChina.progress.selectedLocation, 'china');
  assert.equal(unlockChina.progress.coinsBank, prog.coinsBank);

  // Cannot unlock Jaipur & Taj (9 diamonds) with 4 diamonds remaining
  assert.equal(purchaseOrSelectLocation(unlockChina.progress, 'india', 'diamonds').ok, false);

  // After another verified credit, Jaipur & Taj unlocks cleanly
  const moreCredits = addDiamondsToBank(unlockChina.progress, 10);
  const unlockIndia = purchaseOrSelectLocation(moreCredits, 'india', 'diamonds');
  assert.equal(unlockIndia.ok, true);
  assert.equal(unlockIndia.progress.diamondsBank, 5);
  assert.equal(unlockIndia.progress.selectedLocation, 'india');
});

test('distance milestones award exactly 1 diamond at 1000m and another at 2000m without duplicates', () => {
  assert.equal(DIAMOND_MILESTONE_INTERVAL_M, 1000);
  assert.equal(computeMilestoneDiamonds(0), 0);
  assert.equal(computeMilestoneDiamonds(999), 0);
  assert.equal(computeMilestoneDiamonds(1000), 1);
  assert.equal(computeMilestoneDiamonds(1999), 1);
  assert.equal(computeMilestoneDiamonds(2000), 2);
  assert.equal(computeMilestoneDiamonds(3500), 3);

  assert.equal(computeNewMilestoneDiamonds(999, 0), 0);
  assert.equal(computeNewMilestoneDiamonds(1000, 0), 1);
  assert.equal(computeNewMilestoneDiamonds(1450, 1), 0);
  assert.equal(computeNewMilestoneDiamonds(2000, 1), 1);
  assert.equal(computeNewMilestoneDiamonds(2000, 2), 0);

  // Segment detection (player moves along -Z)
  assert.equal(getMilestoneInSegment(10, -38), null);
  assert.equal(getMilestoneInSegment(-980, -1028), 1000);
  assert.equal(getMilestoneInSegment(-1990, -2038), 2000);
  assert.equal(getMilestoneInSegment(-1000, -1048), null);

  // Tricky placement adapts cleanly across roof, ramp, chasm, and outer edge high-jump
  const edge1000 = resolveTrickyDiamondPlacement({ milestoneDistance: 1000 });
  const edge2000 = resolveTrickyDiamondPlacement({ milestoneDistance: 2000 });
  assert.equal(edge1000.kind, 'edge_high_jump');
  assert.ok(Math.abs(edge1000.x) >= 5.5 && edge1000.y >= 3.0);
  assert.equal(edge1000.x, -edge2000.x); // alternates sides

  const chasmSpot = resolveTrickyDiamondPlacement({
    milestoneDistance: 1000,
    hasChasm: true,
    chasmCenterZ: -1005,
    bridgeX: 3.0,
  });
  assert.equal(chasmSpot.kind, 'chasm_jump');
  assert.ok(chasmSpot.x < 0); // placed away from the bridge for a real jump challenge

  // Magnet must NOT auto-pull real milestone diamonds
  const diamondCol: CollectibleSpec = {
    id: 999,
    kind: 'diamond',
    x: 5,
    y: 3.2,
    z: -1000,
    radius: 0.96,
    collected: false,
    milestoneDistance: 1000,
  };
  assert.equal(stepMagnetPull(0, 0, -998, diamondCol, 0.016, true).pulled, false);
});

test('difficulty opens briskly and ramps rapidly into fast and hard tiers', () => {
  const start = getDifficultyAtDistance(0);
  const early = getDifficultyAtDistance(120);
  const chasmStart = getDifficultyAtDistance(240);
  const mid = getDifficultyAtDistance(900);
  const late = getDifficultyAtDistance(1600);

  assert.ok(start.forwardSpeed >= 18);
  assert.equal(start.movingHazardChance, 0);
  assert.equal(start.chasmChance, 0);
  assert.ok(early.movingHazardChance > 0.2);
  assert.equal(early.chasmChance, 0);
  assert.ok(chasmStart.chasmChance > 0.2);
  assert.ok(start.forwardSpeed < early.forwardSpeed);
  assert.ok(early.forwardSpeed < mid.forwardSpeed);
  assert.ok(mid.forwardSpeed < late.forwardSpeed);
  assert.ok(late.forwardSpeed >= 50);
  assert.ok(start.obstacleDensity < mid.obstacleDensity);
  assert.ok(mid.obstacleDensity < late.obstacleDensity);
  assert.ok(late.obstacleDensity >= 0.9);
  assert.ok(late.movingHazardChance >= 0.75);
  assert.ok(late.chasmChance >= 0.5);
});

test('shouldSpawnHeartPickup delays early hearts, skips full health, enforces cooldown, and gates by chance', () => {
  assert.ok(HEART_FIRST_SEGMENT >= 10);
  assert.ok(HEART_MIN_SEGMENT_GAP >= 10);
  assert.ok(HEART_SPAWN_CHANCE < 0.5);

  // Never spawns before first eligible segment even when injured
  for (let seg = 0; seg < HEART_FIRST_SEGMENT; seg++) {
    assert.equal(shouldSpawnHeartPickup(seg, -1, 1, 3, () => 0), false);
  }

  // Never spawns at full health
  assert.equal(shouldSpawnHeartPickup(HEART_FIRST_SEGMENT + 2, -1, 3, 3, () => 0), false);
  assert.equal(shouldSpawnHeartPickup(HEART_FIRST_SEGMENT + 2, -1, 4, 4, () => 0), false);

  // Enforces minimum cooldown gap since last heart
  assert.equal(
    shouldSpawnHeartPickup(HEART_FIRST_SEGMENT + HEART_MIN_SEGMENT_GAP - 1, HEART_FIRST_SEGMENT, 2, 3, () => 0),
    false
  );

  // Respects chance gate when injured and past cooldown
  assert.equal(
    shouldSpawnHeartPickup(HEART_FIRST_SEGMENT + HEART_MIN_SEGMENT_GAP, HEART_FIRST_SEGMENT, 2, 3, () => 0.1),
    true
  );
  assert.equal(
    shouldSpawnHeartPickup(HEART_FIRST_SEGMENT + HEART_MIN_SEGMENT_GAP, HEART_FIRST_SEGMENT, 2, 3, () => 0.9),
    false
  );
});

test('pickNextEquipmentSpawn delays opening, enforces cooldown spacing, avoids duplicates, and covers all 6 equipments', () => {
  // No equipment before opening delay
  for (let seg = 0; seg < EQUIPMENT_FIRST_SEGMENT; seg++) {
    assert.equal(pickNextEquipmentSpawn(seg, -1, null, () => 0.99), null);
  }

  // Enforces minimum cooldown gap after a spawn
  assert.equal(pickNextEquipmentSpawn(EQUIPMENT_FIRST_SEGMENT + 1, EQUIPMENT_FIRST_SEGMENT, 'nitro', () => 0.99), null);
  if (EQUIPMENT_MIN_SEGMENT_GAP > 1) {
    assert.equal(
      pickNextEquipmentSpawn(EQUIPMENT_FIRST_SEGMENT + EQUIPMENT_MIN_SEGMENT_GAP - 1, EQUIPMENT_FIRST_SEGMENT, 'nitro', () => 0.99),
      null
    );
  }

  // Sometimes skips exact min gap for organic pacing
  assert.equal(
    pickNextEquipmentSpawn(EQUIPMENT_FIRST_SEGMENT + EQUIPMENT_MIN_SEGMENT_GAP, EQUIPMENT_FIRST_SEGMENT, 'nitro', () => 0.1),
    null
  );

  // Never repeats same kind back-to-back and covers all 6 types across a run
  let lastSeg = -1;
  let lastKind: EquipmentKind | null = null;
  const seen = new Set<EquipmentKind>();
  let seed = 0.05;
  const deterministicRng = () => {
    seed = (seed + 0.37) % 1;
    return seed;
  };
  for (let seg = 0; seg < 360; seg++) {
    const picked = pickNextEquipmentSpawn(seg, lastSeg, lastKind, deterministicRng);
    if (picked) {
      if (lastSeg >= 0) {
        assert.ok(seg - lastSeg >= EQUIPMENT_MIN_SEGMENT_GAP);
      }
      assert.notEqual(picked, lastKind);
      lastSeg = seg;
      lastKind = picked;
      seen.add(picked);
    }
  }
  assert.ok(EQUIPMENT_FIRST_SEGMENT >= 5);
  assert.ok(EQUIPMENT_MIN_SEGMENT_GAP >= 5);
  assert.ok(BOOST_CHARGE_COIN <= 0.06);
  for (const kind of EQUIPMENT_ORDER) {
    assert.ok(seen.has(kind), `Expected equipment kind "${kind}" to spawn at least once`);
  }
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

test('every character has a unique distinct power profile with accurate mechanics', () => {
  const profiles = SHOP_CHARACTERS.map((c) => getCharacterPowerProfile(c.id));
  assert.equal(profiles.length, 7);

  // Every character has a distinct power name, badge, and summary
  assert.equal(new Set(profiles.map((p) => p.powerName)).size, 7);
  assert.equal(new Set(profiles.map((p) => p.shortBadge)).size, 7);
  assert.equal(new Set(profiles.map((p) => p.summary)).size, 7);

  const rabbit = getCharacterPowerProfile('rabbit');
  const mouse = getCharacterPowerProfile('mouse');
  const cat = getCharacterPowerProfile('cat');
  const penguin = getCharacterPowerProfile('penguin');
  const dog = getCharacterPowerProfile('dog');
  const cow = getCharacterPowerProfile('cow');
  const panda = getCharacterPowerProfile('red_panda');

  // Verify each hero's signature mechanic
  assert.ok(rabbit.jumpMultiplier >= 1.12 && rabbit.gravityMultiplier < 0.92);
  assert.ok(mouse.passiveMagnetPullRadius >= 4.5 && mouse.pickupRadiusBonus >= 1.0);
  assert.equal(cat.extraAirJumps, 1);
  assert.ok(penguin.boostChargeMultiplier > 1.25 && penguin.boostDurationMultiplier > 1.2);
  assert.equal(dog.bonusMaxHearts, 1);
  assert.ok(dog.shieldDurationMultiplier >= 1.3);
  assert.ok(cow.crystalBonusCoins >= 4 && cow.coinBonusEveryN === 3 && cow.comboDecayMultiplier > 1.4);
  assert.ok(panda.equipmentDurationMultiplier >= 1.3 && panda.nearMissChargeMultiplier >= 1.35);

  // Coin Stampede reward gives +1 bonus every 3rd coin
  assert.equal(computeCoinPickupReward(1, 1, cow), 1);
  assert.equal(computeCoinPickupReward(2, 1, cow), 1);
  assert.equal(computeCoinPickupReward(3, 1, cow), 2);
  assert.equal(computeCoinPickupReward(6, 2, cow), 4);
  assert.equal(computeCoinPickupReward(3, 1, rabbit), 1);

  // Penguin custom boost duration works with tryActivateTimedBoost
  const penguinBoostDur = TURBO_BOOST_DURATION_SEC * penguin.boostDurationMultiplier;
  const boostRes = tryActivateTimedBoost(1, 0, 0, penguinBoostDur);
  assert.equal(boostRes.activated, true);
  assert.ok(boostRes.boostTimer > TURBO_BOOST_DURATION_SEC);

  // Momo passive magnet pulls coins within 5m but never pulls rare diamonds
  const nearbyCoin: CollectibleSpec = { id: 70, kind: 'coin', x: 3.5, y: 0.8, z: -10, radius: 0.55, collected: false };
  const rareDiamond: CollectibleSpec = { id: 71, kind: 'diamond', x: 2.5, y: 1.5, z: -1000, radius: 0.96, collected: false };
  assert.equal(stepMagnetPull(0, 0, -10, nearbyCoin, 0.1, true, mouse.passiveMagnetPullRadius).pulled, true);
  assert.equal(stepMagnetPull(0, 0, -1000, rareDiamond, 0.1, true, mouse.passiveMagnetPullRadius).pulled, false);
});

test('tight collision hitboxes, short recovery window, obstacle prompt details, and hazard warnings work accurately', () => {
  assert.ok(INVULNERABILITY_SEC <= 0.6);

  // Every obstacle kind has readable label and counter tip
  const allKinds = Object.keys(OBSTACLE_LABELS) as Array<keyof typeof OBSTACLE_LABELS>;
  assert.equal(allKinds.length, 11);
  for (const kind of allKinds) {
    assert.ok(OBSTACLE_LABELS[kind].length >= 3);
    assert.ok(OBSTACLE_TIPS[kind].length >= 12);
    assert.equal(getObstacleDisplayName(kind), OBSTACLE_LABELS[kind]);
    assert.equal(getObstacleCounterTip(kind), OBSTACLE_TIPS[kind]);
  }

  // Edge clip on boulder registers immediately as a hit (no soft pass-through)
  const boulder: ObstacleSpec = {
    id: 201,
    kind: 'boulder',
    x: 0,
    y: 0,
    z: -40,
    radius: 1.1,
    height: 1.6,
    vx: 0,
    minX: -6,
    maxX: 6,
    hit: false,
    nearMissed: false,
    telegraphTriggered: false,
  };
  assert.equal(evaluateObstacleCollisions(1.62, 0, -40, 0.65, [boulder], 0).hitObstacle?.id, 201);

  // Chasm warning fires when misaligned and clears when aligned with the bridge
  const chasmSeg: TrackSegmentSpec = {
    id: 5,
    zStart: 0,
    zEnd: -60,
    length: 60,
    biome: 'mustang',
    hasChasm: true,
    chasmZStart: -25,
    chasmZEnd: -37,
    bridgeX: 3.0,
    bridgeWidth: 3.0,
  };
  const chasmWarn = detectUpcomingHazardWarning(-2.0, 0, -2, 24, [chasmSeg], [], false);
  assert.equal(chasmWarn?.kind, 'chasm');
  assert.ok(chasmWarn?.action.includes('Right'));
  assert.equal(detectUpcomingHazardWarning(3.0, 0, -2, 24, [chasmSeg], [], false), null);

  // Obstacle warning fires in lane and skips while flying safely with rocket/overdrive
  const bus: ObstacleSpec = {
    id: 202,
    kind: 'bus',
    x: 0.4,
    y: 0,
    z: -22,
    radius: 1.6,
    height: 2.3,
    vx: 5,
    minX: -8,
    maxX: 8,
    hit: false,
    nearMissed: false,
    telegraphTriggered: false,
  };
  const busWarn = detectUpcomingHazardWarning(0, 0, -2, 24, [], [bus], false);
  assert.equal(busWarn?.kind, 'obstacle');
  assert.equal(busWarn?.obstacleKind, 'bus');
  assert.ok(busWarn?.label.includes('Highway Bus'));
  assert.equal(detectUpcomingHazardWarning(0, 0, -2, 24, [], [bus], true), null);
});

test('custom shop tubes support coin and diamond unlocking, rejecting unaffordable buys, and re-equipping', () => {
  assert.ok(SHOP_TUBES.length >= 8);
  const start = createDefaultProgress();
  assert.deepEqual(start.unlockedTubes, ['classic']);
  assert.equal(start.selectedTube, 'classic');

  // Premium tubes require diamonds, so buying galaxy or dragon with 0 diamonds fails
  const galaxyMeta = SHOP_TUBES.find((t) => t.id === 'galaxy');
  const dragonMeta = SHOP_TUBES.find((t) => t.id === 'dragon');
  assert.ok(galaxyMeta && galaxyMeta.diamondCost > 0 && galaxyMeta.tier === 'diamond');
  assert.ok(dragonMeta && dragonMeta.diamondCost > 0 && dragonMeta.tier === 'diamond');

  const failGalaxy = purchaseOrSelectTube(start, 'galaxy');
  assert.equal(failGalaxy.ok, false);
  assert.equal(failGalaxy.progress.selectedTube, 'classic');

  // Fund coins and buy Lotus Blossom (25 coins)
  const funded = addCoinsToBank(start, 30); // total 50 coins
  const buyLotus = purchaseOrSelectTube(funded, 'lotus');
  assert.equal(buyLotus.ok, true);
  assert.equal(buyLotus.currency, 'coins');
  assert.equal(buyLotus.progress.coinsBank, 25);
  assert.equal(buyLotus.progress.selectedTube, 'lotus');
  assert.ok(buyLotus.progress.unlockedTubes.includes('lotus'));

  // Fund diamonds and unlock Golden Dragon (8 diamonds) without touching coins
  const diamondFunded = { ...buyLotus.progress, diamondsBank: 10 };
  const buyDragon = purchaseOrSelectTube(diamondFunded, 'dragon');
  assert.equal(buyDragon.ok, true);
  assert.equal(buyDragon.currency, 'diamonds');
  assert.equal(buyDragon.progress.diamondsBank, 10 - dragonMeta.diamondCost);
  assert.equal(buyDragon.progress.coinsBank, 25);
  assert.equal(buyDragon.progress.selectedTube, 'dragon');
  assert.ok(buyDragon.progress.unlockedTubes.includes('dragon'));

  // Cannot buy Galaxy (15 diamonds) with only 2 diamonds left
  const failGalaxyAfter = purchaseOrSelectTube(buyDragon.progress, 'galaxy');
  assert.equal(failGalaxyAfter.ok, false);
  assert.equal(failGalaxyAfter.progress.diamondsBank, 10 - dragonMeta.diamondCost);

  // Re-equipping classic, lotus, and dragon is free
  const backClassic = purchaseOrSelectTube(buyDragon.progress, 'classic');
  assert.equal(backClassic.ok, true);
  assert.equal(backClassic.currency, 'free');
  assert.equal(backClassic.progress.coinsBank, 25);
  assert.equal(backClassic.progress.selectedTube, 'classic');

  const reEquipDragon = purchaseOrSelectTube(backClassic.progress, 'dragon');
  assert.equal(reEquipDragon.ok, true);
  assert.equal(reEquipDragon.currency, 'free');
  assert.equal(reEquipDragon.progress.diamondsBank, 10 - dragonMeta.diamondCost);
  assert.equal(reEquipDragon.progress.selectedTube, 'dragon');
});

test('resolveRoofWallCollision blocks head-on clipping, deflects side brushes, and lets rooftop/ramp riders pass', () => {
  const roof: RoofPlatformSpec = {
    id: 99,
    x: 2.4,
    y: 3.25,
    z: -40,
    width: 6.35,
    length: 14.35,
  };
  const r = 0.65;
  const zFront = roof.z + roof.length * 0.5; // -32.825

  // 1. Head-on hit into front wall below roof height -> triggers hitRoof & ejects safely outside
  const frontHit = resolveRoofWallCollision(2.6, 2.6, 0, zFront + 1.2, zFront + 0.1, r, [roof], false, 0);
  assert.ok(frontHit.hitRoof !== null);
  assert.ok(frontHit.resolvedX >= roof.x + roof.width * 0.5 + r * 0.85);

  // 2. Same front wall during invuln frames -> no duplicate hit, STILL pushed outside so no clipping inside
  const frontInvuln = resolveRoofWallCollision(2.6, 2.6, 0, zFront + 1.2, zFront + 0.1, r, [roof], false, 1.0);
  assert.equal(frontInvuln.hitRoof, null);
  assert.equal(frontInvuln.sideDeflected, true);
  assert.ok(frontInvuln.resolvedX >= roof.x + roof.width * 0.5 + r * 0.85);

  // 3. Steering laterally into left side wall while on ground -> smoothly deflects left without losing a heart
  const leftSide = resolveRoofWallCollision(-2.5, -0.5, 0, -39, -40, r, [roof], false, 0);
  assert.equal(leftSide.hitRoof, null);
  assert.equal(leftSide.sideDeflected, true);
  assert.ok(leftSide.resolvedX <= roof.x - (roof.width * 0.5 + r * 0.85));

  // 4. Riding cleanly ON TOP of the flat palace roof deck -> zero deflection, zero hit
  const onTop = resolveRoofWallCollision(2.4, 2.4, 3.25, -39, -40, r, [roof], false, 0);
  assert.equal(onTop.hitRoof, null);
  assert.equal(onTop.sideDeflected, false);
  assert.equal(onTop.resolvedX, 2.4);

  // 5. Climbing the boost entry ramp -> completely unblocked
  const onRamp = resolveRoofWallCollision(2.4, 2.4, 1.2, zFront + 1.2, zFront + 0.1, r, [roof], true, 0);
  assert.equal(onRamp.hitRoof, null);
  assert.equal(onRamp.resolvedX, 2.4);
});

test('demon chase state machine handles shield absorb, 1st hit surge, 2nd hit catch, and clean retreat', () => {
  // Shield absorbs hit and keeps demon state unchanged
  const shieldFar = evaluateDemonChaseOnHit('far', 4.5, DEMON_CLOSE_DURATION_SEC);
  assert.equal(shieldFar.shieldAbsorbed, true);
  assert.equal(shieldFar.nextState, 'far');
  assert.equal(shieldFar.caught, false);

  const shieldClose = evaluateDemonChaseOnHit('close', 3.0, DEMON_CLOSE_DURATION_SEC);
  assert.equal(shieldClose.shieldAbsorbed, true);
  assert.equal(shieldClose.nextState, 'close');
  assert.equal(shieldClose.caught, false);

  // 1st unprotected hit surges demon close behind with countdown timer
  const hit1 = evaluateDemonChaseOnHit('far', 0, DEMON_CLOSE_DURATION_SEC);
  assert.equal(hit1.shieldAbsorbed, false);
  assert.equal(hit1.nextState, 'close');
  assert.equal(hit1.caught, false);
  assert.equal(hit1.closeTimerSec, DEMON_CLOSE_DURATION_SEC);

  // 2nd unprotected hit while close catches & eats the player
  const hit2 = evaluateDemonChaseOnHit('close', 0, DEMON_CLOSE_DURATION_SEC);
  assert.equal(hit2.shieldAbsorbed, false);
  assert.equal(hit2.nextState, 'caught');
  assert.equal(hit2.caught, true);

  // Surviving cleanly causes the demon to drop back to 'far'
  const midTick = advanceDemonChaseTimer('close', 4.0, 1.5);
  assert.equal(midTick.nextState, 'close');
  assert.equal(midTick.escaped, false);
  assert.equal(midTick.nextTimerSec, 2.5);

  const endTick = advanceDemonChaseTimer('close', 1.2, 1.5);
  assert.equal(endTick.nextState, 'far');
  assert.equal(endTick.escaped, true);
  assert.equal(endTick.nextTimerSec, 0);

  // Target Z offsets place demon visibly during intro, behind camera when far, tight when close, and lunging on catch
  assert.equal(computeDemonTargetOffsetZ('far', 1.2, 0), DEMON_INTRO_OFFSET_Z);
  assert.equal(computeDemonTargetOffsetZ('far', 0, 0), DEMON_FAR_OFFSET_Z);
  assert.equal(computeDemonTargetOffsetZ('close', 0, 0), DEMON_CLOSE_OFFSET_Z);
  assert.ok(computeDemonTargetOffsetZ('caught', 0, 1) < DEMON_CLOSE_OFFSET_Z);

  // Shorter chase window so demon retreats cleanly instead of chasing endlessly
  assert.ok(DEMON_CLOSE_DURATION_SEC <= 6.0);

  // Demon slows down, stumbles, gets pushed back, and retreats sooner when hitting boulders or fish
  const rockHit = evaluateDemonHazardSlowdown('close', 0, 4.0, 'boulder', 0.2, -20.0, 0.3, -20.2, 1.35);
  assert.equal(rockHit.slowed, true);
  assert.ok(rockHit.slowDurationSec > 1.0);
  assert.ok(rockHit.pushBackZ > 1.5);
  assert.ok(rockHit.nextCloseTimerSec < 4.0);

  const blocked = evaluateDemonHazardSlowdown('close', 0.5, rockHit.nextCloseTimerSec, 'boulder', 0.2, -20.0, 0.3, -20.2, 1.35);
  assert.equal(blocked.slowed, false);

  const fishHit = evaluateDemonHazardSlowdown('close', 0, 3.5, 'fish', -1.0, -30.0, -0.8, -30.2, 1.25);
  assert.equal(fishHit.slowed, true);
  assert.ok(fishHit.pushBackZ > 1.0);
  assert.ok(fishHit.nextCloseTimerSec < 3.5);

  const miss = evaluateDemonHazardSlowdown('close', 0, 3.5, 'fish', -1.0, -30.0, 3.0, -40.0, 1.25);
  assert.equal(miss.slowed, false);
});

test('bridge railings, gate pillars, and track side walls physically bounce side impacts without clipping', () => {
  const seg: TrackSegmentSpec = {
    id: 3,
    length: 48,
    biome: 'mustang',
    zStart: -100,
    zEnd: -148,
    hasChasm: true,
    chasmZStart: -120,
    chasmZEnd: -134,
    bridgeX: 2.0,
    bridgeWidth: 3.5,
  };
  const r = 0.65;

  // 1. On bridge deck, steering right into right railing cable stops player on deck & reports hit
  const innerHit = resolveBridgeRailCollision(2.6, 3.8, 0.1, -127, r, [seg], 0);
  assert.equal(innerHit.hitRail, true);
  assert.equal(innerHit.shouldTakeHit, true);
  assert.equal(innerHit.bounceDir, -1);
  assert.ok(innerHit.resolvedX <= 2.0 + 1.75 - r * 0.55 + 1e-6);

  // 2. Same rail hit during invuln frames -> STILL clamps inside deck, no duplicate hit
  const innerInvuln = resolveBridgeRailCollision(2.6, 3.8, 0.1, -127, r, [seg], 0.8);
  assert.equal(innerInvuln.hitRail, true);
  assert.equal(innerInvuln.shouldTakeHit, false);

  // 3. Outside bridge steering left into exterior pylon deflects outward left
  const outerHit = resolveBridgeRailCollision(-1.0, 0.1, 0.1, -127, r, [seg], 0);
  assert.equal(outerHit.hitRail, true);
  assert.equal(outerHit.bounceDir, -1);
  assert.ok(outerHit.resolvedX <= 2.0 - 1.75 - r * 0.55 + 1e-6);

  // 4. Jumping above bridge top cable clears cleanly
  const overRail = resolveBridgeRailCollision(2.6, 3.8, 1.85, -127, r, [seg], 0);
  assert.equal(overRail.hitRail, false);

  // 5. Gate pillar blocks side clipping and bounces inward
  const pillars = [
    { x: -8.78, z: -50, radius: 0.62, height: 5.6 },
    { x: 8.78, z: -50, radius: 0.62, height: 5.6 },
  ];
  const leftGateHit = resolveGatePillarCollision(-8.5, 0.2, -50, r, pillars, 0);
  assert.ok(leftGateHit.hitPillar !== null);
  assert.equal(leftGateHit.bounceDir, 1);
  assert.ok(leftGateHit.resolvedX > -8.5);
  const centerPass = resolveGatePillarCollision(0, 0.2, -50, r, pillars, 0);
  assert.equal(centerPass.hitPillar, null);

  // 6. Track side wall gives physical recoil when steering hard into left/right edge
  const rightBounce = resolveTrackSideWallBounce(9.9, 10.0, 9.5);
  assert.equal(rightBounce.bounced, true);
  assert.equal(rightBounce.side, 1);
  assert.ok(rightBounce.newVx < 0);
  assert.ok(rightBounce.resolvedX < 9.5);

  const leftGentle = resolveTrackSideWallBounce(-9.6, 2.0, 9.5);
  assert.equal(leftGentle.bounced, false);
  assert.equal(leftGentle.resolvedX, -9.5);
});

test('computeDragonFireState drives fire breath pulses during close chase and chars hero black on caught finale', () => {
  // Far or slowed chase stays cool with zero char
  const far = computeDragonFireState('far', 0, 0.5, false);
  assert.equal(far.isBreathing, false);
  assert.equal(far.charLevel, 0);

  const slowed = computeDragonFireState('close', 0, 0.5, true);
  assert.equal(slowed.isBreathing, false);
  assert.equal(slowed.intensity, 0);

  // Active close chase breathes fire bursts
  const closePeak = computeDragonFireState('close', 0, 0.5, false);
  assert.equal(closePeak.isBreathing, true);
  assert.ok(closePeak.intensity > 0.3);
  assert.equal(closePeak.charLevel, 0);

  // Caught finale: inhale -> blazing roast turning hero black -> smoldering smoke
  const inhale = computeDragonFireState('caught', 0.08, 1.0, false);
  assert.equal(inhale.charLevel, 0);
  assert.ok(inhale.intensity < 0.3);

  const blastMid = computeDragonFireState('caught', 0.54, 1.2, false);
  assert.equal(blastMid.isBreathing, true);
  assert.ok(blastMid.intensity > 0.8);
  assert.ok(blastMid.charLevel > 0.7 && blastMid.charLevel <= 1);
  assert.ok(blastMid.smokeIntensity > 0.7);

  const cooled = computeDragonFireState('caught', 0.95, 2.2, false);
  assert.equal(cooled.charLevel, 1);
  assert.equal(cooled.smokeIntensity, 1);
  assert.equal(cooled.isBreathing, false);
});

test('computeDragonSlowMoScale enters deep slow motion during peak dragon fire blast and eases back on cooldown', () => {
  const start = computeDragonSlowMoScale(0);
  const inhaleMid = computeDragonSlowMoScale(0.08);
  const peakBlast = computeDragonSlowMoScale(0.44);
  const endCooldown = computeDragonSlowMoScale(1.0);

  assert.ok(start > 0.75);
  assert.ok(inhaleMid < start && inhaleMid > peakBlast);
  assert.ok(peakBlast >= 0.2 && peakBlast <= 0.26);
  assert.ok(endCooldown > peakBlast && endCooldown <= 0.7);
});




