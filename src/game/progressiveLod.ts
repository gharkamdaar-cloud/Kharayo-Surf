import * as THREE from 'three';
import {
  AdaptiveQualityController,
  DEFAULT_LOD_THRESHOLDS,
  computeLodBlendState,
  type LodAssetKind,
  type LodFrameStats,
  type LodLevel,
  type LodThresholds,
} from './progressiveLodMath';

export { AdaptiveQualityController, DEFAULT_LOD_THRESHOLDS, computeLodBlendState };
export type { LodAssetKind, LodFrameStats, LodLevel, LodThresholds };

export interface ProgressiveLodNode {
  root: THREE.Group;
  kind: LodAssetKind;
  far2dMesh: THREE.Mesh;
  far2dMat: THREE.MeshBasicMaterial;
  mid25dMesh: THREE.Mesh;
  mid25dMat: THREE.ShaderMaterial;
  close3dObj: THREE.Object3D;
  closeShadowMeshes: THREE.Mesh[];
  worldRadius: number;
  baseYOffset: number;
  lastLevel: LodLevel;
}

interface ImpostorAssetSpec {
  width: number;
  height: number;
  depthAmplitude: number;
  colorTexture: THREE.CanvasTexture;
  depthTexture: THREE.CanvasTexture;
}

const _assetCache = new Map<LodAssetKind, ImpostorAssetSpec>();
let _unitFlatGeo: THREE.PlaneGeometry | null = null;
let _unitReliefGeo: THREE.PlaneGeometry | null = null;
const _tmpWorldPos = new THREE.Vector3();
const _tmpSphere = new THREE.Sphere();

function markShared<T extends THREE.BufferGeometry | THREE.Material | THREE.Texture>(obj: T): T {
  obj.userData.shared = true;
  return obj;
}

export function resetProgressiveLodCache(): void {
  _assetCache.forEach((spec) => {
    spec.colorTexture.dispose();
    spec.depthTexture.dispose();
  });
  _assetCache.clear();
  if (_unitFlatGeo) {
    _unitFlatGeo.dispose();
    _unitFlatGeo = null;
  }
  if (_unitReliefGeo) {
    _unitReliefGeo.dispose();
    _unitReliefGeo = null;
  }
}

function getUnitFlatGeo(): THREE.PlaneGeometry {
  if (!_unitFlatGeo) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);
    _unitFlatGeo = markShared(geo);
  }
  return _unitFlatGeo;
}

/**
 * Lightweight 4x4 subdivided plane (32 tris) used for Level 2 (2.5D depth parallax).
 * Combines subtle curved vertex Z-relief with GLSL depth-map parallax offset for rich depth at minimal cost.
 */
