import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AdaptiveQualityController,
  DEFAULT_LOD_THRESHOLDS,
  computeLodBlendState,
  smoothstep01,
} from './progressiveLodMath.ts';

test('smoothstep01 clamps cleanly and eases smoothly at endpoints', () => {
  assert.equal(smoothstep01(-1), 0);
  assert.equal(smoothstep01(0), 0);
  assert.equal(smoothstep01(0.5), 0.5);
  assert.equal(smoothstep01(1), 1);
  assert.equal(smoothstep01(2), 1);
  assert.ok(smoothstep01(0.25) < 0.25);
  assert.ok(smoothstep01(0.75) > 0.75);
});

test('computeLodBlendState transitions cleanly across close3d -> mid25d -> far2d -> culled', () => {
  const th = DEFAULT_LOD_THRESHOLDS.nepaliHouse;

  const close = computeLodBlendState(20, th, 1.0, true);
  assert.equal(close.level, 'close3d');
  assert.equal(close.showClose3d, true);
  assert.equal(close.showMid25d, false);
  assert.equal(close.showFar2d, false);
  assert.equal(close.enableCloseShadows, true);
  assert.equal(close.culledByDistance, false);

  const midCross = computeLodBlendState((th.closeEnd + th.midStart) * 0.5, th, 1.0, true);
  assert.equal(midCross.showClose3d, true);
  assert.equal(midCross.showMid25d, true);
  assert.equal(midCross.showFar2d, false);
  assert.ok(midCross.mid25dOpacity > 0.45 && midCross.mid25dOpacity < 0.55);
  assert.ok(midCross.depthStrength > 0.85);

  const midOnly = computeLodBlendState((th.midStart + th.midEnd) * 0.5, th, 1.0, true);
  assert.equal(midOnly.level, 'mid25d');
  assert.equal(midOnly.showClose3d, false);
  assert.equal(midOnly.showMid25d, true);
  assert.equal(midOnly.showFar2d, false);
  assert.equal(midOnly.enableCloseShadows, false);
  assert.ok(midOnly.depthStrength > 0.5 && midOnly.depthStrength < 0.9);

  // Depth parallax increases smoothly as distance drops toward close range
  const midNear = computeLodBlendState(th.midStart + 1, th, 1.0, true);
  const midFar = computeLodBlendState(th.midEnd - 1, th, 1.0, true);
  assert.ok(midNear.depthStrength > midFar.depthStrength);

  const farCross = computeLodBlendState((th.midEnd + th.farStart) * 0.5, th, 1.0, true);
  assert.equal(farCross.showClose3d, false);
  assert.equal(farCross.showMid25d, true);
  assert.equal(farCross.showFar2d, true);
  assert.ok(farCross.far2dOpacity > 0.45 && farCross.far2dOpacity < 0.55);

  const farOnly = computeLodBlendState(220, th, 1.0, true);
  assert.equal(farOnly.level, 'far2d');
  assert.equal(farOnly.showClose3d, false);
  assert.equal(farOnly.showMid25d, false);
  assert.equal(farOnly.showFar2d, true);
  assert.equal(farOnly.far2dOpacity, 1);
  assert.equal(farOnly.depthStrength, 0);

  const culled = computeLodBlendState(th.cullDist + 25, th, 1.0, true);
  assert.equal(culled.culledByDistance, true);
  assert.equal(culled.showFar2d, false);
  assert.equal(culled.showMid25d, false);
  assert.equal(culled.showClose3d, false);
});

test('qualityScale shrinks 3D transition distances on low-end devices', () => {
  const th = DEFAULT_LOD_THRESHOLDS.conifer;
  const highAt60 = computeLodBlendState(60, th, 1.0, true);
  const lowAt60 = computeLodBlendState(60, th, 0.68, true);
  assert.equal(highAt60.showClose3d, true);
  assert.equal(lowAt60.showClose3d, false);
  assert.equal(lowAt60.level, 'mid25d');
});

test('AdaptiveQualityController steps down on sustained slow frames and back up on fast frames', () => {
  const qc = new AdaptiveQualityController('high');
  assert.equal(qc.getTier(), 'high');

  for (let i = 0; i < 60; i++) {
    qc.update(0.033); // ~30 FPS -> medium
  }
  assert.equal(qc.getTier(), 'medium');

  for (let i = 0; i < 120; i++) {
    qc.update(0.055); // ~18 FPS -> low
  }
  assert.equal(qc.getTier(), 'low');

  for (let i = 0; i < 320; i++) {
    qc.update(0.015); // ~66 FPS
  }
  assert.ok(qc.getTier() === 'medium' || qc.getTier() === 'high');
});