function getUnitReliefGeo(): THREE.PlaneGeometry {
  if (!_unitReliefGeo) {
    const geo = new THREE.PlaneGeometry(1, 1, 4, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const dome = Math.max(0, 1 - (x * x * 3.2 + y * y * 1.4));
      pos.setZ(i, dome * 0.14);
    }
    geo.translate(0, 0.5, 0);
    geo.computeVertexNormals();
    _unitReliefGeo = markShared(geo);
  }
  return _unitReliefGeo;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/**
 * Generates a paired realistic 2D color cutout AND matched grayscale depth map (256x256).
 * White (255) = foreground relief closest to camera; black (0) = recessed background.
 */
function paintColorAndDepthPair(kind: LodAssetKind): {
  colorCanvas: HTMLCanvasElement;
  depthCanvas: HTMLCanvasElement;
} {
  const S = 128;
  const [cc, ctx] = makeCanvas(S, S);
  const [dc, dCtx] = makeCanvas(S, S);
  if (!ctx || !dCtx) return { colorCanvas: cc, depthCanvas: dc };

  ctx.clearRect(0, 0, S, S);
  dCtx.fillStyle = '#000000';
  dCtx.fillRect(0, 0, S, S);
  ctx.scale(0.5, 0.5);
  dCtx.scale(0.5, 0.5);

  const drawBaseShadow = (cx: number, cy: number, rx: number, ry: number, alpha = 0.28) => {
    const g = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
    g.addColorStop(0, `rgba(10, 18, 22, ${alpha})`);
    g.addColorStop(1, 'rgba(10, 18, 22, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  if (kind === 'conifer') {
    drawBaseShadow(128, 244, 62, 10, 0.34);
    const tg = ctx.createLinearGradient(116, 175, 140, 175);
    tg.addColorStop(0, '#3b2416');
    tg.addColorStop(0.55, '#6b4226');
    tg.addColorStop(1, '#2d1a0f');
    ctx.fillStyle = tg;
    ctx.fillRect(117, 165, 22, 79);
    // Trunk depth (slightly recessed behind boughs)
    dCtx.fillStyle = '#525252';
    dCtx.fillRect(117, 165, 22, 79);

    const tiers = [
      { y: 196, w: 94, h: 66, d: 215 },
      { y: 160, w: 80, h: 60, d: 228 },
      { y: 124, w: 66, h: 56, d: 240 },
      { y: 90, w: 50, h: 52, d: 248 },
      { y: 56, w: 34, h: 48, d: 255 },
    ];
    tiers.forEach((t) => {
      const traceTier = (target: CanvasRenderingContext2D) => {
        target.beginPath();
        target.moveTo(128, t.y - t.h);
        target.quadraticCurveTo(128 + t.w * 0.48, t.y - t.h * 0.25, 128 + t.w, t.y);
        target.quadraticCurveTo(128 + t.w * 0.55, t.y + 8, 128 + t.w * 0.3, t.y - 4);
        target.quadraticCurveTo(128, t.y + 12, 128 - t.w * 0.3, t.y - 4);
        target.quadraticCurveTo(128 - t.w * 0.55, t.y + 8, 128 - t.w, t.y);
        target.quadraticCurveTo(128 - t.w * 0.48, t.y - t.h * 0.25, 128, t.y - t.h);
        target.closePath();
      };
      const g = ctx.createLinearGradient(128 - t.w, t.y - t.h, 128 + t.w, t.y + 8);
      g.addColorStop(0, '#123823');
      g.addColorStop(0.45, '#1f5c35');
      g.addColorStop(0.82, '#3a8646');
      g.addColorStop(1, '#5ca858');
      ctx.fillStyle = g;
      traceTier(ctx);
      ctx.fill();

      // Conical radial depth gradient for authentic 2.5D bough protrusion
      const dg = dCtx.createRadialGradient(128, t.y - t.h * 0.35, 4, 128, t.y - t.h * 0.2, t.w);
      dg.addColorStop(0, `rgb(${t.d},${t.d},${t.d})`);
      dg.addColorStop(0.6, 'rgb(145,145,145)');
      dg.addColorStop(1, 'rgb(42,42,42)');
      dCtx.fillStyle = dg;
      traceTier(dCtx);
      dCtx.fill();
    });
  } else if (kind === 'broadleaf') {
    drawBaseShadow(128, 244, 68, 11, 0.3);
    const tg = ctx.createLinearGradient(115, 145, 141, 145);
    tg.addColorStop(0, '#3a2415');
    tg.addColorStop(0.6, '#6d4528');
    tg.addColorStop(1, '#2d1a0d');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(116, 244);
    ctx.lineTo(120, 130);
    ctx.lineTo(136, 130);
    ctx.lineTo(142, 244);
    ctx.closePath();
    ctx.fill();

    dCtx.fillStyle = '#5a5a5a';
    dCtx.beginPath();
    dCtx.moveTo(116, 244);
    dCtx.lineTo(120, 130);
    dCtx.lineTo(136, 130);
    dCtx.lineTo(142, 244);
    dCtx.closePath();
    dCtx.fill();

    const lobes = [
      { x: 90, y: 120, r: 44, col: '#164c29', d: 175 },
      { x: 168, y: 118, r: 44, col: '#2c773d', d: 185 },
      { x: 128, y: 136, r: 52, col: '#1c5d32', d: 225 },
      { x: 84, y: 88, r: 40, col: '#266d37', d: 195 },
      { x: 170, y: 86, r: 42, col: '#4e9c4e', d: 205 },
      { x: 128, y: 74, r: 50, col: '#3d8b46', d: 245 },
      { x: 148, y: 58, r: 34, col: '#69b45b', d: 255 },
    ];
    lobes.forEach((l) => {
      const lg = ctx.createRadialGradient(l.x + l.r * 0.28, l.y - l.r * 0.25, 4, l.x, l.y, l.r);
      lg.addColorStop(0, '#78c364');
      lg.addColorStop(0.55, l.col);
      lg.addColorStop(1, '#0f361e');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();

      const dg = dCtx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r);
      dg.addColorStop(0, `rgb(${l.d},${l.d},${l.d})`);
      dg.addColorStop(0.7, 'rgb(120,120,120)');
      dg.addColorStop(1, 'rgb(36,36,36)');
      dCtx.fillStyle = dg;
      dCtx.beginPath();
      dCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      dCtx.fill();
    });
  } else if (kind === 'palm') {
    drawBaseShadow(128, 244, 48, 9, 0.28);
    ctx.strokeStyle = '#6c4b2b';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(122, 242);
    ctx.quadraticCurveTo(138, 162, 126, 86);
    ctx.stroke();

    dCtx.strokeStyle = '#909090';
    dCtx.lineWidth = 18;
    dCtx.lineCap = 'round';
    dCtx.beginPath();
    dCtx.moveTo(122, 242);
    dCtx.quadraticCurveTo(138, 162, 126, 86);
    dCtx.stroke();

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 - 0.3;
      const dx = Math.cos(ang) * 92;
      const dy = Math.sin(ang) * 58 + 20;
      const fg = ctx.createLinearGradient(126, 86, 126 + dx, 86 + dy);
      fg.addColorStop(0, '#14532d');
      fg.addColorStop(0.6, '#2e8b47');
      fg.addColorStop(1, '#6abf58');
      ctx.strokeStyle = fg;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(126, 86);
      ctx.quadraticCurveTo(126 + dx * 0.52, 62 + dy * 0.25, 126 + dx, 86 + dy);
      ctx.stroke();

      // Alternating front/back frond depth planes for vivid 2.5D fan parallax
      const fd = i % 2 === 0 ? 238 : 138;
      dCtx.strokeStyle = `rgb(${fd},${fd},${fd})`;
      dCtx.lineWidth = 14;
      dCtx.beginPath();
      dCtx.moveTo(126, 86);
      dCtx.quadraticCurveTo(126 + dx * 0.52, 62 + dy * 0.25, 126 + dx, 86 + dy);
      dCtx.stroke();
    }
  } else if (kind === 'nepaliHouse') {
    drawBaseShadow(128, 242, 108, 14, 0.34);
    ctx.fillStyle = '#57534e';
    ctx.fillRect(28, 212, 200, 30);
    dCtx.fillStyle = '#c8c8c8'; // projecting stone plinth
    dCtx.fillRect(28, 212, 200, 30);

    const wg = ctx.createLinearGradient(34, 118, 222, 118);
    wg.addColorStop(0, '#7c3422');
    wg.addColorStop(0.55, '#a8472e');
    wg.addColorStop(1, '#662819');
    ctx.fillStyle = wg;
    ctx.fillRect(34, 162, 188, 52);
    ctx.fillStyle = '#f2e8d5';
    ctx.fillRect(34, 102, 188, 62);
    // Flat facade mid-depth
    dCtx.fillStyle = '#a0a0a0';
    dCtx.fillRect(34, 102, 188, 112);

    ctx.fillStyle = '#432110';
    ctx.fillRect(30, 158, 196, 10);
    ctx.fillRect(30, 96, 196, 10);
    dCtx.fillStyle = '#d4d4d4'; // overhanging timber belt
    dCtx.fillRect(30, 158, 196, 10);
    dCtx.fillRect(30, 96, 196, 10);

    [56, 112, 168].forEach((wx) => {
      ctx.fillStyle = '#3b1c0e';
      ctx.fillRect(wx, 116, 32, 34);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(wx + 4, 120, 24, 24);
      // Recessed window interiors!
      dCtx.fillStyle = '#3a3a3a';
      dCtx.fillRect(wx + 4, 120, 24, 24);
    });
    ctx.fillStyle = '#3b1c0e';
    ctx.fillRect(110, 174, 36, 40);
    dCtx.fillStyle = '#2d2d2d';
    dCtx.fillRect(110, 174, 36, 40);

    const rg = ctx.createLinearGradient(128, 36, 128, 104);
    rg.addColorStop(0, '#c83e26');
    rg.addColorStop(0.55, '#991b1b');
    rg.addColorStop(1, '#5d1212');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(128, 36);
    ctx.lineTo(238, 104);
    ctx.lineTo(18, 104);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(116, 32, 24, 7);

    // Pitched roof receding from front overhanging eaves (bright) to apex
    const rdg = dCtx.createLinearGradient(128, 36, 128, 104);
    rdg.addColorStop(0, '#d8d8d8');
    rdg.addColorStop(1, '#ffffff');
    dCtx.fillStyle = rdg;
    dCtx.beginPath();
    dCtx.moveTo(128, 36);
    dCtx.lineTo(238, 104);
    dCtx.lineTo(18, 104);
    dCtx.closePath();
    dCtx.fill();
  } else if (kind === 'stupa') {
    drawBaseShadow(128, 244, 102, 14, 0.34);
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(28, 210, 200, 34);
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(46, 186, 164, 26);
    dCtx.fillStyle = '#929292';
    dCtx.fillRect(28, 210, 200, 34);
    dCtx.fillStyle = '#bababa';
    dCtx.fillRect(46, 186, 164, 26);

    const dg = ctx.createRadialGradient(148, 134, 12, 128, 182, 84);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(0.65, '#e2e8f0');
    dg.addColorStop(1, '#94a3b8');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(128, 188, 76, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // True hemispherical depth profile for convincing 2.5D dome rotation!
    const ddg = dCtx.createRadialGradient(128, 182, 6, 128, 188, 76);
    ddg.addColorStop(0, '#ffffff');
    ddg.addColorStop(0.65, '#c6c6c6');
    ddg.addColorStop(1, '#404040');
    dCtx.fillStyle = ddg;
    dCtx.beginPath();
    dCtx.arc(128, 188, 76, Math.PI, 0);
    dCtx.closePath();
    dCtx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(102, 92, 52, 34);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(110, 104, 12, 5);
    ctx.fillRect(134, 104, 12, 5);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(128, 100, 3.5, 0, Math.PI * 2);
    ctx.fill();
    dCtx.fillStyle = '#f0f0f0';
    dCtx.fillRect(102, 92, 52, 34);

    const sg = ctx.createLinearGradient(112, 24, 144, 92);
    sg.addColorStop(0, '#fef08a');
    sg.addColorStop(0.5, '#f59e0b');
    sg.addColorStop(1, '#b45309');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(128, 18);
    ctx.lineTo(148, 92);
    ctx.lineTo(108, 92);
    ctx.closePath();
    ctx.fill();
    dCtx.fillStyle = '#d8d8d8';
    dCtx.beginPath();
    dCtx.moveTo(128, 18);
    dCtx.lineTo(148, 92);
    dCtx.lineTo(108, 92);
    dCtx.closePath();
    dCtx.fill();
  } else if (kind === 'pagoda') {
    drawBaseShadow(128, 244, 104, 14, 0.34);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(42, 218, 172, 26);
    dCtx.fillStyle = '#888888';
    dCtx.fillRect(42, 218, 172, 26);

    const tiers = [
      { y: 170, w: 186, bodyW: 136 },
      { y: 118, w: 150, bodyW: 104 },
      { y: 72, w: 112, bodyW: 72 },
    ];
    tiers.forEach((t, idx) => {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(128 - t.bodyW / 2, t.y, t.bodyW, 48);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(128 - t.bodyW / 2 + 12, t.y + 12, t.bodyW - 24, 8);
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(128, t.y - 24);
      ctx.quadraticCurveTo(128 + t.w * 0.35, t.y - 2, 128 + t.w * 0.56, t.y + 2);
      ctx.lineTo(128 - t.w * 0.56, t.y + 2);
      ctx.quadraticCurveTo(128 - t.w * 0.35, t.y - 2, 128, t.y - 24);
      ctx.closePath();
      ctx.fill();

      const bodyDepth = 120 + idx * 14;
      dCtx.fillStyle = `rgb(${bodyDepth},${bodyDepth},${bodyDepth})`;
      dCtx.fillRect(128 - t.bodyW / 2, t.y, t.bodyW, 48);
      // Strongly overhanging pagoda eaves pop forward in 2.5D!
      dCtx.fillStyle = '#f5f5f5';
      dCtx.beginPath();
      dCtx.moveTo(128, t.y - 24);
      dCtx.quadraticCurveTo(128 + t.w * 0.35, t.y - 2, 128 + t.w * 0.56, t.y + 2);
      dCtx.lineTo(128 - t.w * 0.56, t.y + 2);
      dCtx.quadraticCurveTo(128 - t.w * 0.35, t.y - 2, 128, t.y - 24);
      dCtx.closePath();
      dCtx.fill();
    });
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(124, 18, 8, 34);
    dCtx.fillStyle = '#d0d0d0';
    dCtx.fillRect(124, 18, 8, 34);
  } else if (kind === 'tajPavilion') {
    drawBaseShadow(128, 244, 106, 14, 0.3);
    const mg = ctx.createLinearGradient(34, 120, 222, 120);
    mg.addColorStop(0, '#cbd5e1');
    mg.addColorStop(0.5, '#f8fafc');
    mg.addColorStop(1, '#94a3b8');
    ctx.fillStyle = mg;
    ctx.fillRect(36, 134, 184, 110);
    dCtx.fillStyle = '#c8c8c8';
    dCtx.fillRect(36, 134, 184, 110);

    // Deeply recessed marble archway!
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(96, 244);
    ctx.lineTo(96, 186);
    ctx.quadraticCurveTo(128, 144, 160, 186);
    ctx.lineTo(160, 244);
    ctx.closePath();
    ctx.fill();
    dCtx.fillStyle = '#202020';
    dCtx.beginPath();
    dCtx.moveTo(96, 244);
    dCtx.lineTo(96, 186);
    dCtx.quadraticCurveTo(128, 144, 160, 186);
    dCtx.lineTo(160, 244);
    dCtx.closePath();
    dCtx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(128, 96, 48, 0, Math.PI * 2);
    ctx.fill();
    const odg = dCtx.createRadialGradient(128, 92, 4, 128, 96, 48);
    odg.addColorStop(0, '#ffffff');
    odg.addColorStop(1, '#585858');
    dCtx.fillStyle = odg;
    dCtx.beginPath();
    dCtx.arc(128, 96, 48, 0, Math.PI * 2);
    dCtx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(125, 22, 6, 32);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(26, 78, 16, 166);
    ctx.fillRect(214, 78, 16, 166);
    dCtx.fillStyle = '#f2f2f2'; // forward minarets
    dCtx.fillRect(26, 78, 16, 166);
    dCtx.fillRect(214, 78, 16, 166);
  } else {
    drawBaseShadow(128, 244, 92, 14, 0.34);
    const bg = ctx.createLinearGradient(44, 24, 212, 244);
    bg.addColorStop(0, '#93c5fd');
    bg.addColorStop(0.45, '#475569');
    bg.addColorStop(1, '#1e293b');
    ctx.fillStyle = bg;
    ctx.fillRect(46, 26, 164, 218);

    const bdg = dCtx.createLinearGradient(46, 26, 210, 26);
    bdg.addColorStop(0, '#7c7c7c');
    bdg.addColorStop(0.5, '#eaeaea');
    bdg.addColorStop(1, '#7c7c7c');
    dCtx.fillStyle = bdg;
    dCtx.fillRect(46, 26, 164, 218);

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.fillStyle = (row + col) % 3 === 0 ? 'rgba(254, 240, 138, 0.72)' : 'rgba(186, 230, 253, 0.45)';
        ctx.fillRect(58 + col * 29, 38 + row * 24, 19, 14);
        dCtx.fillStyle = '#484848'; // recessed glass bays
        dCtx.fillRect(58 + col * 29, 38 + row * 24, 19, 14);
      }
    }
  }

  return { colorCanvas: cc, depthCanvas: dc };
}

function getImpostorAsset(kind: LodAssetKind): ImpostorAssetSpec {
  const existing = _assetCache.get(kind);
  if (existing) return existing;

  const { colorCanvas, depthCanvas } = paintColorAndDepthPair(kind);
  const colorTexture = new THREE.CanvasTexture(colorCanvas);
  colorTexture.colorSpace = THREE.SRGBColorSpace;
  colorTexture.needsUpdate = true;
  markShared(colorTexture);

  const depthTexture = new THREE.CanvasTexture(depthCanvas);
  depthTexture.colorSpace = THREE.NoColorSpace;
  depthTexture.needsUpdate = true;
  markShared(depthTexture);

  let width = 4.4;
  let height = 5.6;
  let depthAmplitude = 0.065;

  switch (kind) {
    case 'conifer':
      width = 4.0;
      height = 6.0;
      depthAmplitude = 0.07;
      break;
    case 'broadleaf':
      width = 4.4;
      height = 5.6;
      depthAmplitude = 0.075;
      break;
    case 'palm':
      width = 4.2;
      height = 6.2;
      depthAmplitude = 0.075;
      break;
    case 'nepaliHouse':
      width = 8.4;
      height = 6.2;
      depthAmplitude = 0.068;
      break;
    case 'stupa':
      width = 6.6;
      height = 7.4;
      depthAmplitude = 0.08;
      break;
    case 'pagoda':
      width = 7.6;
      height = 8.8;
      depthAmplitude = 0.082;
      break;
    case 'tajPavilion':
      width = 8.2;
      height = 8.4;
      depthAmplitude = 0.078;
      break;
    case 'tower':
      width = 7.2;
      height = 14.0;
      depthAmplitude = 0.055;
      break;
  }

  const spec: ImpostorAssetSpec = {
    width,
    height,
    depthAmplitude,
    colorTexture,
    depthTexture,
  };
  _assetCache.set(kind, spec);
  return spec;
}

/**
 * Creates a lightweight 2.5D depth-map parallax ShaderMaterial for Level 2 medium distance.
 * Uses 2-step iterative parallax offset + subtle self-occlusion shading so roofs, domes,
 * tree canopies, and recessed windows shift naturally with camera movement.
 */
function createDepthParallaxMaterial(spec: ImpostorAssetSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uColorMap: { value: spec.colorTexture },
      uDepthMap: { value: spec.depthTexture },
      uParallaxOffset: { value: new THREE.Vector2(0, 0) },
      uDepthStrength: { value: spec.depthAmplitude },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uColorMap;
      uniform sampler2D uDepthMap;
      uniform vec2 uParallaxOffset;
      uniform float uDepthStrength;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 viewShift = clamp(uParallaxOffset, vec2(-1.0), vec2(1.0));
        float d0 = texture2D(uDepthMap, vUv).r;
        vec2 uvMid = clamp(vUv - viewShift * (d0 - 0.45) * (uDepthStrength * 0.55), 0.0, 1.0);
        float d1 = texture2D(uDepthMap, uvMid).r;
        vec2 uvFinal = clamp(vUv - viewShift * (d1 - 0.45) * uDepthStrength, 0.0, 1.0);

        vec4 col = texture2D(uColorMap, uvFinal);
        if (col.a < 0.05) discard;

        // Subtle 2.5D depth self-occlusion & parallax edge contrast
        float ao = mix(0.86, 1.07, d1);
        float reliefContrast = 1.0 - min(0.14, abs(d1 - d0) * 1.3);
        gl_FragColor = vec4(col.rgb * ao * reliefContrast, col.a * uOpacity);
      }
    `,
  });
}

/**
 * Wraps a fully detailed Level 3 3D object with:
 * - Level 1 (Far): lightweight realistic 2D photo billboard
 * - Level 2 (Mid): true 2.5D depth-map parallax relief card (GLSL 2-step displacement)
 * - Level 3 (Close): original realistic detailed 3D model (with shadows enabled close-up)
 */
export function createProgressiveLodNode(
  kind: LodAssetKind,
  close3dObj: THREE.Object3D,
  options?: {
    allowCloseShadows?: boolean;
    baseYOffset?: number;
    impostorScale?: number;
  }
): ProgressiveLodNode {
  const asset = getImpostorAsset(kind);
  const root = new THREE.Group();
  const baseYOffset = options?.baseYOffset ?? 0;
  const impostorScale = options?.impostorScale ?? 1;

  const closeShadowMeshes: THREE.Mesh[] = [];
  if (options?.allowCloseShadows !== false) {
    close3dObj.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.castShadow) {
        closeShadowMeshes.push(obj as THREE.Mesh);
      }
    });
  }

  // Level 1: Flat realistic 2D image billboard (minimum ALU/vertex cost at far distance)
  const far2dMat = new THREE.MeshBasicMaterial({
    map: asset.colorTexture,
    transparent: true,
    opacity: 1,
    alphaTest: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const far2dMesh = new THREE.Mesh(getUnitFlatGeo(), far2dMat);
  far2dMesh.scale.set(asset.width * impostorScale, asset.height * impostorScale, 1);
  far2dMesh.position.y = baseYOffset;
  far2dMesh.renderOrder = 2;
  root.add(far2dMesh);

  // Level 2: 2.5D depth-map parallax relief card (32 tris, real foreground/background parallax!)
  const mid25dMat = createDepthParallaxMaterial(asset);
  const mid25dMesh = new THREE.Mesh(getUnitReliefGeo(), mid25dMat);
  mid25dMesh.scale.set(asset.width * impostorScale, asset.height * impostorScale, 1);
  mid25dMesh.position.y = baseYOffset;
  mid25dMesh.renderOrder = 3;
  mid25dMesh.visible = false;
  root.add(mid25dMesh);

  // Level 3: Full detailed realistic 3D model
  close3dObj.visible = false;
  root.add(close3dObj);

  const worldRadius = Math.max(asset.width, asset.height) * 0.72 * impostorScale;

  return {
    root,
    kind,
    far2dMesh,
    far2dMat,
    mid25dMesh,
    mid25dMat,
    close3dObj,
    closeShadowMeshes,
    worldRadius,
    baseYOffset,
    lastLevel: 'far2d',
  };
}

/**
 * Updates visibility, smooth 2D -> 2.5D -> 3D crossfade opacity, depth-map camera parallax vectors,
 * Y-axis billboard alignment, frustum + distance occlusion culling, and close-range shadow toggling.
 */
export function updateProgressiveLodNodes(
  nodes: ProgressiveLodNode[],
  camera: THREE.Camera,
  frustum: THREE.Frustum,
  qualityController: AdaptiveQualityController,
  shadowsEnabledGlobally: boolean,
  statsOut?: LodFrameStats
): void {
  const qualityScale = qualityController.getThresholdScale();
  const camX = camera.position.x;
  const camY = camera.position.y;
  const camZ = camera.position.z;

  let visible = 0;
  let culled = 0;
  let far2d = 0;
  let mid25d = 0;
  let close3d = 0;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    node.root.getWorldPosition(_tmpWorldPos);

    // Quick frustum cull check
    _tmpSphere.center.set(_tmpWorldPos.x, _tmpWorldPos.y + node.worldRadius * 0.45, _tmpWorldPos.z);
    _tmpSphere.radius = node.worldRadius + 1.5;
    if (!frustum.intersectsSphere(_tmpSphere)) {
      node.root.visible = false;
      culled++;
      continue;
    }

    const dx = camX - _tmpWorldPos.x;
    const dy = camY - (_tmpWorldPos.y + node.worldRadius * 0.35);
    const dz = camZ - _tmpWorldPos.z;
    const dist = Math.hypot(dx, dz);

    const state = computeLodBlendState(
      dist,
      DEFAULT_LOD_THRESHOLDS[node.kind],
      qualityScale,
      shadowsEnabledGlobally
    );

    if (state.culledByDistance) {
      node.root.visible = false;
      culled++;
      continue;
    }

    node.root.visible = true;
    visible++;
    node.lastLevel = state.level;

    if (state.level === 'far2d') far2d++;
    else if (state.level === 'mid25d') mid25d++;
    else close3d++;

    const parentRotY = node.root.rotation.y;
    const faceYaw = Math.atan2(dx, dz) - parentRotY;

    // Level 1: 2D Photo Billboard
    node.far2dMesh.visible = state.showFar2d;
    if (state.showFar2d) {
      node.far2dMat.opacity = state.far2dOpacity;
      node.far2dMesh.rotation.y = faceYaw;
    }

    // Level 2: 2.5D Depth-Map Parallax Card
    node.mid25dMesh.visible = state.showMid25d;
    if (state.showMid25d) {
      node.mid25dMesh.rotation.y = faceYaw;
      const spec = getImpostorAsset(node.kind);
      // Camera lateral + vertical angle drives convincing foreground/background parallax relief!
      const parallaxX = THREE.MathUtils.clamp((dx / Math.max(10, dist)) * 1.4, -1, 1);
      const parallaxY = THREE.MathUtils.clamp((dy / Math.max(10, dist)) * 0.9, -0.7, 0.7);
      node.mid25dMat.uniforms.uParallaxOffset.value.set(parallaxX, parallaxY);
      node.mid25dMat.uniforms.uDepthStrength.value = spec.depthAmplitude * state.depthStrength;
      node.mid25dMat.uniforms.uOpacity.value = state.mid25dOpacity;
    }

    // Level 3: Full Realistic 3D Object
    node.close3dObj.visible = state.showClose3d;
    if (state.showClose3d && node.closeShadowMeshes.length > 0) {
      const cast = state.enableCloseShadows;
      for (let s = 0; s < node.closeShadowMeshes.length; s++) {
        node.closeShadowMeshes[s].castShadow = cast;
      }
    }
  }

  if (statsOut) {
    statsOut.total = nodes.length;
    statsOut.visible = visible;
    statsOut.culled = culled;
    statsOut.far2d = far2d;
    statsOut.mid25d = mid25d;
    statsOut.close3d = close3d;
    statsOut.tier = qualityController.getTier();
    statsOut.thresholdScale = qualityScale;
  }
}
