import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ProceduralTextureSet } from './textures';
import type { CharacterId, TubeId } from './types';

function markShared<T extends THREE.BufferGeometry | THREE.Material>(obj: T): T {
  obj.userData.shared = true;
  return obj;
}

function mergeStaticGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = geos.map((src) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    src.dispose();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  for (let i = 0; i < normalized.length; i++) {
    normalized[i].dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge static geometries');
  }
  return markShared(merged);
}

const _sharedCacheResetters: Array<() => void> = [];

export function invalidateModelTextureCaches(): void {
  for (let i = 0; i < _sharedCacheResetters.length; i++) {
    _sharedCacheResetters[i]();
  }
}

function markTreeShared(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.geometry) markShared(mesh.geometry);
      if (Array.isArray(mesh.material)) {
        for (let i = 0; i < mesh.material.length; i++) markShared(mesh.material[i]);
      } else if (mesh.material) {
        markShared(mesh.material);
      }
    }
  });
}

export interface RabbitSledRig {
  root: THREE.Group;
  sledGroup: THREE.Group;
  rabbitGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  eyes: THREE.Group[];
  scarfTail: THREE.Mesh;
  tailMesh: THREE.Group;
  rocketPack: THREE.Group;
  rocketFlames: THREE.Mesh[];
  rocketRings: THREE.Mesh[];
  rocketGlows: THREE.Mesh[];
  shieldBubble: THREE.Group;
  magnetAura: THREE.Group;
  gliderWings: THREE.Group;
  gliderLeftWing: THREE.Group;
  gliderRightWing: THREE.Group;
  overdriveAura: THREE.Group;
  bodyMaterials: THREE.MeshStandardMaterial[];
}

const _tubeTexCache = new Map<string, THREE.CanvasTexture>();
_sharedCacheResetters.push(() => {
  _tubeTexCache.forEach((tex) => tex.dispose());
  _tubeTexCache.clear();
});

interface BoostDetailTextures {
  rocketHullMap: THREE.CanvasTexture;
  rocketHullBump: THREE.CanvasTexture;
  goldenFeatherMap: THREE.CanvasTexture;
  goldenFeatherBump: THREE.CanvasTexture;
}
let _boostDetailTexCache: BoostDetailTextures | null = null;
_sharedCacheResetters.push(() => {
  if (_boostDetailTexCache) {
    _boostDetailTexCache.rocketHullMap.dispose();
    _boostDetailTexCache.rocketHullBump.dispose();
    _boostDetailTexCache.goldenFeatherMap.dispose();
    _boostDetailTexCache.goldenFeatherBump.dispose();
    _boostDetailTexCache = null;
  }
});

function getBoostDetailTextures(): BoostDetailTextures | null {
  if (_boostDetailTexCache) return _boostDetailTexCache;
  if (typeof document === 'undefined') return null;

  // 1. Brushed aerospace crimson hull with rivets, panel seams & gold/slate hazard chevrons
  const rc = document.createElement('canvas');
  rc.width = 256;
  rc.height = 256;
  const rctx = rc.getContext('2d')!;
  const rg = rctx.createLinearGradient(0, 0, 256, 0);
  rg.addColorStop(0, '#991b1b');
  rg.addColorStop(0.28, '#dc2626');
  rg.addColorStop(0.5, '#f04444');
  rg.addColorStop(0.75, '#dc2626');
  rg.addColorStop(1, '#7f1d1d');
  rctx.fillStyle = rg;
  rctx.fillRect(0, 0, 256, 256);

  // Subtle brushed metal micro-streaks
  for (let i = 0; i < 110; i++) {
    rctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    rctx.fillRect((i * 23) % 256, (i * 47) % 256, 2 + (i % 3), 26 + (i % 34));
  }

  // Gold & charcoal caution chevron stripe near nozzle end
  rctx.save();
  rctx.beginPath();
  rctx.rect(0, 190, 256, 28);
  rctx.clip();
  rctx.fillStyle = '#0f172a';
  rctx.fillRect(0, 190, 256, 28);
  rctx.fillStyle = '#facc15';
  for (let x = -32; x < 288; x += 32) {
    rctx.beginPath();
    rctx.moveTo(x, 218);
    rctx.lineTo(x + 16, 218);
    rctx.lineTo(x + 30, 190);
    rctx.lineTo(x + 14, 190);
    rctx.closePath();
    rctx.fill();
  }
  rctx.restore();

  // Crisp aerospace racing band + vertical panel seams
  rctx.fillStyle = '#fef3c7';
  rctx.fillRect(0, 56, 256, 8);
  rctx.fillStyle = '#0f172a';
  rctx.fillRect(0, 64, 256, 3);
  rctx.fillRect(0, 140, 256, 3);
  for (const sx of [64, 128, 192]) {
    rctx.fillStyle = 'rgba(15,23,42,0.55)';
    rctx.fillRect(sx, 0, 2, 256);
    rctx.fillStyle = 'rgba(255,255,255,0.22)';
    rctx.fillRect(sx + 2, 0, 1, 256);
  }

  // Rivets along seams
  const rbc = document.createElement('canvas');
  rbc.width = 256;
  rbc.height = 256;
  const rbctx = rbc.getContext('2d')!;
  rbctx.fillStyle = '#808080';
  rbctx.fillRect(0, 0, 256, 256);
  rbctx.fillStyle = '#383838';
  rbctx.fillRect(0, 64, 256, 3);
  rbctx.fillRect(0, 140, 256, 3);
  for (const sx of [64, 128, 192]) {
    rbctx.fillRect(sx, 0, 2, 256);
  }
  for (let ry = 18; ry < 248; ry += 28) {
    for (const sx of [10, 56, 72, 120, 136, 184, 200, 246]) {
      rctx.fillStyle = '#7f1d1d';
      rctx.beginPath();
      rctx.arc(sx, ry, 2.5, 0, Math.PI * 2);
      rctx.fill();
      rctx.fillStyle = 'rgba(255,240,210,0.65)';
      rctx.beginPath();
      rctx.arc(sx - 0.8, ry - 0.8, 1.0, 0, Math.PI * 2);
      rctx.fill();

      rbctx.fillStyle = '#e5e5e5';
      rbctx.beginPath();
      rbctx.arc(sx, ry, 2.6, 0, Math.PI * 2);
      rbctx.fill();
    }
  }

  const rocketHullMap = new THREE.CanvasTexture(rc);
  rocketHullMap.colorSpace = THREE.SRGBColorSpace;
  rocketHullMap.wrapS = THREE.RepeatWrapping;
  rocketHullMap.wrapT = THREE.RepeatWrapping;

  const rocketHullBump = new THREE.CanvasTexture(rbc);
  rocketHullBump.wrapS = THREE.RepeatWrapping;
  rocketHullBump.wrapT = THREE.RepeatWrapping;

  // 2. Shimmering golden-ivory feather vein texture + bump map
  const fc = document.createElement('canvas');
  fc.width = 256;
  fc.height = 128;
  const fctx = fc.getContext('2d')!;
  const fbc = document.createElement('canvas');
  fbc.width = 256;
  fbc.height = 128;
  const fbctx = fbc.getContext('2d')!;

  const fg = fctx.createLinearGradient(0, 0, 256, 0);
  fg.addColorStop(0, '#b45309');
  fg.addColorStop(0.24, '#f59e0b');
  fg.addColorStop(0.55, '#fde68a');
  fg.addColorStop(0.84, '#fffbeb');
  fg.addColorStop(1, '#fef08a');
  fctx.fillStyle = fg;
  fctx.fillRect(0, 0, 256, 128);

  fbctx.fillStyle = '#707070';
  fbctx.fillRect(0, 0, 256, 128);

  // Diagonal feather barbules radiating from central rachis
  for (let x = 4; x < 252; x += 5) {
    fctx.strokeStyle = x % 10 === 0 ? 'rgba(180,83,9,0.28)' : 'rgba(255,255,255,0.42)';
    fctx.lineWidth = 1.6;
    fctx.beginPath();
    fctx.moveTo(x, 64);
    fctx.lineTo(x + 22, 8);
    fctx.moveTo(x, 64);
    fctx.lineTo(x + 22, 120);
    fctx.stroke();

    fbctx.strokeStyle = x % 10 === 0 ? '#505050' : '#c8c8c8';
    fbctx.lineWidth = 1.5;
    fbctx.beginPath();
    fbctx.moveTo(x, 64);
    fbctx.lineTo(x + 22, 8);
    fbctx.moveTo(x, 64);
    fbctx.lineTo(x + 22, 120);
    fbctx.stroke();
  }

  // Luminous golden central rachis quill
  const qg = fctx.createLinearGradient(0, 60, 0, 68);
  qg.addColorStop(0, '#92400e');
  qg.addColorStop(0.5, '#fffbeb');
  qg.addColorStop(1, '#b45309');
  fctx.fillStyle = qg;
  fctx.fillRect(0, 61, 248, 6);
  fbctx.fillStyle = '#ffffff';
  fbctx.fillRect(0, 61, 248, 6);

  const goldenFeatherMap = new THREE.CanvasTexture(fc);
  goldenFeatherMap.colorSpace = THREE.SRGBColorSpace;
  const goldenFeatherBump = new THREE.CanvasTexture(fbc);

  _boostDetailTexCache = {
    rocketHullMap,
    rocketHullBump,
    goldenFeatherMap,
    goldenFeatherBump,
  };
  return _boostDetailTexCache;
}

function getTubePatternTex(tubeId: TubeId): THREE.CanvasTexture | null {
  if (tubeId === 'classic') return null;
  const cached = _tubeTexCache.get(tubeId);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (tubeId === 'lotus') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fdf2f8');
    g.addColorStop(0.28, '#f9a8d4');
    g.addColorStop(0.62, '#ec4899');
    g.addColorStop(1, '#9d174d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Shaded overlapping lotus petals with golden veins
    for (let layer = 0; layer < 2; layer++) {
      const count = 12;
      const offset = layer === 0 ? 0 : w / (count * 2);
      const yBase = layer === 0 ? h * 0.96 : h * 0.68;
      const peak = layer === 0 ? h * 0.14 : h * 0.08;
      for (let i = 0; i < count; i++) {
        const x = (i / count) * w + offset;
        const pw = w / count;
        const pg = ctx.createLinearGradient(x, peak, x, yBase);
        pg.addColorStop(0, layer === 0 ? '#fce7f3' : '#fff1f2');
        pg.addColorStop(0.55, layer === 0 ? '#f472b6' : '#f9a8d4');
        pg.addColorStop(1, layer === 0 ? '#be185d' : '#db2777');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(x - pw * 0.06, yBase);
        ctx.quadraticCurveTo(x + pw * 0.5, peak, x + pw * 1.06, yBase);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = layer === 0 ? 2.4 : 1.6;
        ctx.stroke();
        // Delicate central vein
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + pw * 0.5, yBase - 8);
        ctx.lineTo(x + pw * 0.5, peak + 28);
        ctx.stroke();
      }
    }
    // Golden dew dots along petal crowns
    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      ctx.arc((i + 0.5) * (w / 24), h * 0.16 + (i % 2) * 14, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tubeId === 'tiger') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fed7aa');
    g.addColorStop(0.24, '#fb923c');
    g.addColorStop(0.66, '#f97316');
    g.addColorStop(1, '#9a3412');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Subtle directional fur grain strokes
    ctx.strokeStyle = 'rgba(255,237,213,0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 180; i++) {
      const fx = (i * 37) % w;
      const fy = (i * 29) % h;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + 10, fy + 4);
      ctx.stroke();
    }
    // Layered organic Bengal stripes with warm dark outlines
    for (let i = 0; i < 14; i++) {
      const x = (i / 14) * w;
      const width = 10 + (i % 3) * 4;
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + 18, h * 0.28, x - 6, h * 0.52);
      ctx.quadraticCurveTo(x + 12, h * 0.78, x + 2, h);
      ctx.lineTo(x + width + 4, h);
      ctx.quadraticCurveTo(x + width + 18, h * 0.72, x + width - 4, h * 0.48);
      ctx.quadraticCurveTo(x + width + 22, h * 0.22, x + width, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Cream underbelly accent strip along seam
    const bellyGrad = ctx.createLinearGradient(0, h * 0.82, 0, h);
    bellyGrad.addColorStop(0, 'rgba(255,247,237,0)');
    bellyGrad.addColorStop(1, 'rgba(255,247,237,0.45)');
    ctx.fillStyle = bellyGrad;
    ctx.fillRect(0, h * 0.82, w, h * 0.18);
  } else if (tubeId === 'rainbow') {
    // Golden baked dough base
    const dough = ctx.createLinearGradient(0, h * 0.55, 0, h);
    dough.addColorStop(0, '#fcd34d');
    dough.addColorStop(0.5, '#f59e0b');
    dough.addColorStop(1, '#b45309');
    ctx.fillStyle = dough;
    ctx.fillRect(0, 0, w, h);
    // Pale golden equatorial fried donut line
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, h * 0.76, w, 12);
    // Rainbow drip glaze shadow
    ctx.fillStyle = 'rgba(131,24,67,0.35)';
    ctx.fillRect(0, 0, w, h * 0.62);
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * w + 16;
      const r = 14 + (i % 4) * 5;
      ctx.beginPath();
      ctx.arc(x, h * 0.62 + 5, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Vibrant pink-magenta glossy frosting top with scalloped drips
    const frost = ctx.createLinearGradient(0, 0, w, h * 0.6);
    frost.addColorStop(0, '#f472b6');
    frost.addColorStop(0.35, '#fb7185');
    frost.addColorStop(0.7, '#e879f9');
    frost.addColorStop(1, '#f472b6');
    ctx.fillStyle = frost;
    ctx.fillRect(0, 0, w, h * 0.6);
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * w + 16;
      const r = 13 + (i % 4) * 5;
      ctx.beginPath();
      ctx.arc(x, h * 0.6, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glossy specular sheen band
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, h * 0.14, w, 14);
    // Dense multi-color sprinkles with subtle dark drop shadows
    const colors = ['#38bdf8', '#fde047', '#4ade80', '#ffffff', '#a78bfa', '#fb7185', '#fb923c'];
    for (let i = 0; i < 96; i++) {
      const sx = ((i * 73 + 19) % w);
      const sy = ((i * 41 + 7) % Math.floor(h * 0.5)) + 10;
      const rot = (i * 1.17) % Math.PI;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.roundRect(-7, -1.5, 16, 6, 3);
      ctx.fill();
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.roundRect(-8, -3, 16, 6, 3);
      ctx.fill();
      ctx.restore();
    }
  } else if (tubeId === 'glacier') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ecfeff');
    g.addColorStop(0.28, '#67e8f9');
    g.addColorStop(0.58, '#0ea5e9');
    g.addColorStop(0.84, '#0369a1');
    g.addColorStop(1, '#082f49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Aurora shimmer bands across upper crystal skin
    const aurora = ctx.createLinearGradient(0, h * 0.1, w, h * 0.35);
    aurora.addColorStop(0, 'rgba(103,232,249,0)');
    aurora.addColorStop(0.35, 'rgba(167,243,208,0.48)');
    aurora.addColorStop(0.68, 'rgba(224,242,254,0.52)');
    aurora.addColorStop(1, 'rgba(103,232,249,0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, h * 0.08, w, h * 0.28);
    // Faceted low-poly sapphire crystal planes
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * w;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(8,47,73,0.22)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 36, h * 0.44);
      ctx.lineTo(x + 12, h);
      ctx.lineTo(x - 16, h * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,249,255,0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Delicate crystalline frost cracks & snowflakes
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 10; i++) {
      const cx = (i * 53 + 22) % w;
      const cy = (i * 37 + 30) % (h - 40);
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * 9, cy + Math.sin(ang) * 9);
        ctx.stroke();
      }
    }
  } else if (tubeId === 'dragon') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.28, '#facc15');
    g.addColorStop(0.62, '#ca8a04');
    g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Shaded overlapping royal gold & crimson dragon scales
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 15; c++) {
        const cx = c * 38 + (r % 2) * 19;
        const cy = r * 38;
        const sg = ctx.createRadialGradient(cx, cy - 8, 2, cx, cy, 24);
        sg.addColorStop(0, r < 3 ? '#fef08a' : r < 5 ? '#f59e0b' : '#ef4444');
        sg.addColorStop(0.68, r < 4 ? '#b45309' : '#991b1b');
        sg.addColorStop(1, '#450a0a');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(cx, cy, 21, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, 21, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
      }
    }
    // Glowing ember rim border along bottom seam
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, h - 14, w, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, h - 8, w, 4);
  } else if (tubeId === 'racing') {
    ctx.fillStyle = '#090f1a';
    ctx.fillRect(0, 0, w, h);
    // Diagonal 3K carbon-fiber twill weave
    for (let y = 0; y < h; y += 12) {
      for (let x = 0; x < w; x += 12) {
        const diag = Math.floor((x + y) / 12) % 3;
        ctx.fillStyle = diag === 0 ? '#1e293b' : diag === 1 ? '#0f172a' : '#334155';
        ctx.fillRect(x, y, 10, 6);
      }
    }
    // Crisp checkered racing sash flanked by electric red & white pinstripes
    const bandY = h * 0.34;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, bandY - 18, w, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, bandY - 5, w, 4);
    for (let i = 0; i < 32; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? '#f8fafc' : '#020617';
        ctx.fillRect(i * 16, bandY + j * 16, 16, 16);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, bandY + 33, w, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, bandY + 38, w, 12);
    // Dual racing side roundels stamped "01"
    [w * 0.25, w * 0.75].forEach((rx) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(rx, h * 0.74, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('01', rx, h * 0.75);
    });
  } else if (tubeId === 'galaxy') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#020617');
    g.addColorStop(0.26, '#3b0764');
    g.addColorStop(0.55, '#0e7490');
    g.addColorStop(0.8, '#4c1d95');
    g.addColorStop(1, '#09090b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Flowing nebula clouds (violet, magenta, cyan, gold dust)
    const nebulaColors = [
      'rgba(232,121,249,0.58)',
      'rgba(56,189,248,0.54)',
      'rgba(129,140,248,0.5)',
      'rgba(251,191,36,0.28)',
    ];
    for (let i = 0; i < 14; i++) {
      const nx = (i * 59 + 20) % w;
      const ny = (i * 43 + 18) % h;
      const r = 46 + (i % 3) * 18;
      const rg = ctx.createRadialGradient(nx, ny, 4, nx, ny, r);
      rg.addColorStop(0, nebulaColors[i % nebulaColors.length]);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(nx, ny, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Luminous cosmic dust ribbon across center
    const ribbon = ctx.createLinearGradient(0, h * 0.35, w, h * 0.65);
    ribbon.addColorStop(0, 'rgba(34,211,238,0)');
    ribbon.addColorStop(0.3, 'rgba(240,171,252,0.45)');
    ribbon.addColorStop(0.65, 'rgba(103,232,249,0.5)');
    ribbon.addColorStop(1, 'rgba(240,171,252,0)');
    ctx.fillStyle = ribbon;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.38);
    ctx.bezierCurveTo(w * 0.33, h * 0.12, w * 0.66, h * 0.72, w, h * 0.4);
    ctx.lineTo(w, h * 0.56);
    ctx.bezierCurveTo(w * 0.66, h * 0.88, w * 0.33, h * 0.28, 0, h * 0.54);
    ctx.closePath();
    ctx.fill();
    // Crisp starfield + 4-point sparkles
    for (let i = 0; i < 150; i++) {
      const sx = (i * 89 + 17) % w;
      const sy = (i * 53 + 11) % h;
      const sr = i % 11 === 0 ? 2.6 : i % 5 === 0 ? 1.8 : 1.1;
      ctx.fillStyle = i % 6 === 0 ? '#67e8f9' : i % 9 === 0 ? '#f0abfc' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      if (i % 19 === 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy);
        ctx.lineTo(sx + 6, sy);
        ctx.moveTo(sx, sy - 6);
        ctx.lineTo(sx, sy + 6);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _tubeTexCache.set(tubeId, tex);
  return tex;
}

export function createRabbitSledRig(textures: ProceduralTextureSet): RabbitSledRig {
  return createCuteHeroRig(textures, 'rabbit', 'classic');
}

export function createCuteHeroRig(
  textures: ProceduralTextureSet,
  characterId: CharacterId = 'rabbit',
  tubeId: TubeId = 'classic'
): RabbitSledRig {
  const root = new THREE.Group();
  const sledGroup = new THREE.Group();
  const rabbitGroup = new THREE.Group();
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];

  // 1. Heavy-Duty Expedition Inflatable Tub Sled (12 Air-Chamber Lobes, Welds, Patches, Grommets, Draped Rope & Custom Shop Tube Themes!)
  const charSledThemeMap: Record<CharacterId, { rim: number; seat: number; pad: number; stripe: number }> = {
    rabbit: { rim: 0xffffff, seat: 0x0b3957, pad: 0x0e4769, stripe: 0xef4444 },
    mouse: { rim: 0xf59e0b, seat: 0x78350f, pad: 0xb45309, stripe: 0xfef08a },
    cat: { rim: 0x14b8a6, seat: 0x115e59, pad: 0x0f766e, stripe: 0xfde047 },
    penguin: { rim: 0xef4444, seat: 0x1e293b, pad: 0x991b1b, stripe: 0xe0f2fe },
    dog: { rim: 0x2563eb, seat: 0x1e3a8a, pad: 0x1d4ed8, stripe: 0xfacc15 },
    cow: { rim: 0xec4899, seat: 0x831843, pad: 0x9d174d, stripe: 0xfff1f2 },
    red_panda: { rim: 0x16a34a, seat: 0x14532d, pad: 0x15803d, stripe: 0xfbbf24 },
  };
  const customTubeThemeMap: Record<
    Exclude<TubeId, 'classic'>,
    {
      rim: number;
      seat: number;
      pad: number;
      stripe: number;
      handle: number;
      rope: number;
      patch: number;
      metal: number;
      emissive?: number;
      emissiveIntensity?: number;
      metalness?: number;
      roughness?: number;
    }
  > = {
    lotus: {
      rim: 0xffffff,
      seat: 0x831843,
      pad: 0xf9a8d4,
      stripe: 0xfde047,
      handle: 0xfbbf24,
      rope: 0xfce7f3,
      patch: 0x9d174d,
      metal: 0xfde047,
      roughness: 0.19,
    },
    tiger: {
      rim: 0xffffff,
      seat: 0x431407,
      pad: 0xc2410c,
      stripe: 0x18181b,
      handle: 0x18181b,
      rope: 0xfdba74,
      patch: 0x27272a,
      metal: 0xfbbf24,
      roughness: 0.34,
    },
    rainbow: {
      rim: 0xffffff,
      seat: 0x78350f,
      pad: 0xf472b6,
      stripe: 0x38bdf8,
      handle: 0x38bdf8,
      rope: 0xfef08a,
      patch: 0xdb2777,
      metal: 0xf472b6,
      roughness: 0.14,
    },
    glacier: {
      rim: 0xffffff,
      seat: 0x0c4a6e,
      pad: 0x0284c7,
      stripe: 0xe0f2fe,
      handle: 0x67e8f9,
      rope: 0xe0f2fe,
      patch: 0x075985,
      metal: 0xe2e8f0,
      emissive: 0x0891b2,
      emissiveIntensity: 0.28,
      metalness: 0.32,
      roughness: 0.1,
    },
    dragon: {
      rim: 0xffffff,
      seat: 0x450a0a,
      pad: 0x991b1b,
      stripe: 0xfacc15,
      handle: 0xdc2626,
      rope: 0xfde047,
      patch: 0x7f1d1d,
      metal: 0xfacc15,
      emissive: 0x92400e,
      emissiveIntensity: 0.22,
      metalness: 0.68,
      roughness: 0.16,
    },
    racing: {
      rim: 0xffffff,
      seat: 0x090f1a,
      pad: 0xb91c1c,
      stripe: 0xef4444,
      handle: 0xef4444,
      rope: 0x94a3b8,
      patch: 0x020617,
      metal: 0xe2e8f0,
      metalness: 0.48,
      roughness: 0.18,
    },
    galaxy: {
      rim: 0xffffff,
      seat: 0x1e1b4b,
      pad: 0x4c1d95,
      stripe: 0x22d3ee,
      handle: 0xf0abfc,
      rope: 0x67e8f9,
      patch: 0x312e81,
      metal: 0xa5f3fc,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.4,
      metalness: 0.38,
      roughness: 0.14,
    },
  };
  const sledTheme = tubeId === 'classic' ? charSledThemeMap[characterId] : customTubeThemeMap[tubeId];
  const customTubeTex = getTubePatternTex(tubeId);
  const customMeta = tubeId !== 'classic' ? customTubeThemeMap[tubeId] : null;

  const sledRimMat = new THREE.MeshPhysicalMaterial({
    map: customTubeTex ?? (characterId === 'rabbit' ? textures.tubMap : null),
    normalMap: textures.tubNormal,
    normalScale: new THREE.Vector2(0.88, 0.88),
    color: customTubeTex ? 0xffffff : sledTheme.rim,
    emissive: customMeta?.emissive ?? 0x000000,
    emissiveIntensity: customMeta?.emissiveIntensity ?? 0,
    roughness: customMeta?.roughness ?? 0.2,
    metalness: customMeta?.metalness ?? 0.05,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  const sledSeatMat = new THREE.MeshStandardMaterial({
    color: sledTheme.seat,
    normalMap: textures.tubNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.74,
    metalness: 0.06,
  });
  const rubberTrimMat = new THREE.MeshStandardMaterial({
    color: tubeId === 'dragon' ? 0x450a0a : tubeId === 'glacier' ? 0x082f49 : tubeId === 'galaxy' ? 0x1e1b4b : 0x0f172a,
    normalMap: textures.tubNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.56,
    metalness: 0.12,
  });
  const patchMat = new THREE.MeshStandardMaterial({
    color: customMeta?.patch ?? 0x1e293b,
    roughness: 0.65,
    metalness: 0.1,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: customMeta?.metal ?? 0xd97706,
    roughness: 0.24,
    metalness: 0.86,
  });
  const steelRingMat = new THREE.MeshStandardMaterial({
    color: customMeta?.metal ?? 0xcbd5e1,
    roughness: 0.2,
    metalness: 0.88,
  });
  const handleMat = new THREE.MeshPhysicalMaterial({
    color: customMeta?.handle ?? 0xf59e0b,
    roughness: 0.28,
    metalness: 0.16,
    clearcoat: 0.45,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    map: textures.ropeMap,
    normalMap: textures.ropeNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: customMeta?.rope ?? 0xffffff,
    roughness: 0.82,
  });
  const dropletMat = new THREE.MeshPhysicalMaterial({
    color: tubeId === 'galaxy' ? 0xf5d0fe : 0xe0f2fe,
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });

  // Deform TorusGeometry slightly along 12 radial panel weld seams so chambers puff organically
  const rimGeo = new THREE.TorusGeometry(0.72, 0.216, 24, 56);
  const rimPos = rimGeo.attributes.position;
  for (let i = 0; i < rimPos.count; i++) {
    const vx = rimPos.getX(i);
    const vy = rimPos.getY(i);
    const vz = rimPos.getZ(i);
    const theta = Math.atan2(vy, vx);
    const radialDist = Math.hypot(vx, vy);
    const cosPhi = (radialDist - 0.72) / 0.216;
    const sinPhi = vz / 0.216;
    // 12 chambers around circumference: dip smoothly at seams, puff cleanly between seams
    const chamberWave = Math.pow(Math.abs(Math.sin(theta * 6)), 0.45);
    const puff = -0.011 + chamberWave * 0.016;
    const nx = Math.cos(theta) * cosPhi;
    const ny = Math.sin(theta) * cosPhi;
    const nz = sinPhi;
    rimPos.setXYZ(i, vx + nx * puff, vy + ny * puff, vz + nz * puff);
  }
  rimGeo.computeVertexNormals();

  const rimMesh = new THREE.Mesh(rimGeo, sledRimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = 0.216;
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  sledGroup.add(rimMesh);

  // Accent crown trim ring on custom shop tubes or non-rabbit classic sleds
  if (tubeId !== 'classic' || characterId !== 'rabbit') {
    const stripeMat = new THREE.MeshPhysicalMaterial({
      color: sledTheme.stripe,
      emissive: tubeId === 'galaxy' || tubeId === 'glacier' ? sledTheme.stripe : tubeId === 'dragon' ? 0xf59e0b : 0x000000,
      emissiveIntensity: tubeId === 'galaxy' ? 0.65 : tubeId === 'glacier' ? 0.45 : tubeId === 'dragon' ? 0.25 : 0,
      roughness: 0.18,
      metalness: tubeId === 'dragon' ? 0.8 : tubeId === 'racing' ? 0.4 : 0.18,
      clearcoat: 0.9,
    });
    const topStripe = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.036, 10, 56), stripeMat);
    topStripe.rotation.x = Math.PI / 2;
    topStripe.scale.set(1, 1, 0.28);
    topStripe.position.y = 0.432;
    sledGroup.add(topStripe);
  }

  // Unique Ultra-Detailed 3D Signature Attachments per Shop Tube Design! (Strict zero transmission)
  if (tubeId === 'classic') {
    // Dual wave bumper ribs + brass expedition compass medallion on nose
    const ribMat = new THREE.MeshPhysicalMaterial({
      color: sledTheme.stripe,
      roughness: 0.25,
      clearcoat: 0.65,
    });
    [-0.14, 0.14].forEach((offset) => {
      const sideRib = new THREE.Mesh(new THREE.TorusGeometry(0.938, 0.016, 8, 48, Math.PI * 0.52), ribMat);
      sideRib.rotation.x = Math.PI / 2;
      sideRib.rotation.z = offset > 0 ? Math.PI * 0.74 : -Math.PI * 0.26;
      sideRib.position.y = 0.295;
      sledGroup.add(sideRib);
    });
    const compassGroup = new THREE.Group();
    compassGroup.position.set(0, 0.435, -0.72);
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.028, 18), brassMat);
    compassGroup.add(bezel);
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.032, 18),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
    );
    compassGroup.add(dial);
    const needle = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.095, 4),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })
    );
    needle.rotation.x = -Math.PI / 2;
    needle.position.set(0, 0.022, -0.015);
    compassGroup.add(needle);
    sledGroup.add(compassGroup);
  } else if (tubeId === 'lotus') {
    const outerPetalMat = new THREE.MeshPhysicalMaterial({
      color: 0xec4899,
      roughness: 0.22,
      clearcoat: 0.72,
    });
    const innerPetalMat = new THREE.MeshPhysicalMaterial({
      color: 0xfce7f3,
      roughness: 0.24,
      clearcoat: 0.65,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.25, metalness: 0.75 });
    const lilyMat = new THREE.MeshPhysicalMaterial({ color: 0x15803d, roughness: 0.38, clearcoat: 0.35 });

    // Sculpted jade lily-pad skirt underneath floating tube
    const lilyPad = new THREE.Mesh(new THREE.CylinderGeometry(1.09, 1.04, 0.032, 24, 1, false, 0.14, Math.PI * 1.9), lilyMat);
    lilyPad.position.y = 0.065;
    sledGroup.add(lilyPad);
    // Double-layered 12-petal sculpted lotus crown (6 outer + 6 inner rotated)
    for (let p = 0; p < 12; p++) {
      const isOuter = p < 6;
      const ang = ((p % 6) / 6) * Math.PI * 2 + (isOuter ? 0 : Math.PI / 6);
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(isOuter ? 0.24 : 0.18, 12, 10),
        isOuter ? outerPetalMat : innerPetalMat
      );
      petal.scale.set(isOuter ? 0.68 : 0.58, 0.2, isOuter ? 1.48 : 1.18);
      const rad = isOuter ? 0.99 : 0.91;
      petal.position.set(Math.cos(ang) * rad, isOuter ? 0.22 : 0.33, Math.sin(ang) * rad);
      petal.rotation.y = -ang + Math.PI / 2;
      petal.rotation.x = isOuter ? -0.2 : -0.52;
      sledGroup.add(petal);
    }
    // Golden stamen beads ringing the inner cockpit rim
    for (let s = 0; s < 14; s++) {
      const ang = (s / 14) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), goldMat);
      bead.position.set(Math.cos(ang) * 0.52, 0.435, Math.sin(ang) * 0.52);
      sledGroup.add(bead);
    }
  } else if (tubeId === 'tiger') {
    const furOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.48 });
    const furDarkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.58 });
    const furCreamMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.5 });

    // Rounded dual-tone tiger ears with inner tufts
    [-0.4, 0.4].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), furOrangeMat);
      ear.scale.set(1.0, 1.05, 0.52);
      ear.position.set(ex, 0.47, -0.78);
      ear.rotation.x = -0.22;
      ear.rotation.z = ex > 0 ? -0.22 : 0.22;
      sledGroup.add(ear);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), furCreamMat);
      inner.scale.set(0.95, 0.95, 0.42);
      inner.position.set(ex, 0.47, -0.825);
      sledGroup.add(inner);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.026, 8, 14, Math.PI), furDarkMat);
      rim.position.set(ex, 0.48, -0.78);
      rim.rotation.z = ex > 0 ? -0.22 : 0.22;
      sledGroup.add(rim);
    });
    // Front sculpted snout bumper + dark nose + twin side whisker bars
    [-0.12, 0.12].forEach((sx) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), furCreamMat);
      cheek.scale.set(1.1, 0.72, 0.7);
      cheek.position.set(sx, 0.25, -0.94);
      sledGroup.add(cheek);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.28 }));
    nose.scale.set(1.15, 0.78, 0.75);
    nose.position.set(0, 0.305, -0.985);
    sledGroup.add(nose);
    [-1, 1].forEach((side) => {
      [-0.03, 0.035].forEach((wy, idx) => {
        const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.28, 6), furDarkMat);
        whisker.rotation.z = Math.PI / 2 + side * (idx === 0 ? 0.12 : -0.1);
        whisker.position.set(side * 0.24, 0.25 + wy, -0.94);
        sledGroup.add(whisker);
      });
    });
    // Curled black-tipped tiger tail at rear
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.26, 0.9),
      new THREE.Vector3(0.08, 0.36, 1.12),
      new THREE.Vector3(0.24, 0.56, 1.2),
      new THREE.Vector3(0.18, 0.7, 1.06),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, 0.056, 8, false), furOrangeMat);
    sledGroup.add(tail);
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), furDarkMat);
    tailTip.position.set(0.18, 0.7, 1.06);
    sledGroup.add(tailTip);
  } else if (tubeId === 'rainbow') {
    // Glossy scalloped icing glaze ring draped across top shoulder
    const glazeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf472b6,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    const icingRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.135, 14, 48), glazeMat);
    icingRing.rotation.x = Math.PI / 2;
    icingRing.scale.set(1.02, 1.02, 0.42);
    icingRing.position.y = 0.405;
    sledGroup.add(icingRing);
    // Segmented rainbow bottom rim accent ring
    const rbColors = [0xef4444, 0xf97316, 0xfacc15, 0x4ade80, 0x38bdf8, 0xa855f7];
    for (let r = 0; r < 6; r++) {
      const seg = new THREE.Mesh(
        new THREE.TorusGeometry(0.92, 0.032, 8, 12, Math.PI / 3 + 0.04),
        new THREE.MeshPhysicalMaterial({ color: rbColors[r], roughness: 0.18, clearcoat: 0.8 })
      );
      seg.rotation.x = Math.PI / 2;
      seg.rotation.z = (r / 6) * Math.PI * 2;
      seg.position.y = 0.11;
      sledGroup.add(seg);
    }
    // 28 dense curved multi-color sprinkles
    const sprinkleColors = [0x38bdf8, 0xfde047, 0x4ade80, 0xffffff, 0xc084fc, 0xfb7185, 0xfb923c];
    for (let s = 0; s < 28; s++) {
      const ang = (s / 28) * Math.PI * 2 + (s % 2) * 0.08;
      const rad = 0.59 + (s % 3) * 0.095;
      const sprinkle = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.022, 0.08, 4, 6),
        new THREE.MeshPhysicalMaterial({
          color: sprinkleColors[s % sprinkleColors.length],
          roughness: 0.16,
          clearcoat: 0.85,
        })
      );
      sprinkle.position.set(Math.cos(ang) * rad, 0.452, Math.sin(ang) * rad);
      sprinkle.rotation.set(Math.PI / 2, ang * 1.9, 0.35);
      sledGroup.add(sprinkle);
    }
    // Glossy red cherry finial with green curved stem on rear rim
    const cherry = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 14, 12),
      new THREE.MeshPhysicalMaterial({ color: 0xe11d48, roughness: 0.06, clearcoat: 1.0 })
    );
    cherry.position.set(0.38, 0.51, 0.72);
    sledGroup.add(cherry);
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.38, 0.61, 0.72),
      new THREE.Vector3(0.41, 0.74, 0.76),
      new THREE.Vector3(0.48, 0.79, 0.82),
    ]);
    sledGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.012, 6, false), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 })));
  } else if (tubeId === 'glacier') {
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xa5f3fc,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.48,
      roughness: 0.06,
      metalness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.9,
    });
    const deepCrystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0e7490,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.38,
      clearcoat: 1.0,
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.58 });
    // Glowing cyan frost under-ring
    const frostHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.98, 0.028, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.78 })
    );
    frostHalo.rotation.x = Math.PI / 2;
    frostHalo.position.y = 0.095;
    sledGroup.add(frostHalo);
    // 10 jagged multi-height sapphire & glacier ice-crystal shards
    for (let c = 0; c < 10; c++) {
      const ang = (c / 10) * Math.PI * 2 + 0.16;
      const tall = c % 2 === 0;
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(tall ? 0.18 : 0.125, 0),
        tall ? crystalMat : deepCrystalMat
      );
      shard.scale.set(0.48, tall ? 1.75 : 1.25, 0.58);
      shard.position.set(Math.cos(ang) * 0.97, tall ? 0.39 : 0.3, Math.sin(ang) * 0.97);
      shard.rotation.set(0.28, ang, c % 2 === 0 ? 0.42 : -0.35);
      sledGroup.add(shard);
    }
    // Sculpted snow-cap shoulder drifts
    for (let d = 0; d < 5; d++) {
      const ang = (d / 5) * Math.PI * 2 + 0.5;
      const drift = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), snowMat);
      drift.scale.set(1.25, 0.3, 0.9);
      drift.position.set(Math.cos(ang) * 0.74, 0.435, Math.sin(ang) * 0.74);
      sledGroup.add(drift);
    }
  } else if (tubeId === 'dragon') {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.86, emissive: 0x713f12, emissiveIntensity: 0.18 });
    const crimsonMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.26, metalness: 0.3, clearcoat: 0.82 });
    const amberEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    // Layered 3-blade royal dragon wings on left & right
    [-1, 1].forEach((side) => {
      for (let b = 0; b < 3; b++) {
        const len = 0.78 - b * 0.16;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.18 - b * 0.025, len, 4), b === 1 ? crimsonMat : goldMat);
        blade.scale.set(0.32, 1, 1.35);
        blade.position.set(side * (1.0 + b * 0.04), 0.42 - b * 0.07, 0.05 + b * 0.22);
        blade.rotation.z = -side * (1.06 + b * 0.14);
        blade.rotation.x = 0.22 + b * 0.18;
        sledGroup.add(blade);
      }
      // Curved golden horns arching forward from front rim
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.28, 0.42, -0.78),
        new THREE.Vector3(side * 0.36, 0.59, -0.96),
        new THREE.Vector3(side * 0.32, 0.72, -1.08),
      ]);
      sledGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 10, 0.036, 7, false), goldMat));
      // Glowing amber dragon eyes on nose armor
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), amberEyeMat);
      eye.scale.set(1.2, 0.65, 0.7);
      eye.position.set(side * 0.21, 0.34, -0.92);
      sledGroup.add(eye);
    });
    // 5 arched crimson/gold dorsal tail spines rising toward the rear
    for (let i = 0; i < 5; i++) {
      const ang = (i - 2) * 0.24;
      const spine = new THREE.Mesh(
        new THREE.ConeGeometry(0.078, i === 2 ? 0.54 : i === 1 || i === 3 ? 0.42 : 0.32, 5),
        i % 2 === 0 ? crimsonMat : goldMat
      );
      spine.position.set(Math.sin(ang) * 0.9, 0.48 + (2 - Math.abs(i - 2)) * 0.05, Math.cos(ang) * 0.9);
      spine.rotation.x = 0.72;
      spine.rotation.z = -ang * 0.6;
      sledGroup.add(spine);
    }
  } else if (tubeId === 'racing') {
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x090f1a, roughness: 0.24, metalness: 0.78 });
    const wingRedMat = new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.18, metalness: 0.38, clearcoat: 0.92 });
    const cyanFlameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const coreFlameMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    // Multi-element carbon aero rear wing with DRS upper flap & twin side endplates
    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.055, 0.3), carbonMat);
    mainWing.position.set(0, 0.72, 0.88);
    mainWing.rotation.x = 0.16;
    sledGroup.add(mainWing);
    const drsFlap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.16), wingRedMat);
    drsFlap.position.set(0, 0.82, 0.96);
    drsFlap.rotation.x = 0.32;
    sledGroup.add(drsFlap);
    [-0.68, 0.68].forEach((ex) => {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.28, 0.38), wingRedMat);
      endplate.position.set(ex, 0.77, 0.91);
      sledGroup.add(endplate);
    });
    // Front aero carbon splitter lip + anodized red tow hook ring
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.045, 0.24), carbonMat);
    splitter.position.set(0, 0.13, -0.94);
    sledGroup.add(splitter);
    const splitterLip = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.025, 0.06), wingRedMat);
    splitterLip.position.set(0, 0.13, -1.06);
    sledGroup.add(splitterLip);
    const towHook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 16), wingRedMat);
    towHook.rotation.x = Math.PI / 2;
    towHook.position.set(0.28, 0.145, -1.09);
    sledGroup.add(towHook);
    // Side air intake scoops + twin pylons + larger turbo exhaust cannons with concentric afterburners
    [-1, 1].forEach((side) => {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.42), carbonMat);
      scoop.position.set(side * 0.94, 0.28, -0.1);
      sledGroup.add(scoop);
      const intakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), wingRedMat);
      intakeGlow.position.set(side * 0.94, 0.28, -0.31);
      sledGroup.add(intakeGlow);
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4, 0.14), carbonMat);
      pylon.position.set(side * 0.42, 0.54, 0.84);
      sledGroup.add(pylon);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.42, 14), carbonMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(side * 0.34, 0.26, 0.98);
      sledGroup.add(exhaust);
      const nozzleLip = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.014, 8, 14), wingRedMat);
      nozzleLip.position.set(side * 0.34, 0.26, 1.19);
      sledGroup.add(nozzleLip);
      const outerFlame = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 12), cyanFlameMat);
      outerFlame.rotation.x = Math.PI / 2;
      outerFlame.position.set(side * 0.34, 0.26, 1.175);
      sledGroup.add(outerFlame);
      const innerFlame = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 10), coreFlameMat);
      innerFlame.rotation.x = Math.PI / 2;
      innerFlame.position.set(side * 0.34, 0.26, 1.185);
      sledGroup.add(innerFlame);
    });
  } else if (tubeId === 'galaxy') {
    const cyanNeonMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const magentaNeonMat = new THREE.MeshBasicMaterial({ color: 0xf0abfc });
    // Flat Saturn-style translucent orbit ring (no transmission!)
    const saturnRing = new THREE.Mesh(
      new THREE.RingGeometry(1.06, 1.28, 56),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
      })
    );
    saturnRing.rotation.x = Math.PI / 2 + 0.14;
    saturnRing.rotation.y = 0.08;
    saturnRing.position.y = 0.26;
    sledGroup.add(saturnRing);
    // Twin luminous halo rings (cyan equatorial + magenta under-glow)
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.022, 8, 56), cyanNeonMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.26;
    sledGroup.add(haloRing);
    const underRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.02, 8, 48), magentaNeonMat);
    underRing.rotation.x = Math.PI / 2;
    underRing.position.y = 0.085;
    sledGroup.add(underRing);
    // 12 floating multi-color octahedron star crystals at varied heights
    const starPalette = [0xf0abfc, 0x67e8f9, 0xfef08a, 0xc4b5fd];
    for (let st = 0; st < 12; st++) {
      const ang = (st / 12) * Math.PI * 2;
      const rad = 1.06 + (st % 2) * 0.16;
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(st % 3 === 0 ? 0.075 : 0.052, 0),
        new THREE.MeshBasicMaterial({ color: starPalette[st % starPalette.length] })
      );
      star.position.set(Math.cos(ang) * rad, 0.3 + (st % 3) * 0.11, Math.sin(ang) * rad);
      sledGroup.add(star);
    }
    // Swept rear comet stabilizer fins
    [-0.52, 0.52].forEach((fx) => {
      const fin = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.48, 4),
        new THREE.MeshPhysicalMaterial({
          color: 0x6d28d9,
          emissive: 0x9333ea,
          emissiveIntensity: 0.45,
          roughness: 0.16,
          metalness: 0.5,
          clearcoat: 1.0,
        })
      );
      fin.scale.set(0.32, 1, 1.3);
      fin.position.set(fx, 0.42, 0.86);
      fin.rotation.x = 0.86;
      fin.rotation.z = fx > 0 ? -0.22 : 0.22;
      sledGroup.add(fin);
    });
  }

  // Molded dark rubber equatorial bumper weld bead + inner cockpit seam trim
  const bumperBead = new THREE.Mesh(new THREE.TorusGeometry(0.938, 0.017, 10, 48), rubberTrimMat);
  bumperBead.rotation.x = Math.PI / 2;
  bumperBead.position.y = 0.216;
  sledGroup.add(bumperBead);

  const innerTrim = new THREE.Mesh(new THREE.TorusGeometry(0.506, 0.014, 8, 36), rubberTrimMat);
  innerTrim.rotation.x = Math.PI / 2;
  innerTrim.position.y = 0.216;
  sledGroup.add(innerTrim);

  // Heavy-duty Hypalon floor + padded neoprene cockpit bolster + brass drain grommet
  const seatMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.59, 0.14, 28), sledSeatMat);
  seatMesh.position.y = 0.14;
  seatMesh.receiveShadow = true;
  sledGroup.add(seatMesh);

  const cockpitPad = new THREE.Mesh(
    new THREE.TorusGeometry(0.43, 0.044, 10, 28),
    new THREE.MeshStandardMaterial({ color: sledTheme.pad, roughness: 0.64, metalness: 0.04 })
  );
  cockpitPad.rotation.x = Math.PI / 2;
  cockpitPad.position.y = 0.185;
  sledGroup.add(cockpitPad);

  const drainGrommet = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 8, 16), brassMat);
  drainGrommet.rotation.x = Math.PI / 2;
  drainGrommet.position.set(0, 0.212, -0.24);
  sledGroup.add(drainGrommet);

  // 8 Stitched Hypalon Anchor Patches + Brushed Steel D-Rings + Draped Braided Grab-Rope
  const anchorCount = 8;
  const ropePoints: THREE.Vector3[] = [];
  const dRingGeo = new THREE.TorusGeometry(0.025, 0.006, 6, 12);
  const patchGeo = new THREE.CylinderGeometry(0.056, 0.062, 0.014, 12);
  const rivetGeo = new THREE.SphereGeometry(0.0065, 6, 6);

  for (let i = 0; i < anchorCount; i++) {
    const ang = (i / anchorCount) * Math.PI * 2 + Math.PI / 8;
    const nextAng = ((i + 1) / anchorCount) * Math.PI * 2 + Math.PI / 8;
    const patchR = 0.895;
    const patchY = 0.34;
    const px = Math.cos(ang) * patchR;
    const pz = Math.sin(ang) * patchR;

    const patchGroup = new THREE.Group();
    patchGroup.position.set(px, patchY, pz);
    patchGroup.lookAt(px * 2, patchY + 0.16, pz * 2);
    patchGroup.rotateX(Math.PI / 2);

    const patch = new THREE.Mesh(patchGeo, patchMat);
    patchGroup.add(patch);

    const dRing = new THREE.Mesh(dRingGeo, steelRingMat);
    dRing.position.set(0, 0.018, 0);
    dRing.rotation.x = Math.PI / 2;
    patchGroup.add(dRing);

    [-0.032, 0.032].forEach((rx) => {
      const rivet = new THREE.Mesh(rivetGeo, brassMat);
      rivet.position.set(rx, 0.008, 0);
      patchGroup.add(rivet);
    });
    sledGroup.add(patchGroup);

    // Rope passes through D-ring and sags organically midway to the next anchor
    const ringWorldPos = new THREE.Vector3(Math.cos(ang) * 0.922, 0.342, Math.sin(ang) * 0.922);
    ropePoints.push(ringWorldPos);

    for (let s = 1; s <= 2; s++) {
      const t = s / 3;
      const midAng = ang + (nextAng - ang) * t;
      const sag = Math.sin(t * Math.PI) * 0.036;
      ropePoints.push(
        new THREE.Vector3(
          Math.cos(midAng) * (0.935 + sag * 0.25),
          0.342 - sag,
          Math.sin(midAng) * (0.935 + sag * 0.25)
        )
      );
    }
  }

  const ropeCurve = new THREE.CatmullRomCurve3(ropePoints, true, 'catmullrom', 0.45);
  const ropeMesh = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 72, 0.016, 7, true), ropeMat);
  ropeMesh.castShadow = true;
  sledGroup.add(ropeMesh);

  // Contoured Side Grab Handles with Stitched Hypalon Straps, Brass Rivets & Ribbed Grip Sleeves
  [-0.59, 0.59].forEach((hx) => {
    const handleGroup = new THREE.Group();
    handleGroup.position.set(hx, 0.37, -0.14);

    [-0.105, 0.105].forEach((hz) => {
      const basePad = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.016, 10), patchMat);
      basePad.position.set(0, -0.004, hz);
      handleGroup.add(basePad);

      const stud = new THREE.Mesh(rivetGeo, brassMat);
      stud.position.set(0, 0.006, hz);
      handleGroup.add(stud);
    });

    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.105),
      new THREE.Vector3(0, 0.068, -0.06),
      new THREE.Vector3(0, 0.078, 0),
      new THREE.Vector3(0, 0.068, 0.06),
      new THREE.Vector3(0, 0, 0.105),
    ]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.017, 7, false), rubberTrimMat);
    handleGroup.add(strap);

    const gripSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.11, 12), handleMat);
    gripSleeve.rotation.x = Math.PI / 2;
    gripSleeve.position.set(0, 0.076, 0);
    handleGroup.add(gripSleeve);

    sledGroup.add(handleGroup);
  });

  // Two-Piece Threaded Boston Air Valve + Tethered Cap
  const valveGroup = new THREE.Group();
  valveGroup.position.set(-0.49, 0.42, 0.49);
  const valveCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.02, 12), patchMat);
  valveGroup.add(valveCollar);
  const valveCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.036, 12), rubberTrimMat);
  valveCap.position.y = 0.02;
  valveGroup.add(valveCap);
  sledGroup.add(valveGroup);

  // Beaded Clear Water Droplets Glistening on Upper Wet PVC Shoulder
  const dropletGeo = new THREE.SphereGeometry(0.013, 8, 6);
  for (let d = 0; d < 12; d++) {
    const ang = d * 0.54 + 0.35;
    const rad = 0.67 + ((d * 37) % 100) * 0.0014;
    const drop = new THREE.Mesh(dropletGeo, dropletMat);
    const scale = 0.72 + ((d * 19) % 10) * 0.055;
    drop.scale.set(scale, scale * 0.56, scale);
    drop.position.set(Math.cos(ang) * rad, 0.428, Math.sin(ang) * rad);
    sledGroup.add(drop);
  }

  root.add(sledGroup);

  // 2. Character-Specific Plush Fur Palette & Shared Expressive Facial Materials
  const paletteMap: Record<
    CharacterId,
    {
      main: number;
      sheen: number;
      belly: number;
      accent: number;
      nose: number;
      pad: number;
      brow: number;
    }
  > = {
    rabbit: {
      main: 0xfffdfb,
      sheen: 0xfff1e6,
      belly: 0xfff8f2,
      accent: 0xffc6d0,
      nose: 0xf47292,
      pad: 0xf4a2ab,
      brow: 0x7b5234,
    },
    mouse: {
      main: 0x8e95a0,
      sheen: 0xd1d5db,
      belly: 0xedeae6,
      accent: 0x646a74,
      nose: 0xf47286,
      pad: 0xf9a8b8,
      brow: 0x3b4048,
    },
    cat: {
      main: 0xf49b3e,
      sheen: 0xfef3c7,
      belly: 0xfff6e5,
      accent: 0xa13b10,
      nose: 0xf47286,
      pad: 0xf9a8b8,
      brow: 0x8c310d,
    },
    penguin: {
      main: 0x1b2f4b,
      sheen: 0x93c5fd,
      belly: 0xfafcff,
      accent: 0xdc2626,
      nose: 0xf59e0b,
      pad: 0xd97706,
      brow: 0xfde047,
    },
    dog: {
      main: 0xd98a42,
      sheen: 0xfde68a,
      belly: 0xfff4de,
      accent: 0x5c3012,
      nose: 0x1c120c,
      pad: 0x452411,
      brow: 0xfff4de,
    },
    cow: {
      main: 0xfffdf8,
      sheen: 0xffffff,
      belly: 0xfff7f9,
      accent: 0x374151,
      nose: 0xf9a8b8,
      pad: 0x27272a,
      brow: 0x374151,
    },
    red_panda: {
      main: 0xc94a17,
      sheen: 0xfdba74,
      belly: 0x2c1a12,
      accent: 0xfff8ef,
      nose: 0x18110e,
      pad: 0x2c1a12,
      brow: 0xfff8ef,
    },
  };
  const pal = paletteMap[characterId];

  const furMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyFurMap,
    normalMap: textures.bunnyFurNormal,
    normalScale: new THREE.Vector2(0.62, 0.62),
    bumpMap: textures.bunnyFurBump,
    bumpScale: 0.011,
    color: pal.main,
    roughness: characterId === 'penguin' ? 0.52 : 0.84,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(pal.sheen),
  });
  const softCreamMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyFurMap,
    normalMap: textures.bunnyFurNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: pal.belly,
    roughness: 0.85,
    metalness: 0.0,
    sheen: 0.9,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffffff),
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyFurMap,
    normalMap: textures.bunnyFurNormal,
    normalScale: new THREE.Vector2(0.48, 0.48),
    color: pal.accent,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.78,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(pal.sheen),
  });
  const innerEarMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyInnerEarMap,
    color: characterId === 'mouse' || characterId === 'cow' ? 0xffb8cc : 0xffffff,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.68,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffd6da),
  });
  const pawPadMat = new THREE.MeshStandardMaterial({
    color: pal.pad,
    roughness: 0.54,
    metalness: 0.0,
  });
  const blushMat = new THREE.MeshBasicMaterial({
    map: textures.bunnyBlushMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: pal.nose,
    roughness: 0.24,
    metalness: 0.03,
    clearcoat: 0.55,
    clearcoatRoughness: 0.14,
  });
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xfefefe,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 0.95,
    clearcoatRoughness: 0.02,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    map:
      characterId === 'cat'
        ? textures.emeraldIrisMap
        : characterId === 'penguin'
        ? textures.glacierIrisMap
        : textures.bunnyIrisMap,
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x161210,
    roughness: 0.3,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 });
  const browMat = new THREE.MeshStandardMaterial({
    color: pal.brow,
    roughness: 0.72,
  });
  const mouthDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3a1019,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xef6c84,
    roughness: 0.4,
    clearcoat: 0.4,
    clearcoatRoughness: 0.18,
  });
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: characterId === 'mouse' ? 0xf8fafc : 0xffffff,
    roughness: 0.35,
  });
  // Character-matched knitted or woven Nepali scarf material (saturated against bright sun)
  const scarfMat =
    characterId === 'mouse'
      ? new THREE.MeshPhysicalMaterial({
          map: textures.knitRibMap,
          normalMap: textures.knitRibNormal,
          normalScale: new THREE.Vector2(1.05, 1.05),
          color: 0xe05751,
          roughness: 0.9,
          envMapIntensity: 0.48,
          sheen: 0.25,
          sheenColor: new THREE.Color(0xfca5a5),
          side: THREE.DoubleSide,
        })
      : characterId === 'penguin'
      ? new THREE.MeshPhysicalMaterial({
          map: textures.knitRibMap,
          normalMap: textures.knitRibNormal,
          normalScale: new THREE.Vector2(1.05, 1.05),
          color: 0xeab308,
          roughness: 0.88,
          envMapIntensity: 0.5,
          sheen: 0.28,
          sheenColor: new THREE.Color(0xfde047),
          side: THREE.DoubleSide,
        })
      : characterId === 'red_panda'
      ? new THREE.MeshPhysicalMaterial({
          map: textures.tealScarfMap,
          normalMap: textures.dhakaNormal,
          normalScale: new THREE.Vector2(0.82, 0.82),
          color: 0xffffff,
          roughness: 0.84,
          envMapIntensity: 0.48,
          sheen: 0.22,
          sheenColor: new THREE.Color(0x5eead4),
          side: THREE.DoubleSide,
        })
      : characterId === 'dog'
      ? new THREE.MeshPhysicalMaterial({
          map: textures.dhakaScarfMap,
          normalMap: textures.dhakaNormal,
          normalScale: new THREE.Vector2(0.82, 0.82),
          color: 0xffffff,
          roughness: 0.82,
          envMapIntensity: 0.5,
          sheen: 0.22,
          sheenColor: new THREE.Color(0xf59e0b),
          side: THREE.DoubleSide,
        })
      : new THREE.MeshPhysicalMaterial({
          map: textures.amberScarfMap,
          normalMap: textures.dhakaNormal,
          normalScale: new THREE.Vector2(0.85, 0.85),
          color: 0xffffff,
          roughness: 0.82,
          metalness: 0.02,
          envMapIntensity: 0.48,
          sheen: 0.22,
          sheenRoughness: 0.8,
          sheenColor: new THREE.Color(0xf59e0b),
          side: THREE.DoubleSide,
        });
  const tasselMat = new THREE.MeshStandardMaterial({
    color: characterId === 'mouse' ? 0xfecdd3 : characterId === 'penguin' ? 0xfef08a : 0xfef3c7,
    roughness: 0.86,
  });
  const goldBellMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.85,
  });
  bodyMaterials.push(furMat, softCreamMat, accentMat);

  // Cute Pear-Shaped Plush Torso + Tummy Patch
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), furMat);
  torso.scale.set(characterId === 'penguin' ? 1.06 : 0.95, 1.12, 1.02);
  torso.position.set(0, 0.52, 0.03);
  torso.rotation.x = -0.1;
  torso.castShadow = true;
  rabbitGroup.add(torso);

  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 14), softCreamMat);
  tummy.scale.set(characterId === 'penguin' ? 1.08 : 0.95, 1.08, 0.74);
  tummy.position.set(0, 0.49, -0.17);
  rabbitGroup.add(tummy);

  if (characterId === 'cow') {
    // Rich spotted calf patches across shoulders, back & flank (visible from behind during gameplay!)
    const cowSpots: Array<[number, number, number, number, number, number, number]> = [
      [-0.26, 0.56, 0.1, 0.14, 0.65, 1.15, 0.95],
      [0.24, 0.46, 0.22, 0.13, 0.78, 0.95, 0.78],
      [-0.08, 0.62, 0.32, 0.12, 1.15, 0.9, 0.42],
      [0.14, 0.39, 0.31, 0.1, 0.95, 0.82, 0.42],
    ];
    cowSpots.forEach(([x, y, z, r, sx, sy, sz]) => {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), accentMat);
      spot.scale.set(sx, sy, sz);
      spot.position.set(x, y, z);
      rabbitGroup.add(spot);
    });
  } else if (characterId === 'cat') {
    // Classic orange tabby stripes across upper back so gameplay rear camera shows rich tabby pattern
    [0.68, 0.58, 0.48].forEach((sy, idx) => {
      const backStripe = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.022, 0.24 - idx * 0.03, 5, 8),
        browMat
      );
      backStripe.rotation.z = Math.PI / 2;
      backStripe.position.set(0, sy, 0.32 + idx * 0.02);
      rabbitGroup.add(backStripe);
    });
  }

  // Subtle chest tuft (fluffy ruff for mammal pals)
  if (characterId !== 'penguin') {
    [-0.04, 0, 0.04].forEach((cx, idx) => {
      const chestTuft = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.085, 7), softCreamMat);
      chestTuft.position.set(cx, 0.71 - Math.abs(idx - 1) * 0.015, -0.21);
      chestTuft.rotation.x = Math.PI - 0.35;
      chestTuft.rotation.z = cx * 2.2;
      rabbitGroup.add(chestTuft);
    });
  }

  // Feet / Hooves / Webbed Penguin Feet
  [-0.17, 0.17].forEach((fx) => {
    const footGroup = new THREE.Group();
    footGroup.position.set(fx, 0.25, -0.16);
    const footMat =
      characterId === 'penguin'
        ? noseMat
        : characterId === 'cow' || characterId === 'red_panda'
        ? pawPadMat
        : furMat;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12), footMat);
    foot.scale.set(characterId === 'penguin' ? 1.1 : 0.95, 0.62, characterId === 'penguin' ? 1.5 : 1.4);
    foot.castShadow = true;
    footGroup.add(foot);
    if (characterId !== 'cow') {
      [-0.045, 0, 0.045].forEach((tx) => {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), footMat);
        toe.position.set(tx, -0.02, -0.155);
        footGroup.add(toe);
      });
    }
    rabbitGroup.add(footGroup);
  });

  // Character-Specific Tail (+Z back)
  const tailMesh = new THREE.Group();
  tailMesh.position.set(0, 0.42, 0.36);
  if (characterId === 'rabbit') {
    const tailCore = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), softCreamMat);
    tailCore.castShadow = true;
    tailMesh.add(tailCore);
    [
      [-0.06, 0.05, 0.04],
      [0.06, 0.05, 0.04],
      [0, -0.05, 0.06],
      [0, 0.08, 0.01],
    ].forEach(([tx, ty, tz]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), furMat);
      puff.position.set(tx, ty, tz);
      tailMesh.add(puff);
    });
  } else if (characterId === 'mouse' || characterId === 'cow') {
    const tailCurve =
      characterId === 'mouse'
        ? new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.16, 0.04, 0.2),
            new THREE.Vector3(0.38, 0.16, 0.34),
            new THREE.Vector3(0.46, 0.38, 0.24),
            new THREE.Vector3(0.36, 0.54, 0.1),
          ])
        : new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.1, 0.08, 0.16),
            new THREE.Vector3(0.24, 0.22, 0.28),
            new THREE.Vector3(0.18, 0.36, 0.34),
          ]);
    const tailCord = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 16, characterId === 'mouse' ? 0.025 : 0.028, 7, false),
      characterId === 'mouse' ? noseMat : furMat
    );
    tailMesh.add(tailCord);
    if (characterId === 'cow') {
      const tuftTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), accentMat);
      tuftTip.position.set(0.18, 0.37, 0.34);
      tailMesh.add(tuftTip);
    }
  } else if (characterId === 'cat' || characterId === 'red_panda') {
    const isPanda = characterId === 'red_panda';
    const tailCurve = new THREE.CatmullRomCurve3(
      isPanda
        ? [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0.05, 0.14, 0.24),
            new THREE.Vector3(0.16, 0.38, 0.44),
            new THREE.Vector3(0.24, 0.62, 0.38),
          ]
        : [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0.14, 0.2),
            new THREE.Vector3(0.08, 0.38, 0.34),
            new THREE.Vector3(0.16, 0.56, 0.26),
          ]
    );
    const radius = isPanda ? 0.125 : 0.062;
    const lushTail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 18, radius, 10, false), furMat);
    lushTail.castShadow = true;
    tailMesh.add(lushTail);
    const tipPt = tailCurve.getPoint(1);
    const tailTip = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.12, 12, 10),
      isPanda ? pawPadMat : softCreamMat
    );
    tailTip.position.copy(tipPt);
    tailMesh.add(tailTip);
    const ringTs = isPanda ? [0.18, 0.36, 0.54, 0.72, 0.88] : [0.28, 0.54, 0.8];
    ringTs.forEach((t, idx) => {
      const pt = tailCurve.getPoint(t);
      const stripe = new THREE.Mesh(
        new THREE.SphereGeometry(radius * (1.08 + (isPanda ? Math.sin(t * Math.PI) * 0.08 : 0)), 10, 10),
        isPanda ? (idx % 2 === 0 ? accentMat : pawPadMat) : accentMat
      );
      stripe.position.copy(pt);
      stripe.scale.set(1, 0.68, 1);
      tailMesh.add(stripe);
    });
  } else if (characterId === 'dog') {
    const wagTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.28, 6, 10), furMat);
    wagTail.position.set(0, 0.16, 0.09);
    wagTail.rotation.x = 0.68;
    tailMesh.add(wagTail);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), softCreamMat);
    tip.position.set(0, 0.28, 0.22);
    tailMesh.add(tip);
  } else {
    // Cute stubby penguin tail
    const pTail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 8), furMat);
    pTail.position.set(0, -0.02, 0.06);
    pTail.rotation.x = -1.1;
    tailMesh.add(pTail);
  }
  rabbitGroup.add(tailMesh);

  // Articulated Arms / Flippers
  const makeArm = (side: -1 | 1): THREE.Group => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.27, 0.67, -0.05);

    if (characterId === 'penguin') {
      const flipper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), furMat);
      flipper.scale.set(0.55, 1.85, 0.92);
      flipper.position.set(side * 0.13, -0.12, -0.02);
      flipper.rotation.z = side * 0.62;
      flipper.castShadow = true;
      armPivot.add(flipper);
      return armPivot;
    }

    const armMat = characterId === 'red_panda' ? pawPadMat : furMat;
    const pawMat = characterId === 'cow' || characterId === 'red_panda' ? pawPadMat : furMat;

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.22, 8, 12), armMat);
    arm.position.set(side * 0.11, -0.1, -0.07);
    arm.rotation.z = side * 0.68;
    arm.rotation.x = -0.32;
    arm.castShadow = true;
    armPivot.add(arm);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.096, 12, 10), pawMat);
    paw.scale.set(1.0, 0.78, 1.16);
    paw.position.set(side * 0.21, -0.2, -0.14);
    armPivot.add(paw);

    if (characterId !== 'cow') {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), pawPadMat);
      pad.scale.set(1.1, 0.5, 1.1);
      pad.position.set(side * 0.21, -0.25, -0.15);
      armPivot.add(pad);
    }

    return armPivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  rabbitGroup.add(leftArm, rightArm);

  // Signature Neckwear: Cow Marigold Flower Garland, or Character-Matched Knitted / Woven Nepali Scarf
  const scarfTailGeo = new THREE.PlaneGeometry(0.23, 0.66, 4, 10);
  scarfTailGeo.translate(0, -0.33, 0);
  let scarfTail: THREE.Mesh;

  if (characterId === 'cow') {
    // Braided marigold-orange flower collar studded with colorful Himalayan blossoms (visible 360°!)
    const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78, envMapIntensity: 0.5 });
    const collarBraid = new THREE.Mesh(new THREE.TorusGeometry(0.256, 0.06, 12, 28), marigoldMat);
    collarBraid.rotation.x = Math.PI / 2 - 0.1;
    collarBraid.position.set(0, 0.76, -0.04);
    rabbitGroup.add(collarBraid);

    const flowerColors = [0xfacc15, 0xec4899, 0x0ea5e9, 0xea580c, 0xeab308];
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.58 });
    const flowerCount = 10;
    for (let fi = 0; fi < flowerCount; fi++) {
      const ang = (fi / flowerCount) * Math.PI * 2;
      const fx = Math.cos(ang) * 0.295;
      const fz = Math.sin(ang) * 0.295 - 0.04;
      const fy = 0.765 + Math.sin(ang) * 0.024;
      const petalMat = new THREE.MeshStandardMaterial({
        color: flowerColors[fi % flowerColors.length],
        roughness: 0.52,
      });
      const flower = new THREE.Group();
      flower.position.set(fx, fy, fz);
      flower.lookAt(fx * 2, fy, fz * 2);
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.025, 7, 6), petalMat);
        petal.scale.set(1.0, 1.25, 0.45);
        petal.position.set(Math.cos(pa) * 0.028, Math.sin(pa) * 0.028, 0);
        flower.add(petal);
      }
      const centerDot = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), goldBellMat);
      centerDot.position.z = 0.01;
      flower.add(centerDot);
      const tinyLeaf = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), leafMat);
      tinyLeaf.scale.set(1.6, 0.5, 0.35);
      tinyLeaf.position.set(0.04, -0.026, -0.01);
      tinyLeaf.rotation.z = -0.5;
      flower.add(tinyLeaf);
      rabbitGroup.add(flower);
    }

    // Small golden pendant charm hanging down rear-side as flowing sash marker for animation rig
    scarfTail = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.28, 2, 4),
      marigoldMat
    );
    scarfTail.position.set(0.08, 0.74, 0.26);
    scarfTail.rotation.x = Math.PI / 2 - 0.2;
    const tasselBloom = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), marigoldMat);
    tasselBloom.position.set(0, -0.15, 0);
    scarfTail.add(tasselBloom);
    rabbitGroup.add(scarfTail);
  } else {
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.244, 0.068, 14, 28), scarfMat);
    scarfCollar.rotation.x = Math.PI / 2 - 0.1;
    scarfCollar.position.set(0, 0.77, -0.04);
    rabbitGroup.add(scarfCollar);

    const scarfFold = new THREE.Mesh(new THREE.TorusGeometry(0.256, 0.036, 10, 26), scarfMat);
    scarfFold.rotation.x = Math.PI / 2 - 0.15;
    scarfFold.position.set(0, 0.735, -0.05);
    rabbitGroup.add(scarfFold);

    const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), scarfMat);
    scarfKnot.scale.set(1.2, 0.88, 1.0);
    scarfKnot.position.set(0.14, 0.76, 0.16);
    rabbitGroup.add(scarfKnot);

    scarfTail = new THREE.Mesh(scarfTailGeo, scarfMat);
    scarfTail.position.set(0.14, 0.77, 0.19);
    scarfTail.rotation.x = Math.PI / 2 - 0.12;
    [-0.09, -0.045, 0, 0.045, 0.09].forEach((tx) => {
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.075, 5), tasselMat);
      tassel.position.set(tx, -0.69, 0);
      scarfTail.add(tassel);
    });
    rabbitGroup.add(scarfTail);
  }

  // 3. Cute Expressive Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.04, -0.07);
  headGroup.scale.setScalar(1.07);

  // Soft Rounded Cranium Dome (custom proportions per species!)
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.312, 24, 20), furMat);
  if (characterId === 'penguin') {
    cranium.scale.set(0.96, 1.12, 0.96);
  } else if (characterId === 'cow') {
    cranium.scale.set(1.06, 0.96, 1.02);
  } else if (characterId === 'cat' || characterId === 'red_panda') {
    cranium.scale.set(1.08, 0.96, 0.98);
  } else {
    cranium.scale.set(1.0, 1.0, 0.99);
  }
  cranium.position.set(0, 0.05, 0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  if (characterId === 'penguin') {
    // Crisp white heart-shaped penguin face mask + cozy crimson winter pom-pom beanie!
    [-0.092, 0.092].forEach((fx) => {
      const faceOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), softCreamMat);
      faceOrb.scale.set(0.95, 1.08, 0.68);
      faceOrb.position.set(fx, 0.01, -0.185);
      headGroup.add(faceOrb);
    });
    const lowerFace = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), softCreamMat);
    lowerFace.scale.set(1.08, 0.72, 0.74);
    lowerFace.position.set(0, -0.09, -0.165);
    headGroup.add(lowerFace);

    // Chunky ribbed crimson winter beanie + thick folded snow-white cuff + oversized fluffy pom-pom!
    const beanieMat = new THREE.MeshPhysicalMaterial({
      map: textures.knitRibMap,
      normalMap: textures.knitRibNormal,
      normalScale: new THREE.Vector2(1.18, 1.18),
      color: 0xb91c1c,
      roughness: 0.9,
      envMapIntensity: 0.45,
      sheen: 0.25,
      sheenColor: new THREE.Color(0xf87171),
    });
    const brimMat = new THREE.MeshPhysicalMaterial({
      map: textures.knitRibMap,
      normalMap: textures.knitRibNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      color: 0xf8fafc,
      roughness: 0.9,
      sheen: 0.85,
      sheenColor: new THREE.Color(0xffffff),
    });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      beanieMat
    );
    cap.position.set(0, 0.165, 0.02);
    cap.rotation.x = -0.18;
    cap.castShadow = true;
    headGroup.add(cap);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.062, 14, 30), brimMat);
    brim.rotation.x = Math.PI / 2 - 0.18;
    brim.position.set(0, 0.21, -0.01);
    brim.castShadow = true;
    headGroup.add(brim);
    // Multi-puff fluffy pom-pom so silhouette looks super cozy from front & back
    const pomCenter = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), brimMat);
    pomCenter.position.set(0, 0.465, 0.06);
    headGroup.add(pomCenter);
    [
      [-0.048, 0.46, 0.055],
      [0.048, 0.46, 0.055],
      [0, 0.49, 0.095],
      [0, 0.48, 0.01],
    ].forEach(([px, py, pz]) => {
      const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), brimMat);
      fluff.position.set(px, py, pz);
      headGroup.add(fluff);
    });
  } else if (characterId === 'cow') {
    // Charcoal patches framing BOTH eyes + playful crown cow spot & back-of-head spot (like portrait!)
    [-1, 1].forEach((side) => {
      const eyePatch = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), accentMat);
      eyePatch.scale.set(1.06, 1.12, 0.48);
      eyePatch.position.set(side * 0.132, 0.052, -0.242);
      headGroup.add(eyePatch);
    });
    const backHeadSpot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), accentMat);
    backHeadSpot.scale.set(1.15, 0.85, 0.45);
    backHeadSpot.position.set(-0.08, 0.1, 0.27);
    headGroup.add(backHeadSpot);
    // Soft fluffy curly cream forelock tuft between horns
    [-0.04, 0, 0.045].forEach((tx, idx) => {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), furMat);
      curl.scale.set(0.95, 1.25, 1.1);
      curl.position.set(tx, 0.345 + (idx === 1 ? 0.025 : 0), -0.05);
      curl.rotation.z = tx * 4;
      headGroup.add(curl);
    });
  } else if (characterId === 'cat') {
    // Rich ginger tabby forehead "M" + back-of-head stripes + fluffy cream cheek ruffs!
    [-0.06, 0, 0.06].forEach((sx, idx) => {
      const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.105, 5, 7), browMat);
      stripe.position.set(sx, 0.25 - Math.abs(idx - 1) * 0.018, -0.215);
      stripe.rotation.x = 0.72;
      headGroup.add(stripe);
    });
    // Rear head tabby stripes visible from gameplay chase camera
    [-0.09, 0, 0.09].forEach((sx, idx) => {
      const rearStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.14 - Math.abs(idx - 1) * 0.02, 5, 7), browMat);
      rearStripe.position.set(sx, 0.12, 0.285);
      rearStripe.rotation.x = -0.25;
      headGroup.add(rearStripe);
    });
    [-1, 1].forEach((side) => {
      [-0.03, -0.085].forEach((cy) => {
        const cheekStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.095, 4, 6), browMat);
        cheekStripe.position.set(side * 0.278, cy, -0.175);
        cheekStripe.rotation.z = Math.PI / 2 - side * 0.18;
        cheekStripe.rotation.y = -side * 0.45;
        headGroup.add(cheekStripe);
      });
      // Fluffy cheek ruff tufts peeking horizontally past head
      [-0.04, -0.1].forEach((ty, tidx) => {
        const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 7), tidx === 1 ? softCreamMat : furMat);
        ruff.position.set(side * 0.34, ty, -0.02);
        ruff.rotation.z = -side * (1.35 + tidx * 0.22);
        headGroup.add(ruff);
      });
    });
  } else if (characterId === 'red_panda') {
    // Classic red panda snowy cheek mask + bright white eyebrow arches + dark teardrop streaks!
    const cheekMarkMat = new THREE.MeshStandardMaterial({ color: 0x6b270e, roughness: 0.72 });
    [-1, 1].forEach((side) => {
      const whiteCheek = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), accentMat);
      whiteCheek.scale.set(1.22, 0.9, 0.74);
      whiteCheek.position.set(side * 0.145, -0.068, -0.22);
      headGroup.add(whiteCheek);

      // Rounded cheek fur tuft sticking out at sides
      const sideFluff = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.14, 7), accentMat);
      sideFluff.position.set(side * 0.33, -0.06, -0.04);
      sideFluff.rotation.z = -side * 1.45;
      headGroup.add(sideFluff);

      const pandaMark = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.058, 6, 8), cheekMarkMat);
      pandaMark.position.set(side * 0.158, -0.032, -0.285);
      pandaMark.rotation.z = -side * 0.42;
      headGroup.add(pandaMark);
    });
  } else if (characterId === 'dog') {
    // Lush golden fluffy mountain puppy cheek & crown tufts (clearly readable from behind too!)
    [-1, 1].forEach((side) => {
      const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), furMat);
      fluff.scale.set(1.25, 0.95, 0.9);
      fluff.position.set(side * 0.27, -0.08, 0.02);
      headGroup.add(fluff);
    });
  }

  // Plump Smooth Cloud Cheeks (smaller/sleeker for penguin so it reads clearly as a bird)
  const cheekMat =
    characterId === 'penguin'
      ? softCreamMat
      : characterId === 'red_panda'
      ? accentMat
      : furMat;
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(characterId === 'penguin' ? 0.17 : 0.215, 18, 14), cheekMat);
    cheek.scale.set(
      characterId === 'penguin' ? 0.96 : characterId === 'cow' ? 1.22 : 1.16,
      characterId === 'penguin' ? 0.84 : 0.88,
      characterId === 'penguin' ? 0.9 : 1.02
    );
    cheek.position.set(side * (characterId === 'penguin' ? 0.125 : 0.16), -0.09, -0.048);
    cheek.castShadow = true;
    headGroup.add(cheek);

    const blushPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.16), blushMat);
    blushPlane.position.set(side * 0.19, -0.095, -0.258);
    blushPlane.rotation.y = -side * 0.34;
    blushPlane.rotation.x = 0.06;
    headGroup.add(blushPlane);
  });

  // Character-Specific Snout / Muzzle / Beak + Nose + Smile
  if (characterId === 'penguin') {
    // Bold bright tangerine 2-part curved penguin beak
    const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.22, 14), noseMat);
    upperBeak.rotation.x = -Math.PI / 2 + 0.12;
    upperBeak.scale.set(1.25, 1.0, 0.72);
    upperBeak.position.set(0, -0.052, -0.355);
    headGroup.add(upperBeak);
    const lowerBeak = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), pawPadMat);
    lowerBeak.scale.set(1.05, 0.45, 1.35);
    lowerBeak.position.set(0, -0.095, -0.335);
    headGroup.add(lowerBeak);
  } else {
    const muzzleMat =
      characterId === 'cow'
        ? noseMat
        : characterId === 'dog' || characterId === 'cat' || characterId === 'mouse'
        ? softCreamMat
        : characterId === 'red_panda'
        ? accentMat
        : furMat;

    if (characterId === 'cow') {
      const cowMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), muzzleMat);
      cowMuzzle.scale.set(1.48, 0.92, 0.98);
      cowMuzzle.position.set(0, -0.09, -0.3);
      headGroup.add(cowMuzzle);
      [-0.085, 0.085].forEach((nx) => {
        const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), mouthDarkMat);
        nostril.scale.set(0.85, 1.15, 0.6);
        nostril.position.set(nx, -0.048, -0.445);
        headGroup.add(nostril);
      });
    } else if (characterId === 'dog') {
      // Prominent forward-projecting puppy muzzle with big shiny dark nose
      const puppySnout = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 12), muzzleMat);
      puppySnout.scale.set(1.18, 0.88, 1.28);
      puppySnout.position.set(0, -0.075, -0.31);
      headGroup.add(puppySnout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), noseMat);
      nose.scale.set(1.25, 0.85, 0.95);
      nose.position.set(0, -0.025, -0.44);
      headGroup.add(nose);
    } else if (characterId === 'mouse') {
      // Tapered cute mouse snout projecting forward to a bright pink twitchy nose tip
      const snoutBridge = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.26, 16), furMat);
      snoutBridge.rotation.x = -Math.PI / 2;
      snoutBridge.scale.set(1.02, 1.0, 0.78);
      snoutBridge.position.set(0, -0.055, -0.32);
      headGroup.add(snoutBridge);

      [-0.045, 0.045].forEach((mx) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 12), muzzleMat);
        puff.scale.set(1.05, 0.82, 1.12);
        puff.position.set(mx, -0.08, -0.315);
        headGroup.add(puff);
      });

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), noseMat);
      nose.scale.set(1.08, 0.92, 1.08);
      nose.position.set(0, -0.044, -0.445);
      headGroup.add(nose);
    } else {
      [-0.046, 0.046].forEach((mx) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), muzzleMat);
        puff.scale.set(1.14, 0.86, 0.98);
        puff.position.set(mx, -0.072, -0.286);
        headGroup.add(puff);
      });

      const nose = new THREE.Mesh(
        characterId === 'cat' ? new THREE.ConeGeometry(0.046, 0.042, 3) : new THREE.SphereGeometry(0.048, 14, 12),
        noseMat
      );
      if (characterId === 'cat') {
        nose.rotation.x = Math.PI / 2;
        nose.rotation.z = Math.PI;
      } else {
        nose.scale.set(1.22, 0.8, 0.88);
      }
      nose.position.set(0, -0.034, -0.362);
      headGroup.add(nose);
    }

    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), muzzleMat);
    chin.scale.set(1.15, 0.7, 0.85);
    chin.position.set(0, -0.172, characterId === 'dog' ? -0.285 : -0.252);
    headGroup.add(chin);

    const smileShape = new THREE.Shape();
    smileShape.moveTo(-0.082, 0.02);
    smileShape.quadraticCurveTo(0, -0.004, 0.082, 0.02);
    smileShape.quadraticCurveTo(0.066, -0.066, 0, -0.07);
    smileShape.quadraticCurveTo(-0.066, -0.066, -0.082, 0.02);

    const smileGeo = new THREE.ExtrudeGeometry(smileShape, { depth: 0.02, bevelEnabled: false });
    const smileMesh = new THREE.Mesh(smileGeo, mouthDarkMat);
    const smileZ = characterId === 'cow' || characterId === 'dog' ? -0.415 : -0.355;
    smileMesh.position.set(0, -0.102, smileZ);
    smileMesh.rotation.x = 0.14;
    headGroup.add(smileMesh);

    if (characterId === 'rabbit' || characterId === 'mouse') {
      // Cute paired white front buck teeth matching portrait smiles!
      [-0.017, 0.017].forEach((tx) => {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.032, 0.016), toothMat);
        tooth.position.set(tx, -0.108, smileZ - 0.008);
        headGroup.add(tooth);
      });
    } else if (characterId === 'cat') {
      // Tiny playful kitten fangs
      [-0.034, 0.034].forEach((tx) => {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.026, 6), toothMat);
        fang.rotation.x = Math.PI;
        fang.position.set(tx, -0.106, smileZ - 0.006);
        headGroup.add(fang);
      });
    }

    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 10), tongueMat);
    tongue.scale.set(characterId === 'dog' ? 1.35 : 1.2, characterId === 'dog' ? 1.05 : 0.58, 0.65);
    tongue.position.set(
      characterId === 'dog' ? 0.02 : 0,
      characterId === 'dog' ? -0.168 : -0.148,
      characterId === 'cow' || characterId === 'dog' ? -0.412 : -0.352
    );
    headGroup.add(tongue);
  }

  // Soft Forehead Curl Tuft (for Rabbit & Dog)
  if (characterId === 'rabbit' || characterId === 'dog') {
    const tuftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.01, 0.31, -0.02),
      new THREE.Vector3(-0.005, 0.39, -0.036),
      new THREE.Vector3(-0.03, 0.45, -0.044),
    ]);
    const tuft = new THREE.Mesh(new THREE.TubeGeometry(tuftCurve, 8, 0.038, 8, false), furMat);
    headGroup.add(tuft);
    const tuftTip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), furMat);
    tuftTip.scale.set(0.95, 1.32, 0.85);
    tuftTip.position.set(-0.034, 0.46, -0.045);
    tuftTip.rotation.z = 0.56;
    headGroup.add(tuftTip);
  }

  // Expressive Eyes Customized per Species (cat slit pupils, dog cream eyebrow dots, red panda spots)
  const eyes: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * (characterId === 'cow' ? 0.142 : 0.128), 0.05, -0.27);
    eyeSocket.rotation.y = -side * 0.16;

    const eyeballGroup = new THREE.Group();
    eyeSocket.add(eyeballGroup);
    eyes.push(eyeballGroup);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.104, 18, 16), scleraMat);
    sclera.scale.set(0.96, 1.08, 0.54);
    eyeballGroup.add(sclera);

    const irisDisc = new THREE.Mesh(new THREE.CircleGeometry(0.078, 24), irisMat);
    irisDisc.rotation.y = Math.PI;
    irisDisc.position.set(-side * 0.011, -0.004, -0.058);
    eyeballGroup.add(irisDisc);

    if (characterId === 'cat') {
      const catSlit = new THREE.Mesh(new THREE.CircleGeometry(0.048, 14), lashMat);
      catSlit.scale.set(0.36, 1.18, 1);
      catSlit.rotation.y = Math.PI;
      catSlit.position.set(-side * 0.011, -0.004, -0.059);
      eyeballGroup.add(catSlit);
    } else if (characterId === 'penguin') {
      const roundPupil = new THREE.Mesh(new THREE.CircleGeometry(0.046, 16), lashMat);
      roundPupil.rotation.y = Math.PI;
      roundPupil.position.set(-side * 0.011, -0.004, -0.059);
      eyeballGroup.add(roundPupil);
    }

    const sparkleBig = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), catchlightMat);
    sparkleBig.rotation.y = Math.PI;
    sparkleBig.position.set(-side * 0.028, 0.024, -0.06);
    eyeballGroup.add(sparkleBig);

    const sparkleSmall = new THREE.Mesh(new THREE.CircleGeometry(0.0095, 8), catchlightMat);
    sparkleSmall.rotation.y = Math.PI;
    sparkleSmall.position.set(side * 0.018, -0.024, -0.06);
    eyeballGroup.add(sparkleSmall);

    const sparkleTiny = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 8), catchlightMat);
    sparkleTiny.rotation.y = Math.PI;
    sparkleTiny.position.set(-side * 0.002, 0.036, -0.06);
    eyeballGroup.add(sparkleTiny);

    const lashRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.0075, 6, 18, Math.PI * 0.72),
      lashMat
    );
    lashRim.position.set(0, 0.014, -0.042);
    lashRim.rotation.z = Math.PI * 0.14;
    eyeballGroup.add(lashRim);

    [0, 1, 2].forEach((idx) => {
      const lash = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.036 - idx * 0.003, 6), lashMat);
      lash.position.set(side * (0.088 + idx * 0.007), 0.062 - idx * 0.016, -0.043);
      lash.rotation.z = -side * (0.56 + idx * 0.24);
      eyeballGroup.add(lash);
    });

    if (characterId === 'red_panda' || characterId === 'dog') {
      const browDot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), browMat);
      browDot.scale.set(characterId === 'red_panda' ? 1.45 : 1.3, 0.72, 0.58);
      browDot.position.set(side * 0.008, 0.11, -0.024);
      browDot.rotation.z = side * (characterId === 'red_panda' ? 0.35 : 0.22);
      eyeSocket.add(browDot);
    } else if (characterId !== 'penguin') {
      const brow = new THREE.Mesh(
        new THREE.TorusGeometry(0.122, 0.006, 6, 16, Math.PI * 0.42),
        browMat
      );
      brow.position.set(side * 0.004, 0.072, -0.03);
      brow.rotation.z = Math.PI * 0.29 + side * 0.05;
      eyeSocket.add(brow);
    }

    headGroup.add(eyeSocket);
  });

  // Whiskers for Rabbit, Mouse, Cat
  if (characterId === 'rabbit' || characterId === 'mouse' || characterId === 'cat') {
    [-1, 1].forEach((side) => {
      [-0.08, -0.112, -0.145].forEach((wy, idx) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.225, wy, -0.205),
          new THREE.Vector3(side * 0.41, wy + (idx === 0 ? 0.035 : idx === 2 ? -0.035 : 0), -0.15),
          new THREE.Vector3(side * 0.56, wy + (idx === 0 ? 0.06 : idx === 2 ? -0.06 : -0.01), -0.08),
        ]);
        const whisker = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.0042, 4, false), whiskerMat);
        headGroup.add(whisker);
      });
    });
  }

  // Character-Specific Ears / Horns
  const makeCharacterEar = (side: -1 | 1): THREE.Group => {
    const earPivot = new THREE.Group();

    if (characterId === 'rabbit') {
      const earProfile = [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(0.074, 0.09),
        new THREE.Vector2(0.132, 0.34),
        new THREE.Vector2(0.122, 0.56),
        new THREE.Vector2(0.072, 0.72),
        new THREE.Vector2(0.032, 0.77),
        new THREE.Vector2(0.001, 0.785),
      ];
      const outerEarGeo = new THREE.LatheGeometry(earProfile, 18);
      outerEarGeo.scale(1.0, 1.0, 0.48);
      const innerProfile = [
        new THREE.Vector2(0.001, 0.09),
        new THREE.Vector2(0.054, 0.16),
        new THREE.Vector2(0.084, 0.36),
        new THREE.Vector2(0.074, 0.55),
        new THREE.Vector2(0.038, 0.68),
        new THREE.Vector2(0.001, 0.71),
      ];
      const innerEarGeo = new THREE.LatheGeometry(innerProfile, 16);
      innerEarGeo.scale(1.0, 1.0, 0.25);

      earPivot.position.set(side * 0.13, 0.26, 0.02);
      const outer = new THREE.Mesh(outerEarGeo, furMat);
      outer.castShadow = true;
      earPivot.add(outer);
      const inner = new THREE.Mesh(innerEarGeo, innerEarMat);
      inner.position.set(0, 0, -0.044);
      earPivot.add(inner);
      earPivot.rotation.z = -side * 0.24;
      earPivot.rotation.x = 0.12;
      return earPivot;
    }

    if (characterId === 'mouse') {
      // Big unmistakable round grey saucer mouse ears with rosy pink interior!
      earPivot.position.set(side * 0.23, 0.25, -0.01);
      const outerDisk = new THREE.Mesh(new THREE.SphereGeometry(0.225, 20, 16), furMat);
      outerDisk.scale.set(1.0, 1.0, 0.34);
      outerDisk.position.set(side * 0.09, 0.08, 0);
      outerDisk.castShadow = true;
      earPivot.add(outerDisk);

      const innerDisk = new THREE.Mesh(new THREE.SphereGeometry(0.162, 18, 14), innerEarMat);
      innerDisk.scale.set(1.0, 1.0, 0.26);
      innerDisk.position.set(side * 0.09, 0.08, -0.046);
      earPivot.add(innerDisk);
      return earPivot;
    }

    if (characterId === 'cat' || characterId === 'red_panda') {
      // Cat: pointed triangular ears with dark ginger tips. Red panda: rounded white-rimmed bear ears.
      if (characterId === 'red_panda') {
        earPivot.position.set(side * 0.22, 0.25, -0.01);
        const outerRound = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), accentMat);
        outerRound.scale.set(1.05, 1.05, 0.42);
        outerRound.position.set(0, 0.06, 0);
        outerRound.castShadow = true;
        earPivot.add(outerRound);

        const innerDark = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), pawPadMat);
        innerDark.scale.set(1.0, 1.0, 0.3);
        innerDark.position.set(0, 0.05, -0.038);
        earPivot.add(innerDark);
        return earPivot;
      }

      earPivot.position.set(side * 0.2, 0.25, -0.02);
      const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.3, 12), furMat);
      outerCone.scale.set(1.0, 1.0, 0.56);
      outerCone.position.set(0, 0.1, 0);
      outerCone.castShadow = true;
      earPivot.add(outerCone);

      const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.11, 10), accentMat);
      earTip.scale.set(1.0, 1.0, 0.56);
      earTip.position.set(0, 0.21, 0);
      earPivot.add(earTip);

      const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.19, 10), innerEarMat);
      innerCone.scale.set(1.0, 1.0, 0.38);
      innerCone.position.set(0, 0.08, -0.038);
      earPivot.add(innerCone);
      earPivot.rotation.z = -side * 0.38;
      earPivot.rotation.x = 0.08;
      return earPivot;
    }

    if (characterId === 'dog') {
      // Feathered chocolate-brown floppy mountain puppy ears curving gracefully down by cheeks
      earPivot.position.set(side * 0.255, 0.19, -0.01);
      const earDrop = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.29, 8, 14), accentMat);
      earDrop.scale.set(0.95, 1.0, 0.58);
      earDrop.position.set(side * 0.075, -0.15, 0.02);
      earDrop.rotation.z = side * 0.34;
      earDrop.castShadow = true;
      earPivot.add(earDrop);
      const earTipPuff = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), accentMat);
      earTipPuff.scale.set(1.05, 0.9, 0.58);
      earTipPuff.position.set(side * 0.14, -0.29, 0.02);
      earPivot.add(earTipPuff);
      return earPivot;
    }

    if (characterId === 'cow') {
      // Plush horizontal spotted cow ears with pink interiors + dangling shiny golden brass bell + curved smooth baby horns!
      earPivot.position.set(side * 0.275, 0.16, 0);
      const cowEar = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), accentMat);
      cowEar.scale.set(1.55, 0.66, 0.48);
      cowEar.position.set(side * 0.105, -0.02, 0);
      cowEar.rotation.z = side * 0.2;
      cowEar.castShadow = true;
      earPivot.add(cowEar);

      const cowInnerEar = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), innerEarMat);
      cowInnerEar.scale.set(1.38, 0.46, 0.32);
      cowInnerEar.position.set(side * 0.105, -0.025, -0.042);
      cowInnerEar.rotation.z = side * 0.2;
      earPivot.add(cowInnerEar);

      if (side === -1) {
        // Hanging brass ring + classic alpine cowbell on left ear (matching portrait!)
        const bellRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 12), goldBellMat);
        bellRing.position.set(side * 0.13, -0.08, -0.015);
        earPivot.add(bellRing);
        const bellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.056, 0.088, 14), goldBellMat);
        bellBody.position.set(side * 0.13, -0.145, -0.015);
        bellBody.castShadow = true;
        earPivot.add(bellBody);
        const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), goldBellMat);
        clapper.position.set(side * 0.13, -0.194, -0.015);
        earPivot.add(clapper);
      }

      // Smooth gently curved rounded cream calf horn
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.085, 0.11, -0.02),
        new THREE.Vector3(-side * 0.115, 0.2, -0.025),
        new THREE.Vector3(-side * 0.078, 0.275, -0.03),
      ]);
      const hornMesh = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 10, 0.04, 10, false), tasselMat);
      hornMesh.castShadow = true;
      earPivot.add(hornMesh);
      const hornTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), tasselMat);
      hornTip.position.set(-side * 0.078, 0.275, -0.03);
      earPivot.add(hornTip);
      return earPivot;
    }

    // Penguin: cute yellow rockhopper crest feathers peeking beneath the winter beanie!
    earPivot.position.set(side * 0.19, 0.22, -0.05);
    const crestTuft = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 7), browMat);
    crestTuft.position.set(side * 0.04, 0.04, 0);
    crestTuft.rotation.z = -side * 0.72;
    earPivot.add(crestTuft);
    return earPivot;
  };

  const leftEar = makeCharacterEar(-1);
  const rightEar = makeCharacterEar(1);
  headGroup.add(leftEar, rightEar);

  rabbitGroup.add(headGroup);

  // 4. Wearable Twin-Thruster Sky Rocket Jetpack (visible during Rocket Flight power-up)
  const rocketPack = new THREE.Group();
  rocketPack.position.set(0, 0.78, 0.34);
  rocketPack.rotation.x = -0.98;
  rocketPack.visible = false;

  const boostTex = getBoostDetailTextures();
  const packPlateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.62 });
  const tubeCrimsonMat = new THREE.MeshPhysicalMaterial({
    color: boostTex ? 0xffffff : 0xdc2626,
    ...(boostTex ? { map: boostTex.rocketHullMap, bumpMap: boostTex.rocketHullBump, bumpScale: 0.025 } : {}),
    roughness: 0.2,
    metalness: 0.45,
    clearcoat: 0.9,
  });
  const coneGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.85 });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.26, metalness: 0.92 });
  const copperThroatMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.3,
    metalness: 0.85,
    emissive: 0xea580c,
    emissiveIntensity: 0.75,
  });
  const nozzleCoreGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const flameHaloMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const flameTongueMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const flameMidMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.92,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
  });
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });

  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.12), packPlateMat);
  rocketPack.add(backPlate);

  // Central pressurized manifold core + glowing plasma gauge window + brass fuel bridges
  const coreHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.44, 14), nozzleMat);
  coreHousing.position.set(0, 0.02, 0.1);
  rocketPack.add(coreHousing);

  const coreCollarTop = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.016, 8, 16), coneGoldMat);
  coreCollarTop.rotation.x = Math.PI / 2;
  coreCollarTop.position.set(0, 0.17, 0.1);
  rocketPack.add(coreCollarTop);

  const coreCollarBot = coreCollarTop.clone();
  coreCollarBot.position.y = -0.13;
  rocketPack.add(coreCollarBot);

  const corePlasmaMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const coreGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.24, 12), corePlasmaMat);
  coreGauge.position.set(0, 0.02, 0.11);
  rocketPack.add(coreGauge);

  // Horizontal copper cross-manifold pipes + rear telemetry fuel-bar LEDs facing camera
  [-0.14, 0.14].forEach((py) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), copperThroatMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, 0.09);
    rocketPack.add(pipe);
  });
  for (let b = 0; b < 3; b++) {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.024, 0.022),
      new THREE.MeshBasicMaterial({ color: b === 2 ? 0xfde047 : 0x38bdf8 })
    );
    led.position.set(0, -0.055 + b * 0.068, 0.195);
    rocketPack.add(led);
  }

  // Central aerodynamic dorsal tail fin
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0, -0.2);
  dorsalShape.lineTo(0.18, -0.28);
  dorsalShape.lineTo(0.09, 0.24);
  dorsalShape.lineTo(0, 0.28);
  dorsalShape.closePath();
  const dorsalFin = new THREE.Mesh(
    new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }),
    coneGoldMat
  );
  dorsalFin.rotation.y = -Math.PI / 2;
  dorsalFin.position.set(0.016, 0.04, 0.15);
  rocketPack.add(dorsalFin);

  // Harness straps hugging hero shoulders + gold clasp buckles
  [-0.18, 0.18].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 6, 14, Math.PI * 0.9), packPlateMat);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(sx, 0.04, -0.18);
    rocketPack.add(strap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.03), coneGoldMat);
    buckle.position.set(sx, 0.18, -0.02);
    rocketPack.add(buckle);
  });

  // Shared swept delta side-winglet shape for rich flying silhouette
  const wingletShape = new THREE.Shape();
  wingletShape.moveTo(0, 0.16);
  wingletShape.lineTo(0.46, -0.16);
  wingletShape.lineTo(0.42, -0.28);
  wingletShape.lineTo(0, -0.2);
  wingletShape.closePath();
  const wingletGeo = new THREE.ExtrudeGeometry(wingletShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });

  const rocketFlames: THREE.Mesh[] = [];
  const rocketRings: THREE.Mesh[] = [];
  const rocketGlows: THREE.Mesh[] = [];

  [-0.18, 0.18].forEach((rx) => {
    const side = Math.sign(rx);
    const thr = new THREE.Group();
    thr.position.set(rx, 0.02, 0.1);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.64, 18), tubeCrimsonMat);
    body.castShadow = true;
    thr.add(body);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.08, 18), steelRingMat);
    band.position.y = 0.08;
    thr.add(band);

    const upperTrim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 18), coneGoldMat);
    upperTrim.rotation.x = Math.PI / 2;
    upperTrim.position.y = 0.28;
    thr.add(upperTrim);

    // Side cooling vent louvers along barrel
    for (let v = 0; v < 3; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.1), copperThroatMat);
      vent.position.set(side * 0.118, -0.02 - v * 0.065, 0.02);
      thr.add(vent);
    }

    const heatCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.114, 0.075, 16), copperThroatMat);
    heatCollar.position.y = -0.28;
    thr.add(heatCollar);

    // Sculpted nose cone + glowing plasma intake ring
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.122, 0.26, 18), coneGoldMat);
    nose.position.y = 0.44;
    thr.add(nose);

    const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.015, 8, 16), corePlasmaMat);
    intakeRing.rotation.x = Math.PI / 2;
    intakeRing.position.y = 0.34;
    thr.add(intakeRing);

    // Side air-ram intake scoop & angled vernier attitude nozzle
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.14, 0.088), steelRingMat);
    scoop.position.set(side * 0.115, 0.22, -0.025);
    thr.add(scoop);
    const vernier = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.085, 8), nozzleMat);
    vernier.rotation.z = side * 0.65;
    vernier.position.set(side * 0.135, -0.26, 0.05);
    thr.add(vernier);

    // Curved braided fuel hose linking core manifold to lower thruster collar
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 6, 12, Math.PI * 0.9), copperThroatMat);
    hose.rotation.y = side > 0 ? 0 : Math.PI;
    hose.position.set(-side * 0.06, -0.18, 0.08);
    thr.add(hose);

    // Swept aerodynamic delta winglet + gold leading-edge trim + glowing navigation tip light
    const winglet = new THREE.Mesh(wingletGeo, tubeCrimsonMat);
    winglet.scale.x = side;
    winglet.position.set(side * 0.08, -0.02, -0.016);
    winglet.rotation.y = side * 0.12;
    thr.add(winglet);

    const leadTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.028, 0.044), coneGoldMat);
    leadTrim.position.set(side * 0.31, -0.02, -0.024);
    leadTrim.rotation.z = -side * 0.59;
    thr.add(leadTrim);

    const navTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 10, 8),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0x38bdf8 : 0xfde047 })
    );
    navTip.position.set(side * 0.52, -0.23, 0);
    thr.add(navTip);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.22), coneGoldMat);
    fin.position.set(side * 0.11, -0.18, 0.04);
    fin.rotation.z = -side * 0.25;
    thr.add(fin);

    // Sculpted converging-diverging rocket bell + glowing combustion chamber throat
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.132, 0.15, 16), nozzleMat);
    bell.position.y = -0.37;
    thr.add(bell);

    const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.015, 8, 16), copperThroatMat);
    bellRim.rotation.x = Math.PI / 2;
    bellRim.position.y = -0.445;
    thr.add(bellRim);

    const throatDisk = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), nozzleCoreGlowMat.clone());
    throatDisk.scale.set(1, 0.55, 1);
    throatDisk.position.y = -0.43;
    thr.add(throatDisk);
    rocketGlows.push(throatDisk);

    // Layer 1: Deep crimson-orange outer thermal heat sheath
    const haloFlame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.72, 14), flameHaloMat);
    haloFlame.rotation.x = Math.PI;
    haloFlame.position.y = -1.28;
    thr.add(haloFlame);
    rocketFlames.push(haloFlame);

    // Layer 2: Fiery orange primary exhaust plume
    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.155, 1.4, 14), flameOuterMat);
    outerFlame.rotation.x = Math.PI;
    outerFlame.position.y = -1.12;
    thr.add(outerFlame);
    rocketFlames.push(outerFlame);

    // Layer 3: Six radial flickering turbulent flame tongues splayed around nozzle bell
    for (let t = 0; t < 6; t++) {
      const ang = (t * Math.PI) / 3 + (rx < 0 ? 0.28 : -0.28);
      const tongue = new THREE.Mesh(
        new THREE.ConeGeometry(0.052 + (t % 2) * 0.012, 0.56 + (t % 2) * 0.16, 8),
        t % 2 === 0 ? flameTongueMat : flameMidMat
      );
      tongue.position.set(Math.cos(ang) * 0.088, -0.74 - (t % 2) * 0.05, Math.sin(ang) * 0.088);
      tongue.rotation.x = Math.PI + Math.sin(ang) * 0.26;
      tongue.rotation.z = -Math.cos(ang) * 0.26;
      thr.add(tongue);
      rocketFlames.push(tongue);
    }

    // Layer 4: Intense golden-yellow plasma jet
    const midFlame = new THREE.Mesh(new THREE.ConeGeometry(0.102, 0.98, 12), flameMidMat);
    midFlame.rotation.x = Math.PI;
    midFlame.position.y = -0.92;
    thr.add(midFlame);
    rocketFlames.push(midFlame);

    // Layer 5: White-gold supersonic Mach needle core at nozzle exit
    const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.56, 10), flameCoreMat);
    innerFlame.rotation.x = Math.PI;
    innerFlame.position.y = -0.7;
    thr.add(innerFlame);
    rocketFlames.push(innerFlame);

    // Layer 6: Standing incandescent Mach shock-diamond nodes inside the exhaust plume
    for (let d = 0; d < 3; d++) {
      const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.072 - d * 0.012, 0), flameCoreMat);
      diamond.scale.set(0.85, 1.45, 0.85);
      diamond.position.y = -0.62 - d * 0.28;
      thr.add(diamond);
      rocketFlames.push(diamond);
    }

    // Layer 7: 4 Traveling supersonic Mach shock rings along the exhaust axis
    for (let r = 0; r < 4; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.112 - r * 0.013, 0.02, 8, 16), shockRingMat.clone());
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.54 - r * 0.26;
      thr.add(ring);
      rocketRings.push(ring);
    }

    rocketPack.add(thr);
  });

  rabbitGroup.add(rocketPack);
  root.add(rabbitGroup);

  // Protective Cyan Shield Bubble Dome around the rider & sled
  const shieldBubble = new THREE.Group();
  shieldBubble.position.set(0, 0.78, 0);
  shieldBubble.visible = false;

  const shieldShellMat = new THREE.MeshPhysicalMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const shieldShell = new THREE.Mesh(new THREE.SphereGeometry(1.18, 24, 18), shieldShellMat);
  shieldBubble.add(shieldShell);

  const shieldRingMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shieldEq1 = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.028, 8, 36), shieldRingMat);
  shieldEq1.rotation.x = Math.PI * 0.42;
  shieldBubble.add(shieldEq1);

  const shieldEq2 = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.024, 8, 36), shieldRingMat);
  shieldEq2.rotation.y = Math.PI * 0.38;
  shieldEq2.rotation.x = -Math.PI * 0.26;
  shieldBubble.add(shieldEq2);
  root.add(shieldBubble);

  // Orbiting Magnetic Coin Collector Field around the sled base
  const magnetAura = new THREE.Group();
  magnetAura.position.set(0, 0.36, 0);
  magnetAura.visible = false;

  const magGoldMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const magRedMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const magInnerRing = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.032, 8, 32), magGoldMat);
  magInnerRing.rotation.x = Math.PI / 2;
  magnetAura.add(magInnerRing);

  const magOuterRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.024, 8, 32), magRedMat);
  magOuterRing.rotation.x = Math.PI / 2;
  magOuterRing.position.y = 0.08;
  magnetAura.add(magOuterRing);
  root.add(magnetAura);

  // Detailed Sculpted Golden Sky-Glider Wings attached to hero's back (animated flapping while gliding)
  const gliderWings = new THREE.Group();
  gliderWings.position.set(0, 0.74, 0.25);
  gliderWings.visible = false;

  const wingGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.78,
    clearcoat: 0.95,
  });
  const wingFeatherMat = new THREE.MeshStandardMaterial({
    color: boostTex ? 0xffffff : 0xfffbeb,
    ...(boostTex ? { map: boostTex.goldenFeatherMap, bumpMap: boostTex.goldenFeatherBump, bumpScale: 0.024 } : {}),
    emissive: 0xf59e0b,
    emissiveIntensity: 0.24,
    roughness: 0.28,
    metalness: 0.28,
  });
  const wingTipGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const wingGemMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const wingTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.3, metalness: 0.7 });

  // Central sculpted royal-gold & cobalt flight harness crest with glowing sky crystal & double halos
  const crestBack = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 1), wingGoldMat);
  crestBack.scale.set(0.95, 1.38, 0.5);
  gliderWings.add(crestBack);

  const crestTrim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 8, 22), wingTrimMat);
  crestTrim.scale.set(0.9, 1.28, 0.8);
  crestTrim.position.z = 0.06;
  gliderWings.add(crestTrim);

  const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), wingGemMat);
  crestGem.scale.set(0.85, 1.28, 0.58);
  crestGem.position.z = 0.095;
  gliderWings.add(crestGem);

  const crestHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.016, 6, 28),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.76 })
  );
  crestHalo.position.z = 0.02;
  gliderWings.add(crestHalo);

  const crestHaloInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.011, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.62 })
  );
  crestHaloInner.position.z = 0.05;
  gliderWings.add(crestHaloInner);

  // Sculpted shoulder straps anchoring the winged crest to the hero's back
  [-0.14, 0.14].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 12, Math.PI * 0.85), wingTrimMat);
    strap.rotation.y = Math.PI / 2;
    strap.position.set(sx, 0.03, -0.14);
    gliderWings.add(strap);
  });

  // Smooth tapered curved feather blade shape (shared across all feathers)
  const makeFeatherGeo = (len: number, width: number) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, width * 0.42);
    sh.quadraticCurveTo(len * 0.55, width * 0.65, len, 0);
    sh.quadraticCurveTo(len * 0.58, -width * 0.52, 0, -width * 0.42);
    sh.closePath();
    return new THREE.ExtrudeGeometry(sh, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
  };

  const buildHeroWing = (side: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.16, 0.02, 0);

    // Ornate circular shoulder hinge medallion
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 14), wingTrimMat);
    hinge.rotation.x = Math.PI / 2;
    wing.add(hinge);
    const hingeCap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), wingTipGlowMat);
    hingeCap.position.z = 0.04;
    wing.add(hingeCap);

    // Curved sculpted leading-edge golden wing armor spar
    const sparShape = new THREE.Shape();
    sparShape.moveTo(0, 0.08);
    sparShape.quadraticCurveTo(0.62, 0.42, 1.38, 0.24);
    sparShape.quadraticCurveTo(0.75, 0.16, 0, -0.08);
    sparShape.closePath();
    const spar = new THREE.Mesh(
      new THREE.ExtrudeGeometry(sparShape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 }),
      wingGoldMat
    );
    spar.scale.x = side;
    spar.position.z = -0.022;
    wing.add(spar);

    // Glowing cyan wind-energy conduit nodes tucked along leading spar
    for (let n = 0; n < 3; n++) {
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.044 - n * 0.005, 0), wingGemMat);
      node.scale.set(1.4, 0.65, 0.65);
      node.position.set(side * (0.42 + n * 0.32), 0.24 + n * 0.035 - n * n * 0.022, 0.035);
      node.rotation.z = side * (0.3 - n * 0.14);
      wing.add(node);
    }

    // Tier 1: 7 long sweeping sculpted primary flight feathers with glowing golden tips
    for (let f = 0; f < 7; f++) {
      const len = 1.38 - f * 0.135;
      const feather = new THREE.Mesh(makeFeatherGeo(len, 0.23 - f * 0.012), f % 2 === 0 ? wingFeatherMat : wingGoldMat);
      feather.scale.x = side;
      feather.position.set(side * (0.14 + f * 0.05), 0.14 - f * 0.082, -0.012 + f * 0.008);
      feather.rotation.z = side * (0.31 - f * 0.15);
      wing.add(feather);

      if (f < 4) {
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), wingTipGlowMat);
        const angle = side * (0.31 - f * 0.15);
        tip.position.set(
          feather.position.x + Math.cos(angle) * side * (len * 0.96),
          feather.position.y + Math.sin(angle) * len * 0.96,
          feather.position.z + 0.018
        );
        wing.add(tip);
      }
    }

    // Tier 2: 5 shorter overlapping cream-gold secondary covert feathers for lush depth
    for (let c = 0; c < 5; c++) {
      const clen = 0.78 - c * 0.075;
      const covert = new THREE.Mesh(makeFeatherGeo(clen, 0.19), c % 2 === 0 ? wingFeatherMat : wingGoldMat);
      covert.scale.x = side;
      covert.position.set(side * (0.1 + c * 0.072), 0.1 - c * 0.058, 0.034 + c * 0.004);
      covert.rotation.z = side * (0.27 - c * 0.14);
      wing.add(covert);
    }

    // Tier 3: 4 ornate cobalt-and-gold armored shoulder scale coverts
    for (let s = 0; s < 4; s++) {
      const slen = 0.36 - s * 0.035;
      const scalePlate = new THREE.Mesh(makeFeatherGeo(slen, 0.13), s % 2 === 0 ? wingTrimMat : wingGoldMat);
      scalePlate.scale.x = side;
      scalePlate.position.set(side * (0.06 + s * 0.075), 0.12 - s * 0.042, 0.058 + s * 0.003);
      scalePlate.rotation.z = side * (0.24 - s * 0.12);
      wing.add(scalePlate);
    }

    // Sparkling cyan wind-crystal accent along wingtip
    const tipCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), wingGemMat);
    tipCrystal.scale.set(1.6, 0.55, 0.55);
    tipCrystal.position.set(side * 1.44, 0.29, 0.02);
    tipCrystal.rotation.z = side * 0.24;
    wing.add(tipCrystal);

    return wing;
  };

  const gliderLeftWing = buildHeroWing(-1);
  const gliderRightWing = buildHeroWing(1);
  gliderWings.add(gliderLeftWing);
  gliderWings.add(gliderRightWing);
  rabbitGroup.add(gliderWings);

  // Electric Thunder Overdrive Aura (cracking violet & gold speed rings around rider)
  const overdriveAura = new THREE.Group();
  overdriveAura.position.set(0, 0.66, 0);
  overdriveAura.visible = false;

  const odVioletMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const odYellowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const odRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.036, 8, 28), odVioletMat);
  odRing1.rotation.x = Math.PI * 0.35;
  overdriveAura.add(odRing1);

  const odRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.03, 8, 28), odYellowMat);
  odRing2.rotation.x = -Math.PI * 0.28;
  odRing2.rotation.y = Math.PI * 0.4;
  overdriveAura.add(odRing2);

  for (let b = 0; b < 4; b++) {
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), odYellowMat);
    const ang = (b / 4) * Math.PI * 2;
    spark.position.set(Math.cos(ang) * 1.18, Math.sin(ang * 2) * 0.22, Math.sin(ang) * 1.18);
    overdriveAura.add(spark);
  }
  root.add(overdriveAura);

  return {
    root,
    sledGroup,
    rabbitGroup,
    headGroup,
    leftEar,
    rightEar,
    leftArm,
    rightArm,
    eyes,
    scarfTail,
    tailMesh,
    rocketPack,
    rocketFlames,
    rocketRings,
    rocketGlows,
    shieldBubble,
    magnetAura,
    gliderWings,
    gliderLeftWing,
    gliderRightWing,
    overdriveAura,
    bodyMaterials,
  };
}

const _nepaliGateProtoCache = new Map<number, THREE.Group>();
_sharedCacheResetters.push(() => {
  _nepaliGateProtoCache.clear();
});

export function createNepaliGate(textures: ProceduralTextureSet, width = 8.4): THREE.Group {
  const cached = _nepaliGateProtoCache.get(width);
  if (cached) {
    return cached.clone(true);
  }
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xffffff,
    roughness: 0.78,
  });
  const carvedWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c2d16,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.72,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x78716c,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.9,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.52,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.78,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6c7a9, roughness: 0.9 });

  const lanternMat = markShared(
    new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xff7b1c,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    })
  );

  const halfW = width * 0.5;
  [-halfW, halfW].forEach((px) => {
    // Stepped carved stone lotus plinth
    const plinthLow = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.15), stoneMat);
    plinthLow.position.set(px, 0.21, 0);
    plinthLow.castShadow = true;
    plinthLow.receiveShadow = true;
    group.add(plinthLow);

    const plinthMid = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.48, 0.86), stoneMat);
    plinthMid.position.set(px, 0.66, 0);
    plinthMid.castShadow = true;
    group.add(plinthMid);

    // Timber pillar with decorative brass collar rings
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 5.8, 12), woodMat);
    post.position.set(px, 3.6, 0);
    post.castShadow = true;
    group.add(post);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 6, 14), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(px, 5.75, 0);
    group.add(collar);

    const baseCollar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 14), goldMat);
    baseCollar.rotation.x = Math.PI / 2;
    baseCollar.position.set(px, 0.96, 0);
    group.add(baseCollar);

    // Angled carved Tundal roof strut
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.22), carvedWoodMat);
    strut.position.set(px - Math.sign(px) * 0.45, 5.75, 0);
    strut.rotation.z = Math.sign(px) * 0.65;
    group.add(strut);

    // Warm glowing hanging brass-capped temple lantern flanking each gate pillar
    const lx = px - Math.sign(px) * 0.92;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 5), goldMat);
    cord.position.set(lx, 5.65, 0.08);
    group.add(cord);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 8), goldMat);
    lanternCap.position.set(lx, 5.42, 0.08);
    group.add(lanternCap);
    const lanternOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lanternMat);
    lanternOrb.scale.set(1, 1.24, 1);
    lanternOrb.position.set(lx, 5.20, 0.08);
    group.add(lanternOrb);
    const lanternFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.04, 0.12, 8), goldMat);
    lanternFoot.position.set(lx, 4.94, 0.08);
    group.add(lanternFoot);
  });

  // Double carved crossbeams + lattice frieze
  const beamLower = new THREE.Mesh(new THREE.BoxGeometry(width + 1.6, 0.36, 0.48), carvedWoodMat);
  beamLower.position.set(0, 6.02, 0);
  beamLower.castShadow = true;
  group.add(beamLower);

  const beamUpper = new THREE.Mesh(new THREE.BoxGeometry(width + 2.2, 0.34, 0.68), woodMat);
  beamUpper.position.set(0, 6.38, 0);
  beamUpper.castShadow = true;
  group.add(beamUpper);

  // Carved crimson & gold central Torana lintel plaque facing both approaching and rear views
  const plaqueRim = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.66, 0.78), goldMat);
  plaqueRim.position.set(0, 6.26, 0);
  group.add(plaqueRim);
  const plaqueFace = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.48, 0.82), roofMat);
  plaqueFace.position.set(0, 6.26, 0);
  group.add(plaqueFace);
  const plaqueGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
  plaqueGem.position.set(0, 6.26, 0.44);
  group.add(plaqueGem);

  // Sloped Nepali Pagoda Tile Roof + Corner Ridge Finials + Central Golden Gajur Finial
  const roofLower = new THREE.Mesh(new THREE.BoxGeometry(width + 3.0, 0.24, 1.55), roofMat);
  roofLower.position.set(0, 6.66, 0);
  roofLower.castShadow = true;
  group.add(roofLower);

  const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(width + 2.2, 0.24, 0.85), roofMat);
  roofRidge.position.set(0, 6.88, 0);
  group.add(roofRidge);

  [-1, 1].forEach((side) => {
    const endFinial = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.44, 8), goldMat);
    endFinial.position.set(side * (width * 0.5 + 0.96), 7.16, 0);
    endFinial.rotation.z = -side * 0.24;
    group.add(endFinial);
  });

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 10), goldMat);
  finial.position.set(0, 7.32, 0);
  group.add(finial);

  // Hanging rope cord + 5-color printed Lungta Prayer Flags
  const flagColors = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xfacc15];
  const flagMats = flagColors.map(
    (col) =>
      new THREE.MeshStandardMaterial({
        map: textures.prayerFlagMap,
        color: col,
        roughness: 0.86,
        side: THREE.DoubleSide,
      })
  );

  const ropeCurvePoints: THREE.Vector3[] = [];
  for (let s = 0; s <= 12; s++) {
    const t = s / 12;
    const rx = -halfW + 0.3 + t * (width - 0.6);
    const sag = Math.sin(t * Math.PI) * 0.42;
    ropeCurvePoints.push(new THREE.Vector3(rx, 5.78 - sag, 0.14));
  }
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropeCurvePoints), 16, 0.022, 4, false),
    ropeMat
  );
  group.add(rope);

  const flagCount = 15;
  const flagGeo = new THREE.PlaneGeometry(0.36, 0.42);
  for (let i = 0; i < flagCount; i++) {
    const t = (i + 0.5) / flagCount;
    const fx = -halfW + 0.45 + t * (width - 0.9);
    const sag = Math.sin(t * Math.PI) * 0.42;
    const flag = new THREE.Mesh(flagGeo, flagMats[i % flagMats.length]);
    flag.position.set(fx, 5.54 - sag, 0.15);
    flag.rotation.z = (t - 0.5) * 0.12;
    flag.rotation.x = 0.08 + (i % 3) * 0.04;
    group.add(flag);
  }

  markTreeShared(group);
  _nepaliGateProtoCache.set(width, group);
  return group.clone(true);
}

const _nepaliHouseProtoCache = new Map<string, THREE.Group>();
_sharedCacheResetters.push(() => {
  _nepaliHouseProtoCache.clear();
});

export function createNepaliHouse(
  textures: ProceduralTextureSet,
  width = 5.4,
  length = 10,
  roofY = 3.2,
  roadsideDecor = false
): THREE.Group {
  const cacheKey = `${width}_${length}_${roofY}_${roadsideDecor ? 1 : 0}`;
  const cached = _nepaliHouseProtoCache.get(cacheKey);
  if (cached) {
    return cached.clone(true);
  }
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d6, roughness: 0.86 });
  const brickBaseMat = new THREE.MeshStandardMaterial({
    map: textures.brickWallMap,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xffffff,
    roughness: 0.84,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xffffff,
    roughness: 0.7,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x452212, roughness: 0.72 });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.52,
    roughness: 0.22,
    metalness: 0.2,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: roadsideDecor ? 0xa83e28 : 0x334155,
    roughness: 0.65,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoadMap,
    color: 0x64748b,
    roughness: 0.84,
  });
  const flowerLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.78 });

  const baseH = roofY * 0.44;
  const upperH = roofY - baseH - 0.26;

  // Stepped stone foundation plinth & entrance stoop
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 0.3, length - 0.08), stoneMat);
  plinth.position.y = 0.15;
  plinth.receiveShadow = true;
  group.add(plinth);

  const base = new THREE.Mesh(new THREE.BoxGeometry(width - 0.38, baseH, length - 0.38), brickBaseMat);
  base.position.y = baseH * 0.5 + 0.16;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Brick/stone decorative belt cornice between ground & upper floor
  const belt = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.14, length - 0.2), darkWoodMat);
  belt.position.y = baseH + 0.16;
  group.add(belt);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.56, upperH, length - 0.56), wallMat);
  upper.position.y = baseH + upperH * 0.5 + 0.14;
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  // Timber balcony/cornice beams + wide slate/terracotta roof deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, 0.28, length + 0.16), timberMat);
  deck.position.y = roofY - 0.14;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const slateTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.46, 0.16, length + 0.34), roofMat);
  slateTop.position.y = roofY - 0.02;
  slateTop.receiveShadow = true;
  group.add(slateTop);

  // Carved Newari Lattice Windows (Ankhijhyal) with projecting sills, cross-lattice, flower boxes & ground doors
  [-1, 1].forEach((side) => {
    for (let zOff = -length * 0.3; zOff <= length * 0.31; zOff += length * 0.3) {
      const winY = baseH + upperH * 0.5 + 0.12;
      const winX = side * (width * 0.5 - 0.27);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 1.02), darkWoodMat);
      frame.position.set(winX, winY, zOff);
      group.add(frame);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.74), warmGlassMat);
      pane.position.set(winX, winY, zOff);
      group.add(pane);

      // Detailed horizontal + vertical Newari lattice muntins
      const barH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.76), timberMat);
      barH.position.copy(pane.position);
      group.add(barH);

      [-0.18, 0.18].forEach((vz) => {
        const barV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.74, 0.06), timberMat);
        barV.position.set(winX, winY, zOff + vz);
        group.add(barV);
      });

      // Carved stone/timber windowsill + miniature marigold flower box
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 1.1), darkWoodMat);
      sill.position.set(winX + side * 0.04, winY - 0.5, zOff);
      group.add(sill);

      const planter = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.66), flowerLeafMat);
      planter.position.set(winX + side * 0.1, winY - 0.38, zOff);
      group.add(planter);

      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), marigoldMat);
      bloom.position.set(winX + side * 0.12, winY - 0.28, zOff);
      group.add(bloom);
    }

    // Ground-floor carved entrance door + timber porch canopy + porch steps on middle bay
    const doorX = side * (width * 0.5 - 0.19);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, baseH * 0.88, 1.15), darkWoodMat);
    doorFrame.position.set(doorX, baseH * 0.44 + 0.16, 0);
    group.add(doorFrame);

    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, baseH * 0.78, 0.86), timberMat);
    doorLeaf.position.set(doorX + side * 0.02, baseH * 0.4 + 0.16, 0);
    group.add(doorLeaf);

    const doorEave = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 1.65), roofMat);
    doorEave.position.set(doorX + side * 0.28, baseH + 0.08, 0);
    doorEave.rotation.z = -side * 0.22;
    group.add(doorEave);

    const step = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 1.4), stoneMat);
    step.position.set(doorX + side * 0.24, 0.09, 0);
    group.add(step);

    // Ground-floor brick arched/framed side windows
    [-length * 0.28, length * 0.28].forEach((gz) => {
      const gWin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.64, 0.66), warmGlassMat);
      gWin.position.set(doorX, baseH * 0.58 + 0.16, gz);
      group.add(gWin);
      const gFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.82), darkWoodMat);
      gFrame.position.set(doorX - side * 0.02, baseH * 0.58 + 0.16, gz);
      group.add(gFrame);
    });

    // Timber corner & mid veranda pillars
    [-length * 0.44, length * 0.44].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, roofY - 0.18, 8), darkWoodMat);
      col.position.set(side * (width * 0.5 - 0.06), (roofY - 0.18) * 0.5, pz);
      group.add(col);
    });
  });

  // End-wall (+Z / -Z) carved Newari projecting Sanjhya bay window, ground window & hanging lantern for approaching view
  [-1, 1].forEach((zSide) => {
    const endWallZ = zSide * (length * 0.5 - 0.22);
    const upperWallZ = zSide * (length * 0.5 - 0.28);

    // Ground brick facade window + wooden shutter trim
    const gFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.82, 0.16), darkWoodMat);
    gFrame.position.set(0, baseH * 0.56 + 0.16, endWallZ);
    group.add(gFrame);
    const gPane = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.62, 0.18), warmGlassMat);
    gPane.position.set(0, baseH * 0.56 + 0.16, endWallZ);
    group.add(gPane);

    // Projecting upper-floor Newari Sanjhya triple-bay wooden window + carved eave hood + marigold flower box
    const bayY = baseH + upperH * 0.52 + 0.12;
    const bayBack = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.08, 0.36), darkWoodMat);
    bayBack.position.set(0, bayY, upperWallZ + zSide * 0.12);
    group.add(bayBack);

    const bayHood = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.14, 0.58), roofMat);
    bayHood.position.set(0, bayY + 0.58, upperWallZ + zSide * 0.24);
    bayHood.rotation.x = zSide * 0.24;
    group.add(bayHood);

    [-0.68, 0, 0.68].forEach((bx) => {
      const bayPane = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.4), warmGlassMat);
      bayPane.position.set(bx, bayY, upperWallZ + zSide * 0.14);
      group.add(bayPane);

      const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.44), timberMat);
      mullionV.position.set(bx, bayY, upperWallZ + zSide * 0.15);
      group.add(mullionV);
    });

    const bayFlowerBox = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 0.24), flowerLeafMat);
    bayFlowerBox.position.set(0, bayY - 0.5, upperWallZ + zSide * 0.34);
    group.add(bayFlowerBox);
    [-0.6, 0, 0.6].forEach((fx) => {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), marigoldMat);
      flower.position.set(fx, bayY - 0.37, upperWallZ + zSide * 0.36);
      group.add(flower);
    });

    // Warm hanging veranda lantern under eave
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), warmGlassMat);
    lantern.position.set(width * 0.34, baseH + 0.04, endWallZ + zSide * 0.26);
    group.add(lantern);
  });

  // For roadside scenic Nepali houses, add a dramatic sloped Jhingati tiled gable roof, attic vent, chimney & Gajur spire!
  if (roadsideDecor) {
    const pitchH = 1.75;
    const halfSpan = width * 0.5 + 0.45;
    const slopeLen = Math.hypot(halfSpan, pitchH);
    const slopeAngle = Math.atan2(pitchH, halfSpan);

    [-1, 1].forEach((side) => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.16, length + 0.65), roofMat);
      slope.position.set(side * halfSpan * 0.5, roofY + pitchH * 0.5 - 0.02, 0);
      slope.rotation.z = -side * slopeAngle;
      slope.castShadow = true;
      group.add(slope);
    });

    // Gable end triangular brick/timber attic walls + carved attic lattice vent
    [-length * 0.47, length * 0.47].forEach((gz, gIdx) => {
      const zDir = gIdx === 0 ? -1 : 1;
      const gable = new THREE.Mesh(new THREE.ConeGeometry(width * 0.52, pitchH, 4), wallMat);
      gable.rotation.y = Math.PI / 4;
      gable.scale.set(1, 1, 0.12);
      gable.position.set(0, roofY + pitchH * 0.46, gz);
      group.add(gable);

      const atticVent = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.18), darkWoodMat);
      atticVent.position.set(0, roofY + pitchH * 0.42, gz + zDir * 0.14);
      group.add(atticVent);
      const atticGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.2), warmGlassMat);
      atticGlow.position.set(0, roofY + pitchH * 0.42, gz + zDir * 0.15);
      group.add(atticGlow);
    });

    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, length + 0.8), darkWoodMat);
    ridgeBeam.position.set(0, roofY + pitchH + 0.04, 0);
    group.add(ridgeBeam);

    const gajur = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 8), goldMat);
    gajur.position.set(0, roofY + pitchH + 0.44, 0);
    group.add(gajur);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.38, 0.62), brickBaseMat);
    chimney.position.set(-width * 0.22, roofY + pitchH * 0.76, -length * 0.24);
    group.add(chimney);

    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.78), stoneMat);
    chimneyCap.position.set(-width * 0.22, roofY + pitchH * 0.76 + 0.72, -length * 0.24);
    group.add(chimneyCap);
  }

  markTreeShared(group);
  _nepaliHouseProtoCache.set(cacheKey, group);
  return group.clone(true);
}

export function createChinaPalaceDeck(
  textures: ProceduralTextureSet,
  width = 6.0,
  length = 14.0,
  roofY = 3.25
): THREE.Group {
  const group = new THREE.Group();
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.58,
    metalness: 0.08,
  });
  const darkCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.68,
  });
  const creamPanelMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.8,
  });
  const jadeRoofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: 0x0f766e,
    roughness: 0.42,
    metalness: 0.22,
  });
  const deckStoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoadMap,
    color: 0x1e293b,
    roughness: 0.52,
    metalness: 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.82,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoadMap,
    color: 0x64748b,
    roughness: 0.84,
  });
  const warmGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.58,
    roughness: 0.22,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });

  // 1. Stepped Granite Foundation Plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.34, length + 0.12), plinthMat);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Solid Vermilion Palace Core Walls (exact width/length, strictly below roof deck)
  const wallH = Math.max(1.8, roofY - 0.56);
  const body = new THREE.Mesh(new THREE.BoxGeometry(width - 0.22, wallH, length - 0.22), crimsonMat);
  body.position.y = 0.34 + wallH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Decorative cream/gold dado belt around waist
  const dado = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.18, length - 0.12), creamPanelMat);
  dado.position.y = 0.95;
  group.add(dado);

  const goldBelt = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.1, length - 0.06), goldMat);
  goldBelt.position.y = 0.34 + wallH - 0.12;
  group.add(goldBelt);

  // 3. Clean Flat Rideable Imperial Running Deck RIGHT AT roofY (ZERO clutter on top!)
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(width + 0.26, 0.24, length + 0.26), darkCrimsonMat);
  deckBase.position.y = roofY - 0.12;
  deckBase.castShadow = true;
  deckBase.receiveShadow = true;
  group.add(deckBase);

  const deckSurface = new THREE.Mesh(new THREE.BoxGeometry(width + 0.38, 0.08, length + 0.36), deckStoneMat);
  deckSurface.position.y = roofY - 0.04;
  deckSurface.receiveShadow = true;
  group.add(deckSurface);

  // Crisp gold imperial side curbs & subtle center guide runner flush with deck surface
  [-1, 1].forEach((side) => {
    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, length + 0.36), goldMat);
    goldEdge.position.set(side * (width * 0.5 + 0.08), roofY - 0.035, 0);
    group.add(goldEdge);
  });
  const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, length - 0.4), goldMat);
  centerLine.position.set(0, roofY + 0.005, 0);
  group.add(centerLine);

  // 4. Angled Jade Glazed Eave Skirts kept cleanly BELOW roofY so players never snag on top
  [-1, 1].forEach((side) => {
    const eave = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, length + 0.5), jadeRoofMat);
    eave.position.set(side * (width * 0.5 + 0.32), roofY - 0.24, 0);
    eave.rotation.z = -side * 0.28;
    eave.castShadow = true;
    group.add(eave);

    // Side Imperial Columns & Warm Lattice Windows + Hanging Silk Lanterns
    const colCount = 4;
    for (let i = 0; i < colCount; i++) {
      const cz = -length * 0.42 + (i / (colCount - 1)) * length * 0.84;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, wallH + 0.08, 10), goldMat);
      col.position.set(side * (width * 0.5 - 0.02), 0.34 + wallH * 0.5, cz);
      group.add(col);

      const baseStone = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.38), plinthMat);
      baseStone.position.set(side * (width * 0.5 - 0.02), 0.43, cz);
      group.add(baseStone);

      // Hang silk lantern outside eave between outer columns
      if (i < colCount - 1) {
        const lz = cz + (length * 0.84) / (colCount - 1) * 0.5;
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 1.35), darkCrimsonMat);
        winFrame.position.set(side * (width * 0.5 - 0.1), 1.65, lz);
        group.add(winFrame);

        const winGlow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 1.1), warmGlassMat);
        winGlow.position.set(side * (width * 0.5 - 0.1), 1.65, lz);
        group.add(winGlow);

        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lanternMat);
        lantern.scale.set(1, 1.2, 1);
        lantern.position.set(side * (width * 0.5 + 0.36), roofY - 0.58, lz);
        group.add(lantern);
      }
    }
  });

  // 5. Crisp Front & Rear Imperial Facade Walls (+Z faces player!) with Double Gold Doors & Dragon Lintel
  [-1, 1].forEach((zSide) => {
    const faceZ = zSide * (length * 0.5 - 0.1);
    // Double imperial arched doorway panel
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, wallH * 0.72, 0.18), goldMat);
    doorFrame.position.set(0, 0.34 + wallH * 0.36, faceZ);
    group.add(doorFrame);

    const doorInner = new THREE.Mesh(new THREE.BoxGeometry(2.05, wallH * 0.64, 0.22), darkCrimsonMat);
    doorInner.position.set(0, 0.34 + wallH * 0.32, faceZ);
    group.add(doorInner);

    // Side glowing lattice windows flanking doorway
    [-width * 0.32, width * 0.32].forEach((wx) => {
      const fWin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.96, 0.18), warmGlassMat);
      fWin.position.set(wx, 1.62, faceZ);
      group.add(fWin);
      const fTrim = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.12, 0.14), goldMat);
      fTrim.position.set(wx, 1.62, faceZ - zSide * 0.01);
      group.add(fTrim);
    });

    // Clean corner jade eave trim strictly on sides of end wall (never obstructing the ramp center!)
    [-1, 1].forEach((side) => {
      const cornerLantern = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), lanternMat);
      cornerLantern.scale.set(1, 1.25, 1);
      cornerLantern.position.set(side * (width * 0.44), roofY - 0.6, faceZ + zSide * 0.28);
      group.add(cornerLantern);
    });
  });

  return group;
}

const _stupaProtoCache = new Map<string, THREE.Group>();
_sharedCacheResetters.push(() => {
  _stupaProtoCache.clear();
});

export function createStupa(textures?: ProceduralTextureSet): THREE.Group {
  const cacheKey = textures ? 'tex' : 'plain';
  const cached = _stupaProtoCache.get(cacheKey);
  if (cached) {
    return cached.clone(true);
  }
  const group = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    bumpMap: textures?.rockBump,
    bumpScale: 0.02,
    roughness: 0.78,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.24, metalness: 0.78 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.35, metalness: 0.65 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
  const eyesMat = textures
    ? new THREE.MeshStandardMaterial({ map: textures.stupaEyesMap, roughness: 0.35, metalness: 0.45 })
    : goldMat;

  // 3-tier mandala plinth base
  const tier1 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.5, 3.5), whiteMat);
  tier1.position.y = 0.25;
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  group.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.45, 2.85), whiteMat);
  tier2.position.y = 0.72;
  tier2.castShadow = true;
  group.add(tier2);

  // Whitewashed Garbha Dome with saffron flower garland ring
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.36, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    whiteMat
  );
  dome.position.y = 0.92;
  dome.castShadow = true;
  group.add(dome);

  const garland = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.07, 6, 20), redMat);
  garland.rotation.x = Math.PI / 2;
  garland.position.y = 1.55;
  group.add(garland);

  // Golden Harmika cube with painted Wisdom Eyes on all 4 sides
  const harmika = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.7, 0.92), eyesMat);
  harmika.position.y = 2.48;
  group.add(harmika);

  // 13-stepped golden spire (Trayodasha Bhuvana) + Umbrella canopy (Chhatra)
  for (let step = 0; step < 5; step++) {
    const r = 0.42 - step * 0.065;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 0.22, 12), goldMat);
    disc.position.y = 2.94 + step * 0.22;
    group.add(disc);
  }

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12), copperMat);
  canopy.position.y = 4.05;
  group.add(canopy);

  const pinnacle = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 10), goldMat);
  pinnacle.position.y = 4.28;
  group.add(pinnacle);

  markTreeShared(group);
  _stupaProtoCache.set(cacheKey, group);
  return group.clone(true);
}

interface HaystackCache {
  hasTextures: boolean;
  strawMat: THREE.MeshStandardMaterial;
  darkStrawMat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  poleMat: THREE.MeshStandardMaterial;
  strawGeo: THREE.BufferGeometry;
  darkStrawGeo: THREE.BufferGeometry;
  ropeGeo: THREE.BufferGeometry;
  poleGeo: THREE.BufferGeometry;
}
let cachedHaystack: HaystackCache | null = null;
_sharedCacheResetters.push(() => {
  cachedHaystack = null;
});

function getHaystackCache(textures?: ProceduralTextureSet): HaystackCache {
  if (cachedHaystack && (!textures || cachedHaystack.hasTextures)) return cachedHaystack;
  const baseGeo = new THREE.CylinderGeometry(1.02, 1.24, 0.65, 16);
  baseGeo.translate(0, 0.325, 0);
  const midGeo = new THREE.CylinderGeometry(0.84, 1.06, 0.6, 16);
  midGeo.translate(0, 0.88, 0);
  const capGeo = new THREE.ConeGeometry(0.86, 0.72, 14);
  capGeo.translate(0, 1.48, 0);
  const twineA = new THREE.TorusGeometry(1.02, 0.035, 6, 16);
  twineA.rotateX(Math.PI / 2);
  twineA.translate(0, 0.58, 0);
  const twineB = new THREE.TorusGeometry(0.86, 0.035, 6, 16);
  twineB.rotateX(Math.PI / 2);
  twineB.translate(0, 1.08, 0);
  const poleGeo = new THREE.CylinderGeometry(0.065, 0.085, 2.35, 8);
  poleGeo.translate(0, 1.18, 0);

  cachedHaystack = {
    hasTextures: Boolean(textures),
    strawMat: markShared(new THREE.MeshStandardMaterial({
      color: 0xdca02a,
      bumpMap: textures?.rockBump,
      bumpScale: 0.08,
      roughness: 0.94,
    })),
    darkStrawMat: markShared(new THREE.MeshStandardMaterial({ color: 0xa66a14, roughness: 0.96 })),
    ropeMat: markShared(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 })),
    poleMat: markShared(new THREE.MeshStandardMaterial({
      map: textures?.woodPlankMap,
      color: 0x8b5a2b,
      roughness: 0.85,
    })),
    strawGeo: mergeStaticGeos([midGeo, capGeo]),
    darkStrawGeo: mergeStaticGeos([baseGeo]),
    ropeGeo: mergeStaticGeos([twineA, twineB]),
    poleGeo: mergeStaticGeos([poleGeo]),
  };
  return cachedHaystack;
}

export function createHaystack(textures?: ProceduralTextureSet): THREE.Group {
  const c = getHaystackCache(textures);
  const group = new THREE.Group();

  const base = new THREE.Mesh(c.darkStrawGeo, c.darkStrawMat);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const straw = new THREE.Mesh(c.strawGeo, c.strawMat);
  straw.castShadow = true;
  group.add(straw);

  group.add(new THREE.Mesh(c.ropeGeo, c.ropeMat));
  group.add(new THREE.Mesh(c.poleGeo, c.poleMat));

  return group;
}

export function createRiverStoneGeometry(radius = 0.75, seed = 1.7): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n =
      Math.sin(vx * 3.1 + seed) * 0.14 +
      Math.cos(vz * 2.7 - seed * 1.4) * 0.14 +
      Math.sin(vy * 4.2 + vx * 2.0) * 0.08;
    const flatY = vy < 0 ? 0.58 : 0.74;
    pos.setXYZ(i, vx * (1 + n), vy * flatY * (1 + n * 0.5), vz * (1 + n * 0.9));
  }
  geo.computeVertexNormals();
  return geo;
}

export function createGrassClumpGeometry(): THREE.BufferGeometry {
  const bladeCount = 6;
  const segs = 3;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.35;
    const tilt = 0.22 + (b % 3) * 0.14;
    const h = 0.72 + (b % 3) * 0.22;
    const w = 0.075;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const baseOff = 0.06;
    const baseVert = positions.length / 3;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const halfW = w * (1 - t * 0.92);
      const y = t * h;
      const curveOut = baseOff + Math.pow(t, 1.7) * tilt;
      const cx = cosA * curveOut;
      const cz = sinA * curveOut;
      const px = -sinA * halfW;
      const pz = cosA * halfW;

      positions.push(cx - px, y, cz - pz);
      positions.push(cx + px, y, cz + pz);
      normals.push(cosA * 0.3, 0.92, sinA * 0.3);
      normals.push(cosA * 0.3, 0.92, sinA * 0.3);
      uvs.push(0, t, 1, t);
    }

    for (let s = 0; s < segs; s++) {
      const i0 = baseVert + s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices.push(i0, i1, i2, i1, i3, i2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface BoulderCache {
  hasTextures: boolean;
  rockMat: THREE.MeshStandardMaterial;
  darkRockMat: THREE.MeshStandardMaterial;
  mossMat: THREE.MeshStandardMaterial;
  mainGeo: THREE.BufferGeometry;
  darkGeo: THREE.BufferGeometry;
  mossGeo: THREE.BufferGeometry;
}
let cachedBoulder: BoulderCache | null = null;
_sharedCacheResetters.push(() => {
  cachedBoulder = null;
});

function getBoulderCache(textures?: ProceduralTextureSet): BoulderCache {
  if (cachedBoulder && (!textures || cachedBoulder.hasTextures)) return cachedBoulder;
  const mainG = createRiverStoneGeometry(1.02, 1.3);
  mainG.scale(1.16, 0.92, 1.06);
  const qMain = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.4, 0.08));
  mainG.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0.62, 0), qMain, new THREE.Vector3(1, 1, 1)));

  const sideG = createRiverStoneGeometry(0.6, 3.8);
  const qSide = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0.8, 0.15));
  sideG.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0.68, 0.36, 0.28), qSide, new THREE.Vector3(1, 1, 1)));

  const pebG = createRiverStoneGeometry(0.35, 5.1);
  pebG.translate(-0.74, 0.18, -0.28);

  const mossG = createRiverStoneGeometry(0.46, 2.2);
  mossG.scale(1.22, 0.32, 1.1);
  mossG.translate(-0.12, 1.18, 0.04);

  cachedBoulder = {
    hasTextures: Boolean(textures),
    rockMat: markShared(new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      normalMap: textures?.rockNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.86,
      metalness: 0.04,
    })),
    darkRockMat: markShared(new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      normalMap: textures?.rockNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.9,
      metalness: 0.03,
    })),
    mossMat: markShared(new THREE.MeshStandardMaterial({
      color: 0x3f6a18,
      normalMap: textures?.alpineGrassNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.94,
    })),
    mainGeo: mergeStaticGeos([mainG]),
    darkGeo: mergeStaticGeos([sideG, pebG]),
    mossGeo: mergeStaticGeos([mossG]),
  };
  return cachedBoulder;
}

export function createBoulder(textures?: ProceduralTextureSet): THREE.Group {
  const c = getBoulderCache(textures);
  const group = new THREE.Group();

  const main = new THREE.Mesh(c.mainGeo, c.rockMat);
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  const dark = new THREE.Mesh(c.darkGeo, c.darkRockMat);
  dark.castShadow = true;
  group.add(dark);

  group.add(new THREE.Mesh(c.mossGeo, c.mossMat));
  return group;
}

interface FenceCache {
  woodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  warnMat: THREE.MeshStandardMaterial;
  woodGeo: THREE.BufferGeometry;
  stoneGeo: THREE.BufferGeometry;
  warnGeo: THREE.BufferGeometry;
}
let cachedFence: FenceCache | null = null;
_sharedCacheResetters.push(() => {
  cachedFence = null;
});

function getFenceCache(textures: ProceduralTextureSet): FenceCache {
  if (cachedFence) return cachedFence;
  const woodGeos: THREE.BufferGeometry[] = [];
  const stoneGeos: THREE.BufferGeometry[] = [];
  const warnGeos: THREE.BufferGeometry[] = [];

  [-1.22, 1.22].forEach((px) => {
    const sf = new THREE.CylinderGeometry(0.24, 0.3, 0.28, 8);
    sf.translate(px, 0.14, 0);
    stoneGeos.push(sf);

    const post = new THREE.CylinderGeometry(0.11, 0.13, 1.38, 10);
    post.translate(px, 0.69, 0);
    woodGeos.push(post);

    const cap = new THREE.ConeGeometry(0.14, 0.16, 8);
    cap.translate(px, 1.44, 0);
    warnGeos.push(cap);
  });

  [0.48, 0.98].forEach((ry) => {
    const rail = new THREE.BoxGeometry(2.95, 0.15, 0.11);
    rail.translate(0, ry, 0);
    woodGeos.push(rail);
  });

  const brace = new THREE.BoxGeometry(2.4, 0.1, 0.08);
  brace.rotateZ(0.22);
  brace.translate(0, 0.74, 0.05);
  woodGeos.push(brace);

  cachedFence = {
    woodMat: markShared(new THREE.MeshStandardMaterial({
      map: textures.woodPlankMap,
      bumpMap: textures.woodBump,
      bumpScale: 0.05,
      color: 0xffffff,
      roughness: 0.84,
    })),
    stoneMat: markShared(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 })),
    warnMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 })),
    woodGeo: mergeStaticGeos(woodGeos),
    stoneGeo: mergeStaticGeos(stoneGeos),
    warnGeo: mergeStaticGeos(warnGeos),
  };
  return cachedFence;
}

export function createFenceBarrier(textures: ProceduralTextureSet): THREE.Group {
  const c = getFenceCache(textures);
  const group = new THREE.Group();
  const wood = new THREE.Mesh(c.woodGeo, c.woodMat);
  wood.castShadow = true;
  group.add(wood);
  group.add(new THREE.Mesh(c.stoneGeo, c.stoneMat));
  group.add(new THREE.Mesh(c.warnGeo, c.warnMat));
  return group;
}

export function createChicken(): THREE.Group {
  const group = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.78 });
  const neckMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
  const tailTealMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.42, metalness: 0.18 });
  const combMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.15 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // 3-toed legs & claws
  [-0.1, 0.1].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.28, 6), beakMat);
    leg.position.set(lx, 0.14, 0);
    group.add(leg);
    [-0.25, 0, 0.25].forEach((ang) => {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.075, 4, 5), beakMat);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = ang;
      toe.position.set(lx + Math.sin(ang) * 0.03, 0.015, -0.045);
      group.add(toe);
    });
  });

  // Plump feathered torso + golden neck ruff + folded wings
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), featherMat);
  body.scale.set(0.88, 0.92, 1.3);
  body.position.y = 0.46;
  body.castShadow = true;
  group.add(body);

  const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 10), neckMat);
  ruff.position.set(0, 0.62, -0.17);
  ruff.rotation.x = 0.28;
  group.add(ruff);

  [-0.26, 0.26].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), wingMat);
    wing.scale.set(0.42, 0.86, 1.48);
    wing.position.set(wx, 0.48, 0.04);
    wing.rotation.z = wx > 0 ? -0.14 : 0.14;
    group.add(wing);
  });

  // Sweeping multi-feather iridescent rooster tail plumes (5 arched feathers!)
  [-0.38, -0.18, 0, 0.18, 0.38].forEach((yaw, i) => {
    const isCenter = i === 2;
    const plume = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.056, 0.32 + (isCenter ? 0.14 : i === 1 || i === 3 ? 0.08 : 0), 5, 8),
      isCenter || i === 1 || i === 3 ? tailTealMat : wingMat
    );
    plume.position.set(yaw * 0.38, 0.7 + (isCenter ? 0.08 : 0.02), 0.44);
    plume.rotation.x = -0.86;
    plume.rotation.z = -yaw * 0.9;
    group.add(plume);
  });

  // Layered wing primary feather tips
  [-0.31, 0.31].forEach((wx) => {
    [-0.08, 0.04, 0.16].forEach((fz, idx) => {
      const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.18, 4, 6), idx === 1 ? tailTealMat : featherMat);
      tip.rotation.x = Math.PI / 2 - 0.12;
      tip.position.set(wx, 0.42 - idx * 0.03, 0.18 + fz);
      group.add(tip);
    });
  });

  // Breast hackle feather tufts + rooster leg spurs
  [-0.1, 0.1].forEach((lx) => {
    const spur = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.08, 6), beakMat);
    spur.rotation.x = Math.PI / 2 + 0.35;
    spur.position.set(lx, 0.12, 0.05);
    group.add(spur);
  });

  // Expressive head + scalloped 3-lobe comb + twin wattles + curved beak + gleaming eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), featherMat);
  head.position.set(0, 0.77, -0.22);
  group.add(head);

  [-0.06, -0.02, 0.02, 0.06].forEach((cz, idx) => {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.048 + (idx === 1 || idx === 2 ? 0.014 : 0), 8, 8), combMat);
    lobe.scale.set(0.65, 1.3, 0.9);
    lobe.position.set(0, 0.95 + (idx === 1 || idx === 2 ? 0.035 : 0), -0.21 + cz);
    group.add(lobe);
  });

  [-0.035, 0.035].forEach((wx) => {
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), combMat);
    wattle.scale.set(0.7, 1.35, 0.8);
    wattle.position.set(wx, 0.64, -0.34);
    group.add(wattle);
  });

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.18, 7), beakMat);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.75, -0.42);
  group.add(beak);

  [-0.125, 0.125].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eye.position.set(ex, 0.81, -0.32);
    group.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), glintMat);
    glint.position.set(ex + Math.sign(ex) * 0.01, 0.824, -0.348);
    group.add(glint);
  });

  group.scale.setScalar(1.42);
  return group;
}

export function createHimalayanGoat(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const coatColor = variant % 2 === 0 ? 0xf5f2eb : 0x8b6e56;
  const woolMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.82 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x785b3a, roughness: 0.56 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.8 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });

  // 4 slender legs + split dark hooves
  [-0.22, 0.22].forEach((lx) => {
    [-0.42, 0.42].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.58, 8), woolMat);
      leg.position.set(lx, 0.31, lz);
      leg.castShadow = true;
      group.add(leg);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.062, 0.09, 8), trimMat);
      hoof.position.set(lx, 0.045, lz);
      group.add(hoof);
    });
  });

  // Woolly torso + fluffy chest + short upturned tail
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.68, 8, 12), woolMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.68, 0);
  torso.castShadow = true;
  group.add(torso);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.38, 10), woolMat);
  neck.position.set(0, 0.84, -0.45);
  neck.rotation.x = -0.48;
  group.add(neck);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 7), woolMat);
  tail.position.set(0, 0.84, 0.55);
  tail.rotation.x = 0.65;
  group.add(tail);

  // Expressive goat head + tapered muzzle + chin beard + floppy ears + swept-back horns
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), woolMat);
  head.scale.set(0.84, 0.92, 1.32);
  head.position.set(0, 1.0, -0.66);
  head.castShadow = true;
  group.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 7), woolMat);
  beard.position.set(0, 0.78, -0.82);
  beard.rotation.x = Math.PI + 0.18;
  group.add(beard);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), trimMat);
  nose.scale.set(1.1, 0.75, 0.8);
  nose.position.set(0, 0.96, -0.9);
  group.add(nose);

  [-0.17, 0.17].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 6), trimMat);
    ear.position.set(side, 0.98, -0.58);
    ear.rotation.z = side > 0 ? -0.95 : 0.95;
    group.add(ear);

    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 7, 12, Math.PI * 0.72), hornMat);
    horn.position.set(side * 0.65, 1.18, -0.52);
    horn.rotation.y = Math.PI / 2 + (side > 0 ? -0.2 : 0.2);
    horn.rotation.z = 0.25;
    group.add(horn);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
    eye.position.set(side * 0.86, 1.04, -0.74);
    group.add(eye);
  });

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 6, 12), collarMat);
  collar.rotation.x = Math.PI / 2 - 0.35;
  collar.position.set(0, 0.83, -0.46);
  group.add(collar);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.125, 8), bellMat);
  bell.position.set(0, 0.68, -0.58);
  group.add(bell);

  // Woven Himalayan saddle blanket + golden border trim + ribbed keratin horn rings + brisket fluff
  const blanketMat = new THREE.MeshStandardMaterial({ color: variant % 2 === 0 ? 0xdc2626 : 0x0369a1, roughness: 0.82 });
  const blanket = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.48, 12, 1, true, Math.PI * 0.15, Math.PI * 0.7), blanketMat);
  blanket.rotation.z = Math.PI / 2;
  blanket.rotation.y = Math.PI / 2;
  blanket.position.set(0, 0.7, 0.02);
  group.add(blanket);

  const trimBand = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.02, 6, 14), bellMat);
  trimBand.position.set(0, 0.69, -0.21);
  group.add(trimBand);
  const trimBandRear = trimBand.clone();
  trimBandRear.position.z = 0.25;
  group.add(trimBandRear);

  const brisket = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), woolMat);
  brisket.scale.set(0.95, 1.05, 0.8);
  brisket.position.set(0, 0.64, -0.44);
  group.add(brisket);

  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.05), trimMat);
  blaze.position.set(0, 1.03, -0.84);
  blaze.rotation.x = 0.45;
  group.add(blaze);

  [-0.17, 0.17].forEach((side) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 5, 8), trimMat);
    ring.position.set(side * 0.72, 1.24, -0.48);
    ring.rotation.x = 0.65;
    group.add(ring);
  });

  group.scale.setScalar(1.38);
  return group;
}

export function createYak(): THREE.Group {
  const group = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.92 });
  const shaggyMat = new THREE.MeshStandardMaterial({ color: 0x181513, roughness: 0.96 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.38 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.82 });
  const tasselMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
  const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.62 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // 4 sturdy shaggy legs with split dark hooves
  [-0.32, 0.32].forEach((lx) => {
    [-0.56, 0.56].forEach((lz) => {
      const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.45, 9), shaggyMat);
      upperLeg.position.set(lx, 0.42, lz);
      upperLeg.castShadow = true;
      group.add(upperLeg);

      const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.24, 8), furMat);
      lowerLeg.position.set(lx, 0.14, lz);
      group.add(lowerLeg);

      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.105, 0.09, 8), hoofMat);
      hoof.position.set(lx, 0.045, lz);
      group.add(hoof);
    });
  });

  // Muscular torso + sculpted layered wool fringe (no boxy slab!) + pronounced shoulder hump
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.94, 10, 14), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.92, 0);
  torso.castShadow = true;
  group.add(torso);

  for (let i = 0; i < 6; i++) {
    const fz = -0.58 + i * 0.23;
    [-0.44, 0.44].forEach((fx) => {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 7), shaggyMat);
      tuft.rotation.x = Math.PI;
      tuft.rotation.z = fx > 0 ? 0.14 : -0.14;
      tuft.position.set(fx, 0.58, fz);
      group.add(tuft);
    });
  }

  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), furMat);
  hump.scale.set(0.92, 1.08, 1.06);
  hump.position.set(0, 1.26, -0.34);
  group.add(hump);

  // Flowing bushy yak horse-tail
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.46, 6, 10), shaggyMat);
  tail.position.set(0, 0.72, 0.92);
  tail.rotation.x = -0.42;
  group.add(tail);

  // Expressive sculpted head + broad snout + nostrils + ears + sweeping horns + Tibetan pom-pom tassels!
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), furMat);
  head.scale.set(0.95, 0.94, 1.18);
  head.position.set(0, 1.0, -0.98);
  head.castShadow = true;
  group.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), muzzleMat);
  muzzle.scale.set(1.08, 0.78, 0.94);
  muzzle.position.set(0, 0.85, -1.27);
  group.add(muzzle);

  [-0.08, 0.08].forEach((nx) => {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), hoofMat);
    nostril.position.set(nx, 0.88, -1.45);
    group.add(nostril);
  });

  [-1, 1].forEach((side) => {
    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.058, 8, 14, Math.PI * 0.78), hornMat);
    horn.position.set(side * 0.3, 1.26, -0.98);
    horn.rotation.y = side > 0 ? -0.34 : Math.PI + 0.34;
    horn.rotation.z = 0.28;
    group.add(horn);

    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 5, 7), shaggyMat);
    ear.position.set(side * 0.33, 1.02, -0.84);
    ear.rotation.z = -side * 0.95;
    group.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), eyeMat);
    eye.position.set(side * 0.22, 1.06, -1.22);
    group.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), glintMat);
    glint.position.set(side * 0.23, 1.078, -1.265);
    group.add(glint);

    // Traditional Tibetan red yak horn tassels
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 8), tasselMat);
    tassel.position.set(side * 0.28, 1.12, -1.04);
    tassel.rotation.x = Math.PI;
    group.add(tassel);
  });

  const browPom = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), tasselMat);
  browPom.position.set(0, 1.26, -1.22);
  group.add(browPom);

  // Woven red collar + shining brass temple bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.058, 8, 16), tasselMat);
  collar.rotation.x = Math.PI / 2 - 0.35;
  collar.position.set(0, 0.95, -0.7);
  group.add(collar);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.22, 10), bellMat);
  bell.position.set(0, 0.6, -0.8);
  group.add(bell);

  // Brass nose ring + shaggy forehead curl
  const noseRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 6, 12), bellMat);
  noseRing.position.set(0, 0.76, -1.44);
  group.add(noseRing);

  const browCurl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), shaggyMat);
  browCurl.scale.set(1.25, 0.62, 0.85);
  browCurl.position.set(0, 1.28, -1.14);
  group.add(browCurl);

  // Festive Tibetan embroidered saddle blanket + gold border + twin woven cargo doko saddlebags
  const rugMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.84 });
  const rugGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 0.82), rugMat);
  rug.position.set(0, 1.32, 0.1);
  group.add(rug);
  const rugBorder = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.88), rugGoldMat);
  rugBorder.position.set(0, 1.24, 0.1);
  group.add(rugBorder);
  [-0.56, 0.56].forEach((bx) => {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.58), bagMat);
    pack.position.set(bx, 1.06, 0.12);
    pack.castShadow = true;
    group.add(pack);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.06, 0.12), tasselMat);
    strap.position.set(bx, 1.2, 0.12);
    group.add(strap);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), rugGoldMat);
    pom.position.set(bx, 0.82, 0.12);
    group.add(pom);
  });

  group.scale.setScalar(1.32);
  return group;
}

const _vehicleTexCache = new Map<string, THREE.CanvasTexture>();
_sharedCacheResetters.push(() => {
  _vehicleTexCache.forEach((tex) => tex.dispose());
  _vehicleTexCache.clear();
});

function getVehicleCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const cached = _vehicleTexCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _vehicleTexCache.set(key, tex);
  return tex;
}

function getLicensePlateTex(text: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
  return getVehicleCanvasTexture(`plate_${text}_${bg}`, 256, 80, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    // Corner mounting bolts
    ctx.fillStyle = border;
    [
      [18, 18],
      [w - 18, 18],
      [18, h - 18],
      [w - 18, h - 18],
    ].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = fg;
    ctx.font = 'bold 34px "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

function getBusDestinationTex(): THREE.CanvasTexture {
  return getVehicleCanvasTexture('bus_dest_ktm_pkr', 512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    // Route number badge
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(14, 14, 88, h - 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('07', 58, h / 2 + 2);
    // LED glowing destination text
    ctx.fillStyle = '#fde047';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('POKHARA · KTM', 122, h / 2 + 1);
  });
}

function getBusLiveryTex(): THREE.CanvasTexture {
  return getVehicleCanvasTexture('bus_livery_nepal', 512, 80, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#facc15');
    grad.addColorStop(0.5, '#fde047');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Painted Himalayan triangle chevron borders
    ctx.fillStyle = '#b91c1c';
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 15);
      ctx.lineTo(x + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★  NEPAL EXPRESS  ★', w / 2, h / 2 + 3);
  });
}

function getTaxiSignTex(): THREE.CanvasTexture {
  return getVehicleCanvasTexture('taxi_roof_sign', 256, 80, (ctx, w, h) => {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAXI', w / 2, h / 2 + 2);
  });
}

function getTrainDestTex(theme: CityTheme): THREE.CanvasTexture {
  return getVehicleCanvasTexture(`train_dest_${theme}`, 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('METRO EXP', w / 2, h / 2 + 1);
  });
}

export function createCar(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const palette = [
    { body: 0xf8fafc, roof: 0xfacc15, taxi: true, suv: false, plate: 'BA 2 J 4819' }, // Kathmandu / World Taxi
    { body: 0xdc2626, roof: 0xdc2626, taxi: false, suv: true, plate: 'BA 18 PA 720' }, // Crimson Mountain SUV
    { body: 0x0284c7, roof: 0x0369a1, taxi: false, suv: false, plate: 'BA 9 CHA 314' }, // Cobalt Sport Sedan
  ][variant % 3];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: palette.body,
    roughness: 0.18,
    metalness: 0.42,
    clearcoat: 0.96,
    clearcoatRoughness: 0.06,
  });
  const roofMat = new THREE.MeshPhysicalMaterial({
    color: palette.roof,
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 0.88,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    roughness: 0.05,
    metalness: 0.35,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.74 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.84 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.95 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.89 });
  const plateTex = getLicensePlateTex(
    palette.plate,
    palette.taxi ? '#facc15' : '#f8fafc',
    '#0f172a',
    '#1e293b'
  );
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.38 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.15,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xbae6fd,
    emissiveIntensity: 1.25,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  // 1. Sculpted ExtrudeGeometry Automotive Lower Silhouette with Curved Hood & Wheel Arch Cutouts (+X forward)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.72, 0.25);
  hullShape.lineTo(-1.38, 0.25);
  hullShape.absarc(-1.02, 0.32, 0.39, Math.PI, 0, true); // rear wheel well arch
  hullShape.lineTo(0.66, 0.25);
  hullShape.absarc(1.04, 0.32, 0.39, Math.PI, 0, true); // front wheel well arch
  hullShape.lineTo(1.72, 0.27);
  hullShape.lineTo(1.78, 0.58);
  hullShape.quadraticCurveTo(1.72, 0.82, 1.32, 0.88); // front grille & rounded hood brow
  hullShape.lineTo(0.55, 0.96); // cowl base of windshield
  hullShape.lineTo(-1.55, 0.96); // beltline back to trunk
  hullShape.quadraticCurveTo(-1.76, 0.9, -1.78, 0.62);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  hullGeo.translate(0, 0, -0.74);
  const hull = new THREE.Mesh(hullGeo, bodyMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Dark inner chassis floor, side rocker skirts & wheel-well liners
  const underChassis = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.16, 1.36), trimMat);
  underChassis.position.set(0, 0.32, 0);
  group.add(underChassis);

  [-0.78, 0.78].forEach((sz) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.11, 0.1), trimMat);
    skirt.position.set(0.01, 0.29, sz);
    group.add(skirt);
    // Recessed door seam accent line + fuel filler cap on rear flank
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.56, 0.03), trimMat);
    seam.position.set(-0.18, 0.64, sz + Math.sign(sz) * 0.015);
    group.add(seam);
  });
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 12), trimMat);
  fuelCap.rotation.x = Math.PI / 2;
  fuelCap.position.set(-1.12, 0.78, 0.79);
  group.add(fuelCap);

  // Sculpted hood crease & windshield washer nozzles
  const hoodCrease = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.035, 0.68), bodyMat);
  hoodCrease.position.set(1.06, 0.92, 0);
  hoodCrease.rotation.z = -0.1;
  group.add(hoodCrease);

  // 2. Sculpted Greenhouse Cabin + Interior Seats, Console, Steering Wheel & Rearview Mirror
  const cabinLen = palette.suv ? 2.02 : 1.56;
  const cabinX = palette.suv ? -0.44 : -0.22;

  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 1.18), trimMat);
  dash.position.set(cabinX + cabinLen * 0.28, 1.0, 0);
  group.add(dash);

  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 0.22), interiorMat);
  centerConsole.position.set(cabinX + 0.14, 0.98, 0);
  group.add(centerConsole);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 14), trimMat);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = -0.35;
  steeringWheel.position.set(cabinX + cabinLen * 0.18, 1.1, 0.32);
  group.add(steeringWheel);

  const rearViewMirror = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.18), trimMat);
  rearViewMirror.position.set(cabinX + cabinLen * 0.38, 1.32, 0);
  group.add(rearViewMirror);

  [-0.3, 0.3].forEach((sz) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.38), interiorMat);
    seatBack.position.set(cabinX - 0.1, 1.14, sz);
    seatBack.rotation.z = 0.16;
    group.add(seatBack);
    const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.2), interiorMat);
    headRest.position.set(cabinX - 0.14, 1.4, sz);
    group.add(headRest);
  });

  // Tinted Glass Canopy + Sloped Front Windshield + Rear Glass
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(cabinLen, 0.44, 1.34), glassMat);
  sideGlass.position.set(cabinX, 1.15, 0);
  group.add(sideGlass);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 1.28), glassMat);
  windshield.position.set(cabinX + cabinLen * 0.5 + 0.12, 1.14, 0);
  windshield.rotation.z = 0.58;
  group.add(windshield);

  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 1.26), glassMat);
  rearGlass.position.set(cabinX - cabinLen * 0.5 - 0.08, 1.14, 0);
  rearGlass.rotation.z = palette.suv ? -0.22 : -0.58;
  group.add(rearGlass);

  // Twin Windshield Wipers + Black A/B/C Pillars & Solid Roof Cap + Roof Drip Strips
  [-0.24, 0.24].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.03), trimMat);
    wiper.position.set(cabinX + cabinLen * 0.5 + 0.24, 1.03, wz);
    wiper.rotation.z = 0.58;
    wiper.rotation.x = 0.4;
    group.add(wiper);
  });

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(cabinLen - 0.08, 0.09, 1.32), roofMat);
  roofCap.position.set(cabinX - 0.02, 1.4, 0);
  roofCap.castShadow = true;
  group.add(roofCap);

  [-0.66, 0.66].forEach((pz) => {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.06), trimMat);
    aPillar.position.set(cabinX + cabinLen * 0.5 + 0.12, 1.14, pz);
    aPillar.rotation.z = 0.58;
    group.add(aPillar);

    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.05), trimMat);
    bPillar.position.set(cabinX + 0.04, 1.16, pz * 1.02);
    group.add(bPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.06), roofMat);
    cPillar.position.set(cabinX - cabinLen * 0.5 - 0.07, 1.14, pz);
    cPillar.rotation.z = palette.suv ? -0.22 : -0.58;
    group.add(cPillar);

    // Chrome door handles & sculpted aerodynamic wing mirrors with blinker strips
    const handleF = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.042, 0.05), chromeMat);
    handleF.position.set(cabinX + 0.22, 0.82, Math.sign(pz) * 0.81);
    group.add(handleF);

    const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.042, 0.05), chromeMat);
    handleR.position.set(cabinX - 0.46, 0.82, Math.sign(pz) * 0.81);
    group.add(handleR);

    const sideMirror = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.19), bodyMat);
    sideMirror.position.set(cabinX + cabinLen * 0.44, 0.99, Math.sign(pz) * 0.83);
    group.add(sideMirror);

    const mirrorBlinker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.205), amberMat);
    mirrorBlinker.position.set(cabinX + cabinLen * 0.46, 0.98, Math.sign(pz) * 0.83);
    group.add(mirrorBlinker);

    // Lower chrome window beltline trim
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(cabinLen + 0.04, 0.03, 0.03), chromeMat);
    beltTrim.position.set(cabinX, 0.96, Math.sign(pz) * 0.69);
    group.add(beltTrim);
  });

  // 3. Detailed Front Grille Slats, Lower Intake, Bumpers, Canvas License Plates & Twin Exhausts
  const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.82), trimMat);
  grilleHousing.position.set(1.78, 0.61, 0);
  group.add(grilleHousing);

  [-0.08, 0, 0.08].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.78), chromeMat);
    slat.position.set(1.79, 0.61 + gy, 0);
    group.add(slat);
  });

  const lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.92), trimMat);
  lowerIntake.position.set(1.78, 0.36, 0);
  group.add(lowerIntake);

  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.035, 14), chromeMat);
  emblem.rotation.z = Math.PI / 2;
  emblem.position.set(1.835, 0.63, 0);
  group.add(emblem);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.17, 1.64), trimMat);
  frontBumper.position.set(1.76, 0.33, 0);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 1.64), trimMat);
  rearBumper.position.set(-1.76, 0.33, 0);
  group.add(rearBumper);

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.48), [
    plateMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
  ]);
  frontPlate.position.set(1.855, 0.37, 0);
  group.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.48), [
    trimMat,
    plateMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
  ]);
  rearPlate.position.set(-1.855, 0.56, 0);
  group.add(rearPlate);

  // Twin chrome exhaust tailpipes + rear diffuser fins
  [-0.46, -0.34].forEach((ez) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 10), chromeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-1.83, 0.25, ez);
    group.add(pipe);
  });
  [-0.18, 0, 0.18].forEach((fz) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.03), trimMat);
    fin.position.set(-1.83, 0.26, fz);
    group.add(fin);
  });

  // Multi-element Projector Headlights + Glowing DRL Strips + Fog Lamps + Rear LED Bar
  [-0.56, 0.56].forEach((lz) => {
    const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.3), trimMat);
    hlBezel.position.set(1.75, 0.66, lz);
    group.add(hlBezel);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.11, 0.25), headlightMat);
    hl.position.set(1.76, 0.66, lz);
    group.add(hl);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.28), drlMat);
    drl.position.set(1.765, 0.59, lz);
    group.add(drl);

    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.11), amberMat);
    blinker.position.set(1.74, 0.66, lz + Math.sign(lz) * 0.17);
    group.add(blinker);

    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), headlightMat);
    fog.rotation.z = Math.PI / 2;
    fog.position.set(1.81, 0.37, lz * 0.96);
    group.add(fog);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.34), tailLightMat);
    tl.position.set(-1.76, 0.69, lz);
    group.add(tl);

    // Subtle ground light pool cone ahead of each headlamp
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.55, 10, 1, true), beamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(2.58, 0.44, lz);
    group.add(beam);
  });

  // Full-width subtle rear LED light bar accent
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 1.38), tailLightMat);
  rearBar.position.set(-1.78, 0.72, 0);
  group.add(rearBar);

  // Variant Toppers (Canvas TAXI Sign / SUV Roof Rails & Skid Plate / Sport Spoiler & Shark Fin)
  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 6), trimMat);
  antenna.position.set(cabinX - cabinLen * 0.35, 1.5, 0);
  group.add(antenna);

  if (palette.taxi) {
    const signTex = getTaxiSignTex();
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xfef08a,
      emissiveMap: signTex,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const taxiCapMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.56), [
      signMat,
      signMat,
      taxiCapMat,
      taxiCapMat,
      taxiCapMat,
      taxiCapMat,
    ]);
    sign.position.set(-0.1, 1.53, 0);
    group.add(sign);
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.6), amberMat);
    sideAccent.position.set(0, 0.72, 0);
    group.add(sideAccent);
  } else if (palette.suv) {
    [-0.52, 0.52].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.07), chromeMat);
      rail.position.set(-0.44, 1.48, rz);
      group.add(rail);
    });
    [-0.95, 0.15].forEach((cx) => {
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.06), trimMat);
      crossbar.position.set(cx, 1.51, 0);
      group.add(crossbar);
    });
    const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.96), chromeMat);
    skidPlate.position.set(1.8, 0.27, 0);
    group.add(skidPlate);
    const rearSpare = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16), tireMat);
    rearSpare.rotation.z = Math.PI / 2;
    rearSpare.position.set(-1.84, 0.76, 0);
    group.add(rearSpare);
    const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.22, 14), bodyMat);
    spareHub.rotation.z = Math.PI / 2;
    spareHub.position.set(-1.86, 0.76, 0);
    group.add(spareHub);
  } else {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 1.44), roofMat);
    spoiler.position.set(-1.62, 1.06, 0);
    group.add(spoiler);
    [-0.52, 0.52].forEach((sz) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), trimMat);
      pylon.position.set(-1.6, 1.0, sz);
      group.add(pylon);
    });
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 1.6), trimMat);
    lip.position.set(1.81, 0.24, 0);
    group.add(lip);
  }

  // 4. Realistic 5-Spoke Alloy Wheels + Tread Ring + Rotors + Red Calipers + Lug Bolts + Flared Arches
  [-1.02, 1.04].forEach((wx) => {
    [-0.74, 0.74].forEach((wz) => {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, 0.33, wz);

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 22), tireMat);
      tire.rotation.x = Math.PI / 2;
      wheelGroup.add(tire);

      const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.25, 16), trimMat);
      rimBarrel.rotation.x = Math.PI / 2;
      wheelGroup.add(rimBarrel);

      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.255, 14), chromeMat);
      rotor.rotation.x = Math.PI / 2;
      wheelGroup.add(rotor);

      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.265), caliperMat);
      caliper.position.set(-0.08, 0.05, 0);
      wheelGroup.add(caliper);

      for (let sp = 0; sp < 5; sp++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.38, 0.268), chromeMat);
        spoke.rotation.z = (sp / 5) * Math.PI;
        wheelGroup.add(spoke);
        const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 6), chromeMat);
        lug.rotation.x = Math.PI / 2;
        const ang = (sp / 5) * Math.PI * 2;
        lug.position.set(Math.cos(ang) * 0.09, Math.sin(ang) * 0.09, 0);
        wheelGroup.add(lug);
      }

      const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.282, 10), trimMat);
      centerCap.rotation.x = Math.PI / 2;
      wheelGroup.add(centerCap);

      // Matte dark fender flare arch framing each wheel
      const flare = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.042, 6, 16, Math.PI), trimMat);
      flare.position.set(0, 0, Math.sign(wz) * 0.08);
      wheelGroup.add(flare);

      group.add(wheelGroup);
    });
  });

  group.scale.setScalar(1.22);
  return group;
}

export function createMotorbike(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const configs = [
    { tank: 0xdc2626, helmet: 0xf8fafc, stripe: 0xfacc15, plate: 'BA 42 PA 901' },
    { tank: 0x15803d, helmet: 0xf59e0b, stripe: 0xffffff, plate: 'GA 14 PA 388' },
    { tank: 0x2563eb, helmet: 0x0f172a, stripe: 0x38bdf8, plate: 'BA 88 PA 512' },
  ];
  const cfg = configs[variant % 3];
  const tankMat = new THREE.MeshPhysicalMaterial({
    color: cfg.tank,
    roughness: 0.18,
    metalness: 0.4,
    clearcoat: 0.94,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56, metalness: 0.46 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.94 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.89 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.74 });
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.84 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 });
  const plateTex = getLicensePlateTex(cfg.plate, '#f8fafc', '#0f172a', '#1e293b');
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 1.15,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: cfg.helmet,
    roughness: 0.14,
    clearcoat: 0.94,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: cfg.stripe, roughness: 0.3 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65 });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
  });

  // Front & rear spoked wheels + disc brakes + hubs + curved mudguards (+X forward)
  [-0.76, 0.78].forEach((wx, idx) => {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 10, 20), tireMat);
    tire.position.set(wx, 0.35, 0);
    group.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), chromeMat);
    rim.position.set(wx, 0.35, 0);
    group.add(rim);

    // Real radial chrome wire spokes
    for (let sp = 0; sp < 6; sp++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 5), chromeMat);
      spoke.rotation.z = (sp / 6) * Math.PI;
      spoke.position.set(wx, 0.35, 0);
      group.add(spoke);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 10), frameMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(wx, 0.35, 0);
    group.add(hub);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.025, 14), chromeMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(wx, 0.35, 0.07);
    group.add(disc);

    // Curved mudguard fender
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.048, 6, 12, Math.PI * 0.56), tankMat);
    fender.position.set(wx, 0.36, 0);
    fender.rotation.z = idx === 1 ? 0.35 : 0.72;
    group.add(fender);
  });

  // Twin-tube chassis + finned engine block + chain guard + rear shock absorbers + chrome exhaust
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.34), frameMat);
  engine.position.set(-0.04, 0.48, 0);
  engine.castShadow = true;
  group.add(engine);

  for (let fin = 0; fin < 4; fin++) {
    const coolingFin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.022, 0.4), chromeMat);
    coolingFin.position.set(0.02, 0.44 + fin * 0.065, 0);
    group.add(coolingFin);
  }

  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.24), frameMat);
  swingarm.position.set(-0.36, 0.38, 0);
  group.add(swingarm);

  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.04), chromeMat);
  chainGuard.position.set(-0.42, 0.43, -0.14);
  group.add(chainGuard);

  [-0.14, 0.14].forEach((sz) => {
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.38, 8), stripeMat);
    shock.position.set(-0.62, 0.56, sz);
    shock.rotation.z = 0.28;
    group.add(shock);
  });

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.96, 12), chromeMat);
  exhaust.rotation.z = Math.PI / 2 - 0.1;
  exhaust.position.set(-0.42, 0.36, 0.2);
  group.add(exhaust);

  const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 10), frameMat);
  exhaustTip.rotation.z = Math.PI / 2 - 0.1;
  exhaustTip.position.set(-0.88, 0.41, 0.2);
  group.add(exhaustTip);

  // Telescopic front forks + sculpted teardrop tank with rubber knee pads + stitched leather saddle
  [-0.095, 0.095].forEach((fz) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.88, 8), chromeMat);
    fork.position.set(0.58, 0.72, fz);
    fork.rotation.z = 0.42;
    group.add(fork);
    const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.22, 8), tireMat);
    gaiter.position.set(0.62, 0.62, fz);
    gaiter.rotation.z = 0.42;
    group.add(gaiter);
  });

  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), tankMat);
  tank.scale.set(1.55, 0.88, 0.92);
  tank.position.set(0.18, 0.88, 0);
  tank.castShadow = true;
  group.add(tank);

  [-0.2, 0.2].forEach((kz) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.03), tireMat);
    pad.position.set(0.12, 0.88, kz);
    group.add(pad);
  });

  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.48, 6, 10), seatMat);
  seat.rotation.z = Math.PI / 2 + 0.06;
  seat.scale.set(0.75, 1, 1.12);
  seat.position.set(-0.38, 0.78, 0);
  group.add(seat);

  // Handlebars + rubber grips + twin mirrors + speedo gauge dials + round headlamp + plate + blinkers
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.7, 8), chromeMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0.42, 1.06, 0);
  group.add(bar);

  [-0.29, 0.29].forEach((mz) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 8), tireMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0.42, 1.06, mz);
    group.add(grip);

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), chromeMat);
    stalk.position.set(0.43, 1.14, mz * 0.96);
    group.add(stalk);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), chromeMat);
    mirror.scale.set(0.45, 1, 1);
    mirror.position.set(0.42, 1.22, mz * 0.96);
    group.add(mirror);

    // Front & rear amber blinker pods
    const blinkerF = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), amberMat);
    blinkerF.position.set(0.6, 0.92, mz * 0.65);
    group.add(blinkerF);
    const blinkerR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), amberMat);
    blinkerR.position.set(-0.9, 0.72, mz * 0.6);
    group.add(blinkerR);
  });

  // Twin chrome instrument cluster dials
  [-0.075, 0.075].forEach((dz) => {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 10), chromeMat);
    dial.rotation.z = -0.35;
    dial.position.set(0.49, 1.12, dz);
    group.add(dial);
  });

  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), chromeMat);
  headlamp.position.set(0.64, 0.92, 0);
  group.add(headlamp);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.04, 12), lampMat);
  bulb.rotation.z = Math.PI / 2;
  bulb.position.set(0.735, 0.92, 0);
  group.add(bulb);

  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.4, 10, 1, true), beamMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(1.42, 0.68, 0);
  group.add(beam);

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.28), [
    plateMat,
    frameMat,
    frameMat,
    frameMat,
    frameMat,
    frameMat,
  ]);
  frontPlate.position.set(0.76, 0.75, 0);
  group.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.11, 0.26), [
    frameMat,
    plateMat,
    frameMat,
    frameMat,
    frameMat,
    frameMat,
  ]);
  rearPlate.position.set(-0.96, 0.6, 0);
  group.add(rearPlate);

  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.14), tailMat);
  tailLight.position.set(-0.92, 0.72, 0);
  group.add(tailLight);

  // Articulated Helmeted Rider: jacket, backpack, legs gripping tank, boots on pegs, gloved arms
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 6, 10), jacketMat);
  torso.position.set(-0.22, 1.14, 0);
  torso.rotation.z = -0.34;
  torso.castShadow = true;
  group.add(torso);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.28), packMat);
  backpack.position.set(-0.4, 1.16, 0);
  backpack.rotation.z = -0.34;
  group.add(backpack);
  const reflectStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.24), stripeMat);
  reflectStrip.position.set(-0.49, 1.14, 0);
  reflectStrip.rotation.z = -0.34;
  group.add(reflectStrip);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), helmetMat);
  helmet.position.set(-0.08, 1.49, 0);
  helmet.castShadow = true;
  group.add(helmet);

  const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.07), stripeMat);
  helmetStripe.position.set(-0.1, 1.62, 0);
  helmetStripe.rotation.z = -0.18;
  group.add(helmetStripe);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.25), frameMat);
  visor.position.set(0.055, 1.49, 0);
  group.add(visor);

  [-0.22, 0.22].forEach((az) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.36, 4, 6), jacketMat);
    arm.position.set(0.14, 1.14, az * 0.85);
    arm.rotation.z = -1.25;
    group.add(arm);

    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), stripeMat);
    shoulderPad.position.set(-0.08, 1.28, az * 0.78);
    group.add(shoulderPad);

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.36, 4, 8), denimMat);
    leg.position.set(-0.18, 0.72, az * 0.92);
    leg.rotation.z = -0.62;
    group.add(leg);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.1), tireMat);
    boot.position.set(-0.08, 0.44, az * 0.96);
    group.add(boot);

    // Side touring hard pannier saddleboxes + red Brembo brake calipers + rim accent stripes
    const pannier = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.16), frameMat);
    pannier.position.set(-0.62, 0.68, az * 1.15);
    pannier.castShadow = true;
    group.add(pannier);
    const pannierTrim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.175), stripeMat);
    pannierTrim.position.set(-0.62, 0.74, az * 1.15);
    group.add(pannierTrim);
  });

  // Extra Moto Detail: radiator core, tinted windscreen visor, LED halo headlight ring, heat shield, fluttering scarf!
  const goldForkMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.86 });
  const redCaliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32, metalness: 0.45 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.76 });
  const screenMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.2, clearcoat: 1.0, transparent: true, opacity: 0.62 });

  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.36), frameMat);
  radiator.position.set(0.38, 0.56, 0);
  radiator.rotation.z = 0.28;
  group.add(radiator);

  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.34), screenMat);
  windscreen.position.set(0.58, 1.16, 0);
  windscreen.rotation.z = 0.48;
  group.add(windscreen);

  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.015, 6, 16), lampMat);
  haloRing.rotation.y = Math.PI / 2;
  haloRing.position.set(0.75, 0.92, 0);
  group.add(haloRing);

  const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.04), goldForkMat);
  heatShield.position.set(-0.56, 0.4, 0.265);
  heatShield.rotation.z = -0.1;
  group.add(heatShield);

  [-0.095, 0.095].forEach((fz) => {
    const usd = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.32, 8), goldForkMat);
    usd.position.set(0.52, 0.84, fz);
    usd.rotation.z = 0.42;
    group.add(usd);
  });

  [-0.76, 0.78].forEach((wx) => {
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.055), redCaliperMat);
    caliper.position.set(wx - 0.11, 0.44, 0.085);
    group.add(caliper);
    const rimStripe = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.012, 6, 16), stripeMat);
    rimStripe.position.set(wx, 0.35, 0.045);
    group.add(rimStripe);
  });

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.14), scarfMat);
  scarf.position.set(-0.46, 1.34, 0.08);
  scarf.rotation.z = -0.22;
  scarf.rotation.y = 0.22;
  group.add(scarf);

  group.scale.setScalar(1.36);
  return group;
}

export function createNepaliBus(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xea580c,
    roughness: 0.24,
    metalness: 0.3,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
  });
  const liveryMat = new THREE.MeshStandardMaterial({
    map: getBusLiveryTex(),
    roughness: 0.34,
  });
  const liveryEndMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.34,
  });
  const destTex = getBusDestinationTex();
  const destMat = new THREE.MeshStandardMaterial({
    map: destTex,
    emissive: 0xfde047,
    emissiveMap: destTex,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const accentBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    roughness: 0.06,
    metalness: 0.42,
    clearcoat: 0.96,
    transparent: true,
    opacity: 0.7,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.76 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.82 });
  const passengerMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.75 });
  const passengerMat2 = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.75 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.94 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.89 });
  const flagRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68 });
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72 });
  const plateTex = getLicensePlateTex('BA 1 KHA 3921', '#facc15', '#0f172a', '#1e293b');
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.2,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.62,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85 });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
  });
  const luggageMats = [
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.72 }),
  ];

  // 1. Sculpted Coach Chassis Profile (with recessed wheel arches, sloped front brow & rounded roof!)
  const busShape = new THREE.Shape();
  busShape.moveTo(-2.35, 0.34);
  busShape.lineTo(-1.82, 0.34);
  busShape.absarc(-1.38, 0.42, 0.48, Math.PI, 0, true); // rear wheel well
  busShape.lineTo(0.88, 0.34);
  busShape.absarc(1.36, 0.42, 0.48, Math.PI, 0, true); // front wheel well
  busShape.lineTo(2.42, 0.36);
  busShape.lineTo(2.46, 1.02); // vertical front grille apron
  busShape.quadraticCurveTo(2.42, 1.24, 2.2, 1.32); // sculpted bus hood/dash shelf
  busShape.lineTo(2.02, 2.12); // slanted aerodynamic front windshield pillar
  busShape.quadraticCurveTo(1.94, 2.28, 1.72, 2.28);
  busShape.lineTo(-2.18, 2.28);
  busShape.quadraticCurveTo(-2.35, 2.26, -2.36, 2.02);
  busShape.closePath();

  const busGeo = new THREE.ExtrudeGeometry(busShape, {
    depth: 1.98,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  busGeo.translate(0, 0, -0.99);
  const hull = new THREE.Mesh(busGeo, bodyMat);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Dark inner chassis floor + wheel well backs
  const chassisFloor = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.22, 1.84), trimMat);
  chassisFloor.position.set(0, 0.44, 0);
  group.add(chassisFloor);

  // Interior Cabin Seats, Passengers & Driver Silhouette visible behind panoramic glass
  for (let sx = -1.65; sx <= 1.15; sx += 0.56) {
    [-0.56, 0.56].forEach((sz, sIdx) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.46), seatMat);
      seat.position.set(sx, 1.56, sz);
      group.add(seat);
      if ((Math.round(sx * 10) + sIdx) % 2 === 0) {
        const pHead = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 8, 8),
          sIdx === 0 ? passengerMat : passengerMat2
        );
        pHead.position.set(sx + 0.06, 1.76, sz);
        group.add(pHead);
      }
    });
  }
  const busWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 6, 14), trimMat);
  busWheel.rotation.y = Math.PI / 2;
  busWheel.rotation.x = -0.55;
  busWheel.position.set(1.88, 1.46, 0.52);
  group.add(busWheel);

  const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), flagRedMat);
  driverHead.position.set(1.72, 1.76, 0.52);
  group.add(driverHead);

  // Heavy Chrome Front Bull-Bar / Cow-Catcher Guard + Bumpers + Multi-Slat Grille + License Plates
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.18), chromeMat);
  frontBumper.position.set(2.5, 0.46, 0);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 2.16), chromeMat);
  rearBumper.position.set(-2.42, 0.46, 0);
  group.add(rearBumper);

  [-0.56, 0.56].forEach((bz) => {
    const bullPost = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.46, 8), chromeMat);
    bullPost.position.set(2.64, 0.68, bz);
    group.add(bullPost);
  });
  [0.64, 0.84].forEach((by) => {
    const bullRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.24, 8), chromeMat);
    bullRail.rotation.x = Math.PI / 2;
    bullRail.position.set(2.64, by, 0);
    group.add(bullRail);
  });

  // Iconic Nepali Marigold & Crimson Bumper Garland!
  for (let g = -5; g <= 5; g++) {
    const bead = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 7, 7),
      g % 2 === 0 ? marigoldMat : flagRedMat
    );
    bead.position.set(2.68, 0.81 - Math.cos(g * 0.28) * 0.08, g * 0.11);
    group.add(bead);
  }

  const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 1.12), trimMat);
  grilleBacking.position.set(2.47, 0.86, 0);
  group.add(grilleBacking);
  [-0.14, -0.05, 0.04, 0.13].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 1.06), chromeMat);
    slat.position.set(2.49, 0.86 + gy, 0);
    group.add(slat);
  });

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.56), [
    plateMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
  ]);
  frontPlate.position.set(2.63, 0.47, 0);
  group.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.56), [
    trimMat,
    plateMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
  ]);
  rearPlate.position.set(-2.53, 0.47, 0);
  group.add(rearPlate);

  // Corner Guide Flags + Heavy Truck Wing Mirrors + Roof Air Horns
  [-0.98, 0.98].forEach((fz) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.46, 6), chromeMat);
    pole.position.set(2.52, 0.76, fz);
    group.add(pole);
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.17, 4), flagRedMat);
    flag.rotation.z = Math.PI / 2;
    flag.position.set(2.46, 0.94, fz);
    group.add(flag);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.2), chromeMat);
    upperArm.position.set(2.1, 1.94, Math.sign(fz) * 1.12);
    group.add(upperArm);
    const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.18), chromeMat);
    lowerArm.position.set(2.1, 1.56, Math.sign(fz) * 1.11);
    group.add(lowerArm);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.15), trimMat);
    mirror.position.set(2.18, 1.75, Math.sign(fz) * 1.2);
    group.add(mirror);
  });

  // Twin Chrome Roof Air Horns
  [-0.64, 0.64].forEach((hz) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 10), chromeMat);
    horn.rotation.z = Math.PI / 2;
    horn.position.set(1.66, 2.46, hz);
    group.add(horn);
  });

  // Dual Glowing Projector Headlights + Amber Corner Signals + Fog Lights + Headlight Beams + Tail Cluster
  [-0.74, 0.74].forEach((lz) => {
    const hlBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), chromeMat);
    hlBezel.rotation.z = Math.PI / 2;
    hlBezel.position.set(2.47, 0.85, lz);
    group.add(hlBezel);

    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.1, 12), headlightMat);
    hl.rotation.z = Math.PI / 2;
    hl.position.set(2.48, 0.85, lz);
    group.add(hl);

    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.14), amberMat);
    blinker.position.set(2.45, 0.85, lz + Math.sign(lz) * 0.21);
    group.add(blinker);

    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 10), headlightMat);
    fog.rotation.z = Math.PI / 2;
    fog.position.set(2.6, 0.46, lz * 0.85);
    group.add(fog);

    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.0, 10, 1, true), beamMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(3.52, 0.56, lz);
    group.add(beam);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.2), tailLightMat);
    tl.position.set(-2.4, 0.9, lz);
    group.add(tl);
    const tlTurn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.2), amberMat);
    tlTurn.position.set(-2.4, 1.09, lz);
    group.add(tlTurn);
  });

  // Rear Spare Tire + Engine Cooling Louvers + Rear Roof Ladder + Dual Exhaust Stack
  const spareWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16), tireMat);
  spareWheel.rotation.z = Math.PI / 2;
  spareWheel.position.set(-2.44, 0.95, 0);
  group.add(spareWheel);

  for (let lv = 0; lv < 3; lv++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.48), trimMat);
    louver.position.set(-2.42, 0.84 + lv * 0.11, -0.58);
    group.add(louver);
  }

  for (let r = 0; r < 5; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.38, 6), chromeMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(-2.43, 1.15 + r * 0.3, 0.58);
    group.add(rung);
  }
  [-0.19, 0.19].forEach((railZ) => {
    const ladderSide = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.38, 6), chromeMat);
    ladderSide.position.set(-2.43, 1.78, 0.58 + railZ);
    group.add(ladderSide);
  });

  // Twin Chrome Vertical Exhaust Stack Pipes behind rear corner
  [-0.86].forEach((ez) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.9, 10), chromeMat);
    stack.position.set(-2.4, 1.32, ez);
    group.add(stack);
  });

  // Iconic Nepali Painted Express Livery Strip + Sky-Blue Stripe + Side Marker Clearance Lights
  const band = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.28, 2.11), [
    liveryEndMat,
    liveryEndMat,
    liveryEndMat,
    liveryEndMat,
    liveryMat,
    liveryMat,
  ]);
  band.position.set(-0.1, 1.09, 0);
  group.add(band);

  const blueBand = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.13, 2.1), accentBlueMat);
  blueBand.position.set(-0.1, 0.87, 0);
  group.add(blueBand);

  [-1.7, -0.5, 0.6, 1.7].forEach((mx) => {
    [-1.07, 1.07].forEach((mz) => {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.04), amberMat);
      marker.position.set(mx, 0.56, mz);
      group.add(marker);
    });
  });

  // Folding Front Passenger Boarding Door + Side Step + Window Frames + Split Windshield + Sun Visor
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.58, 0.06), trimMat);
  doorFrame.position.set(1.52, 1.24, -1.04);
  group.add(doorFrame);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.84, 0.075), glassMat);
  doorGlass.position.set(1.52, 1.5, -1.04);
  group.add(doorGlass);
  const stepBar = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.16), chromeMat);
  stepBar.position.set(1.52, 0.42, -1.09);
  group.add(stepBar);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.66, 2.09), glassMat);
  sideWin.position.set(-0.26, 1.74, 0);
  group.add(sideWin);

  [-1.75, -1.12, -0.49, 0.14, 0.77, 1.38].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.68, 2.12), trimMat);
    pillar.position.set(px, 1.74, 0);
    group.add(pillar);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 1.84), glassMat);
  windshield.position.set(2.12, 1.72, 0);
  windshield.rotation.z = 0.2;
  group.add(windshield);

  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.7, 0.07), trimMat);
  centerMullion.position.set(2.13, 1.72, 0);
  centerMullion.rotation.z = 0.2;
  group.add(centerMullion);

  [-0.42, 0.42].forEach((wz) => {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.035), trimMat);
    wiper.position.set(2.2, 1.54, wz);
    wiper.rotation.z = 0.2;
    wiper.rotation.x = 0.42;
    group.add(wiper);
  });

  // Glowing Canvas POKHARA · KTM LED Destination Board + Overhead Sun Visor + 5 Amber Roof Lamps
  const destBoard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 1.24), [
    destMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
    trimMat,
  ]);
  destBoard.position.set(2.065, 2.14, 0);
  group.add(destBoard);

  const sunVisor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 1.92), trimMat);
  sunVisor.position.set(2.12, 2.27, 0);
  sunVisor.rotation.z = -0.22;
  group.add(sunVisor);

  [-0.64, -0.32, 0, 0.32, 0.64].forEach((rz) => {
    const roofLamp = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.1), amberMat);
    roofLamp.position.set(1.92, 2.38, rz);
    group.add(roofLamp);
  });

  // White Roof Crown + AC Pod + Hollow Rail Luggage Rack + Cargo Sacks & Tie-Down Ropes
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.06, 0.14, 1.92), roofMat);
  roof.position.set(-0.22, 2.34, 0);
  group.add(roof);

  const acPod = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 1.12), roofMat);
  acPod.position.set(1.1, 2.49, 0);
  group.add(acPod);
  const acVent = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.86), trimMat);
  acVent.position.set(1.1, 2.58, 0);
  group.add(acVent);

  // Hollow welded roof rack rails & corner posts
  [-0.86, 0.86].forEach((rz) => {
    const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.75, 8), chromeMat);
    sideRail.rotation.z = Math.PI / 2;
    sideRail.position.set(-0.7, 2.6, rz);
    group.add(sideRail);
    [-2.02, -1.14, -0.26, 0.62].forEach((px) => {
      const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), chromeMat);
      stanchion.position.set(px, 2.49, rz);
      group.add(stanchion);
    });
  });
  [-2.02, 0.62].forEach((ex) => {
    const endRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.72, 8), chromeMat);
    endRail.rotation.x = Math.PI / 2;
    endRail.position.set(ex, 2.6, 0);
    group.add(endRail);
  });

  [
    { x: -1.45, z: -0.25, w: 0.86, h: 0.38, d: 0.72 },
    { x: -0.45, z: 0.22, w: 0.78, h: 0.34, d: 0.68 },
    { x: 0.32, z: -0.18, w: 0.56, h: 0.28, d: 0.62 },
    { x: -1.0, z: 0.42, w: 0.48, h: 0.26, d: 0.48 },
  ].forEach((bag, i) => {
    const sack = new THREE.Mesh(new THREE.BoxGeometry(bag.w, bag.h, bag.d), luggageMats[i % 4]);
    sack.position.set(bag.x, 2.42 + bag.h * 0.5, bag.z);
    group.add(sack);
  });

  // Crisscross luggage tie-down ropes
  [-1.2, -0.2].forEach((rx) => {
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 1.74), ropeMat);
    rope.position.set(rx, 2.74, 0);
    rope.rotation.y = 0.22;
    group.add(rope);
  });

  // 4 Heavy Truck Wheels with 8-Lug Chrome Hubs, Mudflaps & Flared Arch Fenders
  [-1.38, 1.36].forEach((wx) => {
    [-0.96, 0.96].forEach((wz) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.32, 20), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.43, wz);
      group.add(wheel);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.335, 16), chromeMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, 0.43, wz);
      group.add(rim);

      for (let b = 0; b < 8; b++) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6), trimMat);
        bolt.rotation.x = Math.PI / 2;
        const a = (b / 8) * Math.PI * 2;
        bolt.position.set(wx + Math.cos(a) * 0.16, 0.43 + Math.sin(a) * 0.16, wz);
        group.add(bolt);
      }

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.365, 10), trimMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.43, wz);
      group.add(hub);

      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.3), trimMat);
      mudflap.position.set(wx - 0.46, 0.22, wz);
      group.add(mudflap);

      const flare = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 6, 16, Math.PI), trimMat);
      flare.position.set(wx, 0.42, wz + Math.sign(wz) * 0.08);
      group.add(flare);
    });
  });

  group.scale.setScalar(1.18);
  return group;
}

export function createBoostRamp(
  textures: ProceduralTextureSet,
  width: number,
  length: number,
  height: number,
  isBoostPad: boolean
): THREE.Group {
  const group = new THREE.Group();

  // Wedge geometry rising along -Z (from z = +length/2 at y=0 to z = -length/2 at y=height)
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(length, 0);
  shape.lineTo(length, height);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
  });
  extrudeGeo.rotateY(Math.PI / 2);
  extrudeGeo.translate(-width / 2, 0, length / 2);

  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.05,
    color: 0xffffff,
    roughness: 0.78,
  });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x4b2c15, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });

  const wedge = new THREE.Mesh(extrudeGeo, sideMat);
  wedge.castShadow = true;
  wedge.receiveShadow = true;
  group.add(wedge);

  // Side timber truss posts & front steel lip plate
  [-width * 0.5 - 0.06, width * 0.5 + 0.06].forEach((sx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, height + 0.14, 0.22), trussMat);
    post.position.set(sx, height * 0.5, -length * 0.5 + 0.12);
    group.add(post);
  });

  const lip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.08, 0.24), steelMat);
  lip.position.set(0, height + 0.02, -length * 0.5 + 0.08);
  group.add(lip);

  // Top surface deck with glowing chevron boost texture or timber planks
  const slopeLen = Math.hypot(length, height);
  const slopeAngle = Math.atan2(height, length);
  const topDeckMat = new THREE.MeshStandardMaterial({
    map: isBoostPad ? textures.boostChevronMap : textures.woodPlankMap,
    ...(isBoostPad ? {} : { bumpMap: textures.woodBump, bumpScale: 0.04 }),
    color: 0xffffff,
    emissive: isBoostPad ? new THREE.Color(0x9a3412) : new THREE.Color(0x000000),
    emissiveIntensity: isBoostPad ? 0.55 : 0,
    roughness: isBoostPad ? 0.32 : 0.75,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 0.08, slopeLen), topDeckMat);
  deck.position.set(0, height * 0.5 + 0.03, 0);
  deck.rotation.x = slopeAngle;
  group.add(deck);

  return group;
}

interface CoinPartCache {
  hasTextures: boolean;
  goldMat: THREE.MeshPhysicalMaterial;
  innerMat: THREE.MeshStandardMaterial;
  facePlateMat: THREE.MeshPhysicalMaterial;
  reedMat: THREE.MeshStandardMaterial;
  gemMat: THREE.MeshPhysicalMaterial;
  goldMergedGeo: THREE.BufferGeometry;
  reedMergedGeo: THREE.BufferGeometry;
  innerGeo: THREE.BufferGeometry;
  faceDiscMergedGeo: THREE.BufferGeometry;
  gemGeo: THREE.BufferGeometry;
}

let cachedCoinParts: CoinPartCache | null = null;
_sharedCacheResetters.push(() => {
  cachedCoinParts = null;
});

function getCoinParts(textures?: ProceduralTextureSet): CoinPartCache {
  if (cachedCoinParts && (!textures || cachedCoinParts.hasTextures)) {
    return cachedCoinParts;
  }
  const goldMat = markShared(new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.14,
    metalness: 0.94,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    emissive: 0x92400e,
    emissiveIntensity: 0.24,
  }));
  const innerMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
    emissive: 0x78350f,
    emissiveIntensity: 0.16,
  }));
  const facePlateMat = markShared(new THREE.MeshPhysicalMaterial({
    color: textures ? 0xffffff : 0xf59e0b,
    map: textures?.coinFaceMap ?? null,
    bumpMap: textures?.coinFaceBump ?? null,
    bumpScale: 0.045,
    roughness: 0.18,
    metalness: 0.9,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    emissive: 0x92400e,
    emissiveIntensity: 0.18,
  }));
  const reedMat = markShared(new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.92,
  }));
  const gemMat = markShared(new THREE.MeshPhysicalMaterial({
    color: 0xfef9c3,
    roughness: 0.06,
    metalness: 0.18,
    clearcoat: 1.0,
    emissive: 0xf97316,
    emissiveIntensity: 0.58,
  }));

  // Build identical 24K coin geometry merged per material (59 -> 5 draw calls!)
  const goldGeos: THREE.BufferGeometry[] = [];
  goldGeos.push(new THREE.TorusGeometry(0.41, 0.06, 14, 32));
  [-0.03, 0.03].forEach((cz) => {
    const collar = new THREE.TorusGeometry(0.34, 0.024, 10, 28);
    collar.translate(0, 0, cz);
    goldGeos.push(collar);
  });
  [-0.038, 0.038].forEach((fz) => {
    const ring = new THREE.TorusGeometry(0.265, 0.015, 6, 28);
    ring.translate(0, 0, fz);
    goldGeos.push(ring);
    for (let b = 0; b < 12; b++) {
      const bang = (b / 12) * Math.PI * 2;
      const bead = new THREE.SphereGeometry(0.021, 6, 6);
      bead.translate(Math.cos(bang) * 0.295, Math.sin(bang) * 0.295, fz);
      goldGeos.push(bead);
    }
  });
  const crestA = new THREE.OctahedronGeometry(0.145, 0);
  crestA.scale(1.06, 1.06, 0.44);
  goldGeos.push(crestA);
  const crestB = new THREE.OctahedronGeometry(0.145, 0);
  crestB.scale(0.88, 0.88, 0.42);
  crestB.rotateZ(Math.PI / 4);
  goldGeos.push(crestB);

  const reedGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const ridge = new THREE.BoxGeometry(0.026, 0.028, 0.114);
    ridge.rotateZ(ang);
    ridge.translate(Math.cos(ang) * 0.442, Math.sin(ang) * 0.442, 0);
    reedGeos.push(ridge);
  }

  const faceGeo = new THREE.CylinderGeometry(0.365, 0.365, 0.064, 32);
  faceGeo.rotateX(Math.PI / 2);

  const frontDisc = new THREE.CircleGeometry(0.358, 32);
  frontDisc.translate(0, 0, 0.035);
  const backDisc = new THREE.CircleGeometry(0.358, 32);
  backDisc.rotateY(Math.PI);
  backDisc.translate(0, 0, -0.035);

  const gemGeo = new THREE.OctahedronGeometry(0.066, 0);
  gemGeo.scale(1, 1, 1.55);

  cachedCoinParts = {
    hasTextures: Boolean(textures),
    goldMat,
    innerMat,
    facePlateMat,
    reedMat,
    gemMat,
    goldMergedGeo: mergeStaticGeos(goldGeos),
    reedMergedGeo: mergeStaticGeos(reedGeos),
    innerGeo: markShared(faceGeo),
    faceDiscMergedGeo: mergeStaticGeos([frontDisc, backDisc]),
    gemGeo: markShared(gemGeo),
  };
  return cachedCoinParts;
}

export function createCoin(textures?: ProceduralTextureSet): THREE.Group {
  const parts = getCoinParts(textures);
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(parts.goldMergedGeo, parts.goldMat),
    new THREE.Mesh(parts.reedMergedGeo, parts.reedMat),
    new THREE.Mesh(parts.innerGeo, parts.innerMat),
    new THREE.Mesh(parts.faceDiscMergedGeo, parts.facePlateMat),
    new THREE.Mesh(parts.gemGeo, parts.gemMat)
  );
  return group;
}

let cachedCrystal: { mat: THREE.MeshPhysicalMaterial; geo: THREE.BufferGeometry } | null = null;
_sharedCacheResetters.push(() => {
  cachedCrystal = null;
});

export function createCrystalPickup(): THREE.Group {
  if (!cachedCrystal) {
    const gem = new THREE.OctahedronGeometry(0.46, 0);
    gem.scale(0.82, 1.38, 0.82);
    const ring = new THREE.TorusGeometry(0.48, 0.035, 6, 16);
    ring.rotateX(Math.PI * 0.38);
    cachedCrystal = {
      mat: markShared(new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        emissive: 0x0284c7,
        emissiveIntensity: 0.5,
      })),
      geo: mergeStaticGeos([gem, ring]),
    };
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(cachedCrystal.geo, cachedCrystal.mat));
  return group;
}

/**
 * Crafted brilliant-cut 3D Diamond milestone pickup (used at 1000m, 2000m, etc.).
 * Multi-layered facets: flat-shaded crown & pavilion, octagonal white-gold girdle rim,
 * inner incandescent refraction core, twin tilted shimmer rings, 4 floating star-facets,
 * and a soft translucent sky beacon so players can spot it ahead and line up a skillful jump.
 */
let cachedDiamondParts: {
  crownGeo: THREE.BufferGeometry;
  tableGeo: THREE.BufferGeometry;
  pavilionGeo: THREE.BufferGeometry;
  crownEdgeGeo: THREE.EdgesGeometry;
  pavilionEdgeGeo: THREE.EdgesGeometry;
  girdleGeo: THREE.BufferGeometry;
  innerGeo: THREE.BufferGeometry;
  ringGeo: THREE.BufferGeometry;
  sparkGeo: THREE.BufferGeometry;
  beaconGeo: THREE.BufferGeometry;
  bodyMat: THREE.MeshPhysicalMaterial;
  tableMat: THREE.MeshPhysicalMaterial;
  edgeMat: THREE.LineBasicMaterial;
  innerMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  sparkMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshBasicMaterial;
} | null = null;
_sharedCacheResetters.push(() => {
  cachedDiamondParts = null;
});

export function createDiamondPickup(): THREE.Group {
  if (!cachedDiamondParts) {
    // 8-facet brilliant crown
    const crownGeo = new THREE.CylinderGeometry(0.46, 0.78, 0.36, 8, 1);
    crownGeo.translate(0, 0.18, 0);

    // Sparkling flat table cap slightly raised for crisp top glint
    const tableGeo = new THREE.CylinderGeometry(0.29, 0.46, 0.06, 8, 1);
    tableGeo.translate(0, 0.39, 0);

    // Deep 8-facet pavilion cone tapering cleanly to the culet tip
    const pavilionGeo = new THREE.ConeGeometry(0.78, 0.98, 8, 1);
    pavilionGeo.rotateX(Math.PI);
    pavilionGeo.translate(0, -0.49, 0);

    // Crisp jewel facet edge lines so every diamond cut pops sharply in daylight
    const crownEdgeGeo = new THREE.EdgesGeometry(crownGeo, 12);
    const pavilionEdgeGeo = new THREE.EdgesGeometry(pavilionGeo, 12);

    // Razor-crisp platinum girdle bezel around the waist
    const girdleGeo = new THREE.TorusGeometry(0.79, 0.046, 8, 8);
    girdleGeo.rotateX(Math.PI * 0.5);

    // Inner incandescent heart-core visible through diamond facets
    const innerGeo = new THREE.OctahedronGeometry(0.32, 0);
    innerGeo.scale(1.0, 1.35, 1.0);
    innerGeo.translate(0, -0.08, 0);

    // Tilted shimmer halo ring
    const ringGeo = new THREE.TorusGeometry(1.06, 0.028, 6, 32);

    // Tiny octahedral sparkle stars orbiting the girdle
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    sparkGeo.scale(0.65, 1.5, 0.65);

    // Slim subtle sky-light beacon so players spot the milestone diamond from afar without washing out the gem
    const beaconGeo = new THREE.CylinderGeometry(0.06, 0.36, 11, 10, 1, true);
    beaconGeo.translate(0, 5.8, 0);

    const bodyMat = markShared(new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      roughness: 0.05,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      flatShading: true,
      transparent: true,
      opacity: 0.96,
      emissive: 0x0369a1,
      emissiveIntensity: 0.42,
    }));

    const tableMat = markShared(new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      roughness: 0.03,
      metalness: 0.2,
      clearcoat: 1.0,
      flatShading: true,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
    }));

    const edgeMat = markShared(new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
    }));

    const innerMat = markShared(new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.35,
      roughness: 0.1,
      metalness: 0.25,
    }));

    const rimMat = markShared(new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      metalness: 0.9,
      roughness: 0.16,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.38,
    }));

    const sparkMat = markShared(new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.98,
    }));

    const beaconMat = markShared(new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));

    cachedDiamondParts = {
      crownGeo: markShared(crownGeo),
      tableGeo: markShared(tableGeo),
      pavilionGeo: markShared(pavilionGeo),
      crownEdgeGeo: markShared(crownEdgeGeo),
      pavilionEdgeGeo: markShared(pavilionEdgeGeo),
      girdleGeo: markShared(girdleGeo),
      innerGeo: markShared(innerGeo),
      ringGeo: markShared(ringGeo),
      sparkGeo: markShared(sparkGeo),
      beaconGeo: markShared(beaconGeo),
      bodyMat,
      tableMat,
      edgeMat,
      innerMat,
      rimMat,
      sparkMat,
      beaconMat,
    };
  }

  const p = cachedDiamondParts;
  const group = new THREE.Group();

  // Tilted gem body spins majestically with crisp facet cuts & edge highlights
  const gemBody = new THREE.Group();
  gemBody.add(
    new THREE.Mesh(p.crownGeo, p.bodyMat),
    new THREE.Mesh(p.tableGeo, p.tableMat),
    new THREE.Mesh(p.pavilionGeo, p.bodyMat),
    new THREE.LineSegments(p.crownEdgeGeo, p.edgeMat),
    new THREE.LineSegments(p.pavilionEdgeGeo, p.edgeMat),
    new THREE.Mesh(p.girdleGeo, p.rimMat),
    new THREE.Mesh(p.innerGeo, p.innerMat)
  );
  gemBody.rotation.z = 0.08;
  group.add(gemBody);

  // Twin tilted shimmering sapphire-platinum halos
  const haloA = new THREE.Mesh(p.ringGeo, p.rimMat);
  haloA.rotation.set(Math.PI * 0.34, 0.3, 0);
  group.add(haloA);

  const haloB = new THREE.Mesh(p.ringGeo, p.rimMat);
  haloB.scale.setScalar(1.14);
  haloB.rotation.set(-Math.PI * 0.28, -0.45, Math.PI * 0.15);
  group.add(haloB);

  // 4 floating golden sparkle stars around the equatorial perimeter
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const spark = new THREE.Mesh(p.sparkGeo, p.sparkMat);
    spark.position.set(
      Math.cos(angle) * 1.14,
      i % 2 === 0 ? 0.44 : -0.3,
      Math.sin(angle) * 1.14
    );
    group.add(spark);
  }

  // Slim translucent cyan pillar above the gem so it reads from far ahead without washing out facets
  const beacon = new THREE.Mesh(p.beaconGeo, p.beaconMat);
  beacon.position.y = 0.42;
  group.add(beacon);

  return group;
}

let cachedHeart: { mat: THREE.MeshPhysicalMaterial; geo: THREE.BufferGeometry } | null = null;
_sharedCacheResetters.push(() => {
  cachedHeart = null;
});

export function createHeartPickup(): THREE.Group {
  if (!cachedHeart) {
    const left = new THREE.SphereGeometry(0.24, 12, 12);
    left.translate(-0.14, 0.1, 0);
    const right = new THREE.SphereGeometry(0.24, 12, 12);
    right.translate(0.14, 0.1, 0);
    const tip = new THREE.ConeGeometry(0.32, 0.46, 12);
    tip.rotateX(Math.PI);
    tip.translate(0, -0.14, 0);
    cachedHeart = {
      mat: markShared(new THREE.MeshPhysicalMaterial({
        color: 0xf43f5e,
        roughness: 0.16,
        metalness: 0.12,
        clearcoat: 0.8,
        emissive: 0x9f1239,
        emissiveIntensity: 0.42,
      })),
      geo: mergeStaticGeos([left, right, tip]),
    };
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(cachedHeart.geo, cachedHeart.mat));
  return group;
}

export function createRocketPickup(): THREE.Group {
  const group = new THREE.Group();
  const boostTex = getBoostDetailTextures();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: boostTex ? 0xffffff : 0xdc2626,
    ...(boostTex ? { map: boostTex.rocketHullMap, bumpMap: boostTex.rocketHullBump, bumpScale: 0.025 } : {}),
    roughness: 0.18,
    metalness: 0.42,
    clearcoat: 0.92,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.2,
    metalness: 0.88,
    emissive: 0xb45309,
    emissiveIntensity: 0.3,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.85,
    emissive: 0xea580c,
    emissiveIntensity: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const plasmaMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const flameHaloMat = new THREE.MeshBasicMaterial({
    color: 0xb91c1c,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const coreFlameMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const shockMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.86 });

  const rocketBody = new THREE.Group();
  rocketBody.rotation.z = -0.22;

  // Swept delta winglet geometry shared on both sides
  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0.14);
  wShape.lineTo(0.32, -0.18);
  wShape.lineTo(0.28, -0.28);
  wShape.lineTo(0, -0.16);
  wShape.closePath();
  const wGeo = new THREE.ExtrudeGeometry(wShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });

  // Central pressurized cyan plasma core & brass cross-manifolds
  const coreHull = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.46, 14), steelMat);
  coreHull.position.set(0, 0.02, 0.04);
  rocketBody.add(coreHull);
  const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.28, 12), plasmaMat);
  coreGlow.position.set(0, 0.02, 0.06);
  rocketBody.add(coreGlow);
  [-0.14, 0.16].forEach((py) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 8), copperMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, 0.02);
    rocketBody.add(pipe);
  });

  [-0.18, 0.18].forEach((tx) => {
    const side = Math.sign(tx);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 18), hullMat);
    tank.position.x = tx;
    rocketBody.add(tank);

    const intakeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 16), plasmaMat);
    intakeCollar.rotation.x = Math.PI / 2;
    intakeCollar.position.set(tx, 0.36, 0);
    rocketBody.add(intakeCollar);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.32, 18), goldMat);
    nose.position.set(tx, 0.52, 0);
    rocketBody.add(nose);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.09, 18), steelMat);
    belt.position.set(tx, 0.08, 0);
    rocketBody.add(belt);

    const winglet = new THREE.Mesh(wGeo, hullMat);
    winglet.scale.x = side;
    winglet.position.set(tx + side * 0.08, -0.06, -0.016);
    rocketBody.add(winglet);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 6),
      new THREE.MeshBasicMaterial({ color: side < 0 ? 0x38bdf8 : 0xfde047 })
    );
    beacon.position.set(tx + side * 0.38, -0.28, 0);
    rocketBody.add(beacon);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.148, 0.16, 16), steelMat);
    nozzle.position.set(tx, -0.44, 0);
    rocketBody.add(nozzle);

    const nozzleRim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.016, 8, 16), copperMat);
    nozzleRim.rotation.x = Math.PI / 2;
    nozzleRim.position.set(tx, -0.52, 0);
    rocketBody.add(nozzleRim);

    const throat = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), coreFlameMat);
    throat.scale.set(1, 0.5, 1);
    throat.position.set(tx, -0.5, 0);
    rocketBody.add(throat);

    const flameHalo = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.76, 12), flameHaloMat);
    flameHalo.rotation.x = Math.PI;
    flameHalo.position.set(tx, -0.84, 0);
    rocketBody.add(flameHalo);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.58, 10), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.set(tx, -0.76, 0);
    rocketBody.add(flame);

    const innerCore = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 8), coreFlameMat);
    innerCore.rotation.x = Math.PI;
    innerCore.position.set(tx, -0.63, 0);
    rocketBody.add(innerCore);

    const machRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 14), shockMat);
    machRing.rotation.x = Math.PI / 2;
    machRing.position.set(tx, -0.68, 0);
    rocketBody.add(machRing);
  });

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.14), steelMat);
  rocketBody.add(bridge);
  group.add(rocketBody);

  // Dual angled holographic power-up orbit rings
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 8, 28), ringMat);
  halo.rotation.x = Math.PI * 0.48;
  halo.position.y = -0.32;
  group.add(halo);

  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.024, 6, 24), shockMat);
  halo2.rotation.x = Math.PI * 0.34;
  halo2.rotation.y = 0.45;
  halo2.position.y = -0.05;
  group.add(halo2);

  return group;
}

export function createNitroPickup(): THREE.Group {
  const group = new THREE.Group();
  const canisterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.16,
    metalness: 0.55,
    clearcoat: 0.95,
    emissive: 0x0369a1,
    emissiveIntensity: 0.45,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    roughness: 0.25,
    metalness: 0.6,
    emissive: 0xca8a04,
    emissiveIntensity: 0.45,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });

  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 16), canisterMat);
  bottle.rotation.z = 0.28;
  group.add(bottle);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.16, 16), capMat);
  collar.rotation.z = 0.28;
  collar.position.set(-0.12, 0.42, 0);
  group.add(collar);

  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10), boltMat);
  valve.rotation.z = 0.28;
  valve.position.set(-0.16, 0.54, 0);
  group.add(valve);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 8, 18), boltMat);
  ring1.rotation.x = Math.PI / 2;
  ring1.rotation.y = 0.28;
  group.add(ring1);

  return group;
}

export function createMagnetPickup(): THREE.Group {
  const group = new THREE.Group();
  const redMat = new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    roughness: 0.2,
    metalness: 0.35,
    clearcoat: 0.9,
    emissive: 0x991b1b,
    emissiveIntensity: 0.42,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
    metalness: 0.88,
    emissive: 0x64748b,
    emissiveIntensity: 0.28,
  });
  const goldHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
  });

  const horseshoe = new THREE.Group();
  horseshoe.rotation.z = -0.22;

  // U-arch (upper semi-torus)
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.105, 12, 22, Math.PI), redMat);
  arch.position.y = 0.08;
  horseshoe.add(arch);

  // Twin parallel legs + magnetized silver pole tips
  [-0.28, 0.28].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.24, 12), redMat);
    leg.position.set(lx, -0.04, 0);
    horseshoe.add(leg);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.16, 12), tipMat);
    tip.position.set(lx, -0.24, 0);
    horseshoe.add(tip);
  });

  group.add(horseshoe);

  // Orbiting gold field ring so the magnet stands out unmistakably on the track
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.036, 8, 24), goldHaloMat);
  halo.rotation.x = Math.PI * 0.42;
  group.add(halo);

  return group;
}

export function createShieldPickup(): THREE.Group {
  const group = new THREE.Group();
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0x22d3ee,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    emissive: 0x0891b2,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x06b6d4,
    roughness: 0.18,
    metalness: 0.45,
    clearcoat: 0.9,
    emissive: 0x0e7490,
    emissiveIntensity: 0.52,
  });
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
  });

  // Translucent outer energy bubble
  const outerOrb = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 14), bubbleMat);
  group.add(outerOrb);

  // Inner faceted cyan crest core
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), coreMat);
  crest.scale.set(0.95, 1.18, 0.52);
  group.add(crest);

  // Bright orbital energy ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.036, 8, 24), rimMat);
  ring.rotation.x = Math.PI * 0.36;
  group.add(ring);

  return group;
}

export function createWingsPickup(): THREE.Group {
  const group = new THREE.Group();
  const boostTex = getBoostDetailTextures();
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.18,
    metalness: 0.78,
    clearcoat: 0.94,
    emissive: 0xd97706,
    emissiveIntensity: 0.38,
  });
  const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.28, metalness: 0.7 });
  const featherMat = new THREE.MeshStandardMaterial({
    color: boostTex ? 0xffffff : 0xfef9c3,
    ...(boostTex ? { map: boostTex.goldenFeatherMap, bumpMap: boostTex.goldenFeatherBump, bumpScale: 0.022 } : {}),
    roughness: 0.3,
    metalness: 0.26,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25,
  });
  const crystalMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.86 });
  const innerHaloMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 });

  // Ornate royal-gold & cobalt sky-crystal emblem
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), goldMat);
  gem.scale.set(0.88, 1.32, 0.62);
  group.add(gem);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 22), cobaltMat);
  frame.scale.set(0.88, 1.24, 0.78);
  frame.position.z = 0.04;
  group.add(frame);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), crystalMat);
  core.scale.set(0.85, 1.28, 0.72);
  core.position.z = 0.12;
  group.add(core);

  // Twin sculpted leading spars + 6 layered primaries + 3 secondary coverts per side
  const fShape = new THREE.Shape();
  fShape.moveTo(0, 0.068);
  fShape.quadraticCurveTo(0.36, 0.105, 0.72, 0);
  fShape.quadraticCurveTo(0.38, -0.088, 0, -0.068);
  fShape.closePath();
  const fGeo = new THREE.ExtrudeGeometry(fShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });

  const sparShape = new THREE.Shape();
  sparShape.moveTo(0, 0.055);
  sparShape.quadraticCurveTo(0.34, 0.24, 0.76, 0.14);
  sparShape.quadraticCurveTo(0.4, 0.09, 0, -0.055);
  sparShape.closePath();
  const sparGeo = new THREE.ExtrudeGeometry(sparShape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.008,
    bevelSegments: 2,
  });

  [-1, 1].forEach((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.13, 0.04, 0);

    const spar = new THREE.Mesh(sparGeo, goldMat);
    spar.scale.x = side;
    spar.position.z = -0.02;
    wing.add(spar);

    for (let f = 0; f < 6; f++) {
      const blade = new THREE.Mesh(fGeo, f % 2 === 0 ? featherMat : goldMat);
      const sLen = 1.04 - f * 0.125;
      blade.scale.set(side * sLen, 1.0 - f * 0.05, 1);
      blade.position.set(side * (0.04 + f * 0.028), 0.18 - f * 0.086, -0.01 + 0.012 * f);
      blade.rotation.z = side * (0.34 - f * 0.165);
      wing.add(blade);
    }
    for (let c = 0; c < 3; c++) {
      const covert = new THREE.Mesh(fGeo, c % 2 === 0 ? goldMat : featherMat);
      covert.scale.set(side * (0.62 - c * 0.08), 0.85, 0.9);
      covert.position.set(side * (0.05 + c * 0.055), 0.12 - c * 0.06, 0.036 + c * 0.004);
      covert.rotation.z = side * (0.28 - c * 0.14);
      wing.add(covert);
    }
    const tipCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), crystalMat);
    tipCrystal.scale.set(1.5, 0.52, 0.52);
    tipCrystal.position.set(side * 0.8, 0.16, 0.015);
    tipCrystal.rotation.z = side * 0.22;
    wing.add(tipCrystal);
    group.add(wing);
  });

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.036, 8, 28), haloMat);
  halo.rotation.x = Math.PI * 0.44;
  group.add(halo);

  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 6, 24), innerHaloMat);
  halo2.rotation.x = -Math.PI * 0.32;
  halo2.rotation.y = 0.4;
  group.add(halo2);

  return group;
}

export function createLightningPickup(): THREE.Group {
  const group = new THREE.Group();
  const boltMat = new THREE.MeshPhysicalMaterial({
    color: 0xfde047,
    roughness: 0.12,
    metalness: 0.45,
    clearcoat: 1.0,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.68,
  });
  const coilMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.88,
  });
  const coreHaloMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });

  // Iconic bold faceted 3D lightning bolt (upper slanted prism + lower tapered spike)
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.14), boltMat);
  upper.position.set(-0.08, 0.22, 0);
  upper.rotation.z = -0.32;
  group.add(upper);

  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.15), boltMat);
  cross.position.set(0.0, 0.0, 0);
  group.add(cross);

  const lower = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.64, 4), boltMat);
  lower.position.set(0.08, -0.26, 0);
  lower.rotation.z = Math.PI - 0.34;
  group.add(lower);

  // Electric aura sphere & crossed violet coil rings
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), coreHaloMat);
  group.add(orb);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.036, 8, 24), coilMat);
  ring1.rotation.x = Math.PI * 0.32;
  ring1.rotation.y = 0.24;
  group.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.026, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  ring2.rotation.x = -Math.PI * 0.34;
  ring2.rotation.y = -0.45;
  group.add(ring2);

  return group;
}

// Deterministic continuous 2D ridged multifractal heightfield for realistic Himalayan mountain ranges
function mountainNoise2(x: number, z: number): number {
  const s1 = Math.sin(x * 0.031 + z * 0.023);
  const c1 = Math.cos(x * 0.019 - z * 0.037 + 1.2);
  const s2 = Math.sin(x * 0.067 - z * 0.053 + 2.4);
  const c2 = Math.cos(x * 0.11 + z * 0.089 + 0.7);
  const s3 = Math.sin(x * 0.21 + z * 0.17);
  const ridge1 = 1 - Math.abs(s1 * 0.6 + c1 * 0.4);
  const ridge2 = 1 - Math.abs(s2 * 0.55 + c2 * 0.45);
  return ridge1 * 0.58 + ridge2 * 0.3 + (s3 * 0.5 + 0.5) * 0.12;
}

export function createHimalayanMountainRange(textures?: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();

  // 1. Continuous High Himalayan Range (Annapurna & Machhapuchhre Fishtail Massif with Slope-Based Snow & Rock Arêtes)
  const highW = 720;
  const highD = 220;
  const highGeo = new THREE.PlaneGeometry(highW, highD, 112, 36);
  highGeo.rotateX(-Math.PI / 2);
  const hPos = highGeo.attributes.position;

  const peakCenters = [
    { x: -245, z: 10, w: 105, h: 108 },
    { x: -115, z: -8, w: 120, h: 138 }, // Annapurna massif
    { x: 16, z: 4, w: 92, h: 128 }, // Machhapuchhre main spire
    { x: 52, z: 14, w: 68, h: 108 }, // Fishtail twin spire
    { x: 165, z: -4, w: 118, h: 124 },
    { x: 285, z: 15, w: 105, h: 102 },
  ];

  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const z = hPos.getZ(i);
    const ridgeBase = Math.exp(-Math.pow((z - 5) / 76, 2));

    let peakMassif = 0;
    for (let p = 0; p < peakCenters.length; p++) {
      const pk = peakCenters[p];
      const dx = (x - pk.x) / pk.w;
      const dz = (z - pk.z) / 72;
      const d = Math.sqrt(dx * dx + dz * dz);
      const tent = Math.max(0, 1 - d * 0.85);
      peakMassif = Math.max(peakMassif, Math.pow(tent, 1.32) * pk.h);
    }

    const crag = mountainNoise2(x * 1.15, z * 1.15);
    const ridgeDetail = Math.abs(Math.sin(x * 0.095 + crag * 2.4)) * 0.16;
    const saddle = ridgeBase * 34 * (0.45 + crag * 0.55);
    const y = Math.max(peakMassif * (0.60 + crag * 0.56 + ridgeDetail), saddle) - 10;
    hPos.setY(i, y);
  }
  highGeo.computeVertexNormals();

  const hNorm = highGeo.attributes.normal;
  const hColors = new Float32Array(hPos.count * 3);
  const snowBright = new THREE.Color(0xfffaf0);
  const snowShadow = new THREE.Color(0x638ec6);
  const graniteDark = new THREE.Color(0x162030);
  const graniteLight = new THREE.Color(0x46586e);
  const screeTint = new THREE.Color(0x2a3948);
  const hazeCol = new THREE.Color(0x7cb9e8);
  const tmpC = new THREE.Color();

  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const y = hPos.getY(i);
    const z = hPos.getZ(i);
    const nx = hNorm.getX(i);
    const ny = hNorm.getY(i);
    const crag = mountainNoise2(x * 1.3, z * 1.3);

    // Sun comes from (+x, +y, +z) -> faces with nx > 0 catch warm highlights
    const sunFace = THREE.MathUtils.clamp(nx * 0.8 + 0.55, 0, 1);
    tmpC.copy(graniteDark).lerp(graniteLight, sunFace * 0.75 + crag * 0.25);
    if (y < 28) {
      tmpC.lerp(screeTint, 0.45);
    }

    // Physical snow accumulation: stays on high ledges & couloirs (higher ny), shears off steep cliff faces
    const snowLine = 22 + crag * 18;
    const altSnow = THREE.MathUtils.clamp((y - snowLine) / 26, 0, 1);
    const slopeHold = THREE.MathUtils.clamp((ny - 0.36) / 0.28, 0, 1);
    const snowMask = THREE.MathUtils.clamp(altSnow * (0.35 + 0.65 * slopeHold), 0, 1);
    const sCol = tmpC.clone().copy(snowShadow).lerp(snowBright, sunFace);
    tmpC.lerp(sCol, snowMask);

    // Atmospheric aerial perspective haze at valley base
    const valleyHaze = THREE.MathUtils.clamp(1 - (y + 10) / 36, 0, 0.38);
    tmpC.lerp(hazeCol, valleyHaze);

    hColors[i * 3] = tmpC.r;
    hColors[i * 3 + 1] = tmpC.g;
    hColors[i * 3 + 2] = tmpC.b;
  }
  highGeo.setAttribute('color', new THREE.BufferAttribute(hColors, 3));

  const highMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    ...(textures
      ? {
          normalMap: textures.rockNormal,
          normalScale: new THREE.Vector2(1.85, 1.85),
        }
      : {}),
    roughness: 0.9,
    metalness: 0.02,
    fog: false,
  });
  const highRange = new THREE.Mesh(highGeo, highMat);
  highRange.position.set(0, 0, -278);
  group.add(highRange);

  // 2. Continuous Midground Emerald-Pine Himalayan Foothill Ridge
  const footGeo = new THREE.PlaneGeometry(580, 145, 108, 30);
  footGeo.rotateX(-Math.PI / 2);
  const fPos = footGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const envZ = Math.exp(-Math.pow(z / 54, 2));
    // Open river/lake valley gap in the center (x around 0) rising steeply on left & right flanks
    const valleyGap = THREE.MathUtils.clamp(Math.abs(x) / 55, 0.42, 1.0);
    const n = mountainNoise2(x * 1.45 + 30, z * 1.45 - 12);
    const hillUndulate =
      (Math.sin(x * 0.022 + 0.7) * 0.5 + 0.5) * 26 +
      (Math.cos(x * 0.048 - 1.1) * 0.5 + 0.5) * 14;
    const y = envZ * valleyGap * (16 + hillUndulate + n * 20) - 6;
    fPos.setY(i, y);
  }
  footGeo.computeVertexNormals();

  const fNorm = footGeo.attributes.normal;
  const fColors = new Float32Array(fPos.count * 3);
  const forestDeep = new THREE.Color(0x102b1c);
  const forestSun = new THREE.Color(0x2d6930);
  const ridgeStone = new THREE.Color(0x3f4d4a);

  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const y = fPos.getY(i);
    const z = fPos.getZ(i);
    const nx = fNorm.getX(i);
    const ny = fNorm.getY(i);
    const sunFace = THREE.MathUtils.clamp(nx * 0.75 + 0.5, 0, 1);
    const n = mountainNoise2(x * 2, z * 2);

    tmpC.copy(forestDeep).lerp(forestSun, sunFace * 0.65 + n * 0.35);
    const rockyCliff = THREE.MathUtils.clamp((0.68 - ny) * 2.4, 0, 0.65);
    tmpC.lerp(ridgeStone, rockyCliff);
    const mistBlend = THREE.MathUtils.clamp(1 - (y + 6) / 28, 0, 0.3);
    tmpC.lerp(hazeCol, mistBlend);

    fColors[i * 3] = tmpC.r;
    fColors[i * 3 + 1] = tmpC.g;
    fColors[i * 3 + 2] = tmpC.b;
  }
  footGeo.setAttribute('color', new THREE.BufferAttribute(fColors, 3));

  const footMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    ...(textures
      ? {
          normalMap: textures.rockNormal,
          normalScale: new THREE.Vector2(1.45, 1.45),
        }
      : {}),
    roughness: 0.92,
    metalness: 0.0,
    fog: false,
  });
  const foothillRange = new THREE.Mesh(footGeo, footMat);
  foothillRange.position.set(0, 0, -182);
  group.add(foothillRange);

  // 3. Soft Layered Valley Mist Veil & Drifting Cloud Wisps
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xdff0ff,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    fog: false,
  });
  const cloudGeo = new THREE.IcosahedronGeometry(11, 1);
  for (let c = 0; c < 14; c++) {
    const cluster = new THREE.Group();
    const cx = -195 + c * 30;
    const cz = -212 - (c % 4) * 14;
    const cy = 12 + (c % 3) * 4;
    cluster.position.set(cx, cy, cz);
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(cloudGeo, mistMat);
      puff.position.set((p - 1) * 10, (p % 2) * 1.5, (p % 2) * -3);
      puff.scale.set(2.4 - p * 0.25, 0.22, 0.8);
      cluster.add(puff);
    }
    group.add(cluster);
  }

  return group;
}

const _phewaBoatProtoCache = new Map<number, THREE.Group>();
_sharedCacheResetters.push(() => {
  _phewaBoatProtoCache.clear();
});

export function createPhewaBoat(textures: ProceduralTextureSet, hullColor = 0x0284c7): THREE.Group {
  const cached = _phewaBoatProtoCache.get(hullColor);
  if (cached) {
    return cached.clone(true);
  }
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: hullColor,
    roughness: 0.58,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.78,
  });

  // Sleek curved Nepali Doonga canoe silhouette extruded vertically
  const boatShape = new THREE.Shape();
  boatShape.moveTo(0, 2.0);
  boatShape.quadraticCurveTo(0.68, 0.9, 0.62, 0);
  boatShape.quadraticCurveTo(0.68, -0.9, 0, -2.0);
  boatShape.quadraticCurveTo(-0.68, -0.9, -0.62, 0);
  boatShape.quadraticCurveTo(-0.68, 0.9, 0, 2.0);

  const hullGeo = new THREE.ExtrudeGeometry(boatShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.28;
  hull.castShadow = true;
  group.add(hull);

  // Gunwale yellow trim + wooden rowing benches + oar
  [-0.75, 0.75].forEach((bz) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.28), woodMat);
    bench.position.set(0, 0.34, bz);
    group.add(bench);
  });

  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 2.4), trimMat);
  rim.position.set(0.56, 0.32, 0);
  group.add(rim);

  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 6), woodMat);
  oar.rotation.x = Math.PI / 2;
  oar.rotation.z = 0.18;
  oar.position.set(-0.22, 0.39, 0.15);
  group.add(oar);

  markTreeShared(group);
  _phewaBoatProtoCache.set(hullColor, group);
  return group.clone(true);
}

// Drooping curved bough frond plane for realistic conifer needles and maple foliage cards
function makeCurvedFrondGeo(width: number, length: number, droop: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 2, 3);
  geo.translate(0, -length * 0.5, 0); // pivot at stem base
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.abs(y) / length;
    const zCurve = -Math.pow(t, 1.5) * droop - Math.abs(x) * 0.15;
    pos.setZ(i, zCurve);
  }
  geo.computeVertexNormals();
  return geo;
}

const _pineFrondLarge = markShared(makeCurvedFrondGeo(2.55, 2.25, 0.54));
const _pineFrondMid = markShared(makeCurvedFrondGeo(2.05, 1.85, 0.42));
const _pineFrondTop = markShared(makeCurvedFrondGeo(1.42, 1.32, 0.28));
const _leafCardGeo = markShared(makeCurvedFrondGeo(2.35, 2.2, 0.36));

interface TreeSharedGeos {
  roots: THREE.CylinderGeometry;
  trunk: THREE.CylinderGeometry;
  branch: THREE.CylinderGeometry;
  upperBranch: THREE.CylinderGeometry;
  lowerCore: THREE.ConeGeometry;
  upperCore: THREE.ConeGeometry;
  snowCap: THREE.ConeGeometry;
  innerHeart: THREE.DodecahedronGeometry;
  snowMat: THREE.MeshStandardMaterial;
}
let _treeSharedGeos: TreeSharedGeos | null = null;
_sharedCacheResetters.push(() => {
  _treeSharedGeos = null;
});
function getTreeSharedGeos(): TreeSharedGeos {
  if (!_treeSharedGeos) {
    _treeSharedGeos = {
      roots: markShared(new THREE.CylinderGeometry(0.24, 0.48, 0.65, 8)),
      trunk: markShared(new THREE.CylinderGeometry(0.11, 0.28, 4.2, 9)),
      branch: markShared(new THREE.CylinderGeometry(0.055, 0.11, 1.35, 6)),
      upperBranch: markShared(new THREE.CylinderGeometry(0.04, 0.085, 1.3, 6)),
      lowerCore: markShared(new THREE.ConeGeometry(0.95, 2.8, 8)),
      upperCore: markShared(new THREE.ConeGeometry(0.62, 2.15, 8)),
      snowCap: markShared(new THREE.ConeGeometry(0.68, 1.35, 7)),
      innerHeart: markShared(new THREE.DodecahedronGeometry(0.38, 0)),
      snowMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 })),
    };
  }
  return _treeSharedGeos;
}

export function createDetailedTree(
  biome: string,
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  variant = 0,
  frondCardMat?: THREE.Material,
  useBroadleaf = false
): THREE.Group {
  const tg = getTreeSharedGeos();
  const group = new THREE.Group();

  // Tapered root flare + textured bark trunk + gnarled lower & upper limbs
  const roots = new THREE.Mesh(tg.roots, barkMat);
  roots.position.y = 0.32;
  group.add(roots);

  const trunk = new THREE.Mesh(tg.trunk, barkMat);
  trunk.position.y = 2.2;
  trunk.castShadow = true;
  group.add(trunk);

  [-1, 1].forEach((side, bIdx) => {
    const branch = new THREE.Mesh(tg.branch, barkMat);
    branch.position.set(side * 0.44, 2.1 + bIdx * 0.55, (bIdx === 0 ? 1 : -1) * 0.18);
    branch.rotation.z = -side * 0.78;
    group.add(branch);
  });

  const isConifer =
    !useBroadleaf && (biome === 'lake' || biome === 'kathmandu' || biome === 'everest' || biome === 'lumbini');
  const cardMat = frondCardMat ?? foliageMat;

  if (isConifer) {
    // Rich double-cone dark evergreen core for lush inner leaf volume
    const lowerCore = new THREE.Mesh(tg.lowerCore, foliageMat);
    lowerCore.position.y = 2.85;
    lowerCore.castShadow = true;
    group.add(lowerCore);

    const upperCore = new THREE.Mesh(tg.upperCore, foliageMat);
    upperCore.position.y = 4.15;
    group.add(upperCore);

    // 5 dense, staggered whorls of drooping Himalayan Deodar cedar needle-boughs (29 fronds + spire!)
    const whorls = [
      { y: 1.95, count: 7, pitch: 1.08, geo: _pineFrondLarge },
      { y: 2.55, count: 7, pitch: 1.02, geo: _pineFrondLarge },
      { y: 3.15, count: 6, pitch: 0.94, geo: _pineFrondMid },
      { y: 3.72, count: 5, pitch: 0.84, geo: _pineFrondMid },
      { y: 4.24, count: 4, pitch: 0.72, geo: _pineFrondTop },
    ];
    whorls.forEach((w, wIdx) => {
      for (let i = 0; i < w.count; i++) {
        const yaw = (i / w.count) * Math.PI * 2 + wIdx * 0.48 + variant * 0.8;
        const pivot = new THREE.Group();
        pivot.position.set(0, w.y + (i % 2) * 0.1, 0);
        pivot.rotation.y = yaw;

        const frond = new THREE.Mesh(w.geo, cardMat);
        frond.rotation.x = -w.pitch;
        frond.rotation.z = ((i % 3) - 1) * 0.12;
        frond.castShadow = false;
        pivot.add(frond);
        group.add(pivot);
      }
    });

    // Crossed upright needle tuft spire at tree apex
    for (let s = 0; s < 3; s++) {
      const spire = new THREE.Mesh(_pineFrondTop, cardMat);
      spire.position.set(0, 4.95, 0);
      spire.rotation.y = s * (Math.PI / 3) + variant;
      spire.rotation.x = 0.24;
      spire.scale.set(0.75, 0.82, 0.75);
      group.add(spire);
    }

    if (biome === 'everest') {
      const snowCap = new THREE.Mesh(tg.snowCap, tg.snowMat);
      snowCap.position.y = 4.65;
      group.add(snowCap);
    }
  } else {
    // Extra upper forked branches reaching deep into broadleaf crown
    [-1, 1].forEach((side, uIdx) => {
      const upperBranch = new THREE.Mesh(tg.upperBranch, barkMat);
      upperBranch.position.set(uIdx === 0 ? 0.16 : -0.16, 3.1, side * 0.36);
      upperBranch.rotation.x = side * 0.72;
      group.add(upperBranch);
    });

    // Subtle dark inner branch-heart shadow core (small enough to stay completely hidden behind leaves)
    const innerHeart = new THREE.Mesh(tg.innerHeart, foliageMat);
    innerHeart.position.set(0, 3.55, 0);
    innerHeart.castShadow = true;
    group.add(innerHeart);

    // 14 dense overlapping 3-plane leaf clusters = 42 rich leafy cards forming a full, airy natural crown!
    const clusters = [
      { x: 0, y: 3.45, z: 0, s: 1.24 },
      { x: 0, y: 4.15, z: 0, s: 1.08 },
      { x: -0.76, y: 3.2, z: 0.42, s: 1.02 },
      { x: 0.74, y: 3.26, z: -0.38, s: 1.04 },
      { x: -0.3, y: 3.65, z: -0.74, s: 1.0 },
      { x: 0.34, y: 3.6, z: 0.7, s: 1.02 },
      { x: -0.86, y: 3.58, z: -0.34, s: 0.94 },
      { x: 0.84, y: 3.54, z: 0.36, s: 0.96 },
      { x: 0, y: 4.58, z: 0.12, s: 0.88 },
      { x: -0.44, y: 2.86, z: 0.66, s: 0.88 },
      { x: 0.46, y: 2.88, z: -0.64, s: 0.9 },
      { x: -0.52, y: 4.02, z: 0.44, s: 0.86 },
      { x: 0.5, y: 4.05, z: -0.42, s: 0.86 },
      { x: 0.08, y: 3.05, z: 0.58, s: 0.88 },
    ];
    clusters.forEach((c, idx) => {
      for (let cross = 0; cross < 3; cross++) {
        const card = new THREE.Mesh(_leafCardGeo, cardMat);
        card.position.set(c.x, c.y + 0.5, c.z);
        card.rotation.y = variant + idx * 0.85 + cross * (Math.PI / 3);
        card.rotation.x = cross === 0 ? 0.38 : cross === 1 ? -0.34 : 0.1;
        card.scale.setScalar(c.s);
        card.castShadow = false;
        group.add(card);
      }
    });
  }

  return group;
}

export function createLeafyBush(
  cardMat: THREE.Material,
  _foliageMat: THREE.Material,
  variant = 0
): THREE.Group {
  const group = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + variant * 0.7;
    const card = new THREE.Mesh(_leafCardGeo, cardMat);
    card.position.set(Math.cos(ang) * 0.24, 0.92 + (i % 2) * 0.18, Math.sin(ang) * 0.24);
    card.rotation.y = ang;
    card.rotation.x = i % 2 === 0 ? 0.45 : -0.38;
    card.scale.setScalar(0.58 + (i % 3) * 0.09);
    group.add(card);
  }
  return group;
}

export function createPalmTree(
  textures: ProceduralTextureSet,
  variant = 0,
  frondMatOverride?: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0x8a6440,
    roughness: 0.9,
  });
  const frondMat =
    frondMatOverride ??
    new THREE.MeshStandardMaterial({
      map: textures.palmFrondMap,
      alphaTest: 0.24,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.82 });

  const lean = ((variant % 3) - 1) * 0.25;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.4, 1.8, 0),
    new THREE.Vector3(lean, 3.6, 0.1),
    new THREE.Vector3(lean * 1.4, 5.1, 0.2),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.19, 8, false), trunkMat);
  trunk.castShadow = true;
  group.add(trunk);

  const crownPos = curve.getPoint(1);
  // Coconuts tucked under palm crown
  for (let c = 0; c < 4; c++) {
    const ang = (c / 4) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), nutMat);
    nut.position.set(
      crownPos.x + Math.cos(ang) * 0.2,
      crownPos.y - 0.12,
      crownPos.z + Math.sin(ang) * 0.2
    );
    group.add(nut);
  }

  // 2 lush tiers of serrated emerald palm fronds (8 wide lower + 5 upper crown spears = 13 fronds!)
  const lowerFrondGeo = makeCurvedFrondGeo(1.48, 2.75, 0.78);
  for (let i = 0; i < 8; i++) {
    const yaw = (i / 8) * Math.PI * 2 + variant * 0.5;
    const pivot = new THREE.Group();
    pivot.position.copy(crownPos);
    pivot.rotation.y = yaw;
    const frond = new THREE.Mesh(lowerFrondGeo, frondMat);
    frond.rotation.x = -1.24 - (i % 2) * 0.16;
    frond.castShadow = true;
    pivot.add(frond);
    group.add(pivot);
  }

  const upperFrondGeo = makeCurvedFrondGeo(1.25, 2.15, 0.52);
  for (let i = 0; i < 5; i++) {
    const yaw = (i / 5) * Math.PI * 2 + variant * 0.5 + 0.35;
    const pivot = new THREE.Group();
    pivot.position.set(crownPos.x, crownPos.y + 0.08, crownPos.z);
    pivot.rotation.y = yaw;
    const frond = new THREE.Mesh(upperFrondGeo, frondMat);
    frond.rotation.x = -0.68 - (i % 2) * 0.14;
    frond.castShadow = true;
    pivot.add(frond);
    group.add(pivot);
  }

  return group;
}

const _lotusClusterProtoCache = new Map<boolean, THREE.Group>();
_sharedCacheResetters.push(() => {
  _lotusClusterProtoCache.clear();
});

export function createLotusCluster(pinkTone = true): THREE.Group {
  const cached = _lotusClusterProtoCache.get(pinkTone);
  if (cached) {
    return cached.clone(true);
  }
  const group = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: pinkTone ? 0xf9a8d4 : 0xfff1f2,
    roughness: 0.38,
  });
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  // 2 lily pads
  const pad1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.04, 14, 1, false, 0.3, Math.PI * 1.82),
    padMat
  );
  pad1.position.y = 0.03;
  group.add(pad1);

  const pad2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 0.035, 12, 1, false, 1.4, Math.PI * 1.8),
    padMat
  );
  pad2.position.set(0.62, 0.025, 0.32);
  group.add(pad2);

  // Layered lotus blossom petals
  const blossom = new THREE.Group();
  blossom.position.set(0.04, 0.14, 0.02);
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), centerMat);
  blossom.add(center);

  const petalGeo = new THREE.ConeGeometry(0.09, 0.26, 6);
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 6 : 8;
    const tilt = ring === 0 ? 0.55 : 0.98;
    const rad = ring === 0 ? 0.14 : 0.22;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + ring * 0.3;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.scale.set(1.0, 1.0, 0.45);
      petal.position.set(Math.cos(ang) * rad, 0.04, Math.sin(ang) * rad);
      petal.rotation.y = -ang + Math.PI / 2;
      petal.rotation.x = tilt;
      blossom.add(petal);
    }
  }
  group.add(blossom);

  markTreeShared(group);
  _lotusClusterProtoCache.set(pinkTone, group);
  return group.clone(true);
}

export interface RiverFishRig {
  group: THREE.Group;
  tailPivot: THREE.Group;
  ripple: THREE.Mesh;
}

interface SharedFishAssets {
  variants: Array<{
    bodyMat: THREE.MeshStandardMaterial;
    finMat: THREE.MeshStandardMaterial;
    gillMat: THREE.MeshStandardMaterial;
    barbelMat: THREE.MeshStandardMaterial;
  }>;
  eyeRimMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  irisMat: THREE.MeshBasicMaterial;
  glintMat: THREE.MeshBasicMaterial;
  bodyGeo: THREE.LatheGeometry;
  lipGeo: THREE.TorusGeometry;
  barbelGeo: THREE.CylinderGeometry;
  gillPlateGeo: THREE.SphereGeometry;
  gillSlitGeo: THREE.TorusGeometry;
  eyeRimGeo: THREE.SphereGeometry;
  eyeRingGeo: THREE.SphereGeometry;
  pupilGeo: THREE.SphereGeometry;
  glintGeo: THREE.SphereGeometry;
  dorsalFinGeo: THREE.ExtrudeGeometry;
  pecFinGeo: THREE.ExtrudeGeometry;
  pelvicFinGeo: THREE.ExtrudeGeometry;
  analFinGeo: THREE.ExtrudeGeometry;
  peduncleGeo: THREE.CylinderGeometry;
  caudalFinGeo: THREE.ExtrudeGeometry;
  rippleGeo: THREE.BufferGeometry;
}

let _fishSharedAssets: SharedFishAssets | null = null;

function createFishScaleTexture(mode: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // LatheGeometry U wraps around circumference: after rotateX(+PI/2), U=0/1 is BELLY (-Y), U=0.25/0.75 are FLANKS, U=0.5 is DORSAL BACK (+Y)
  const bg = ctx.createLinearGradient(0, 0, w, 0);
  if (mode === 0) {
    // Golden Mahseer (Sahar): pearl belly -> molten gold flanks -> rich olive-bronze dorsal spine
    bg.addColorStop(0.0, '#fffbeb');
    bg.addColorStop(0.12, '#fef0c7');
    bg.addColorStop(0.24, '#f5c542');
    bg.addColorStop(0.38, '#c78a14');
    bg.addColorStop(0.5, '#6c4f12');
    bg.addColorStop(0.62, '#c78a14');
    bg.addColorStop(0.76, '#f5c542');
    bg.addColorStop(0.88, '#fef0c7');
    bg.addColorStop(1.0, '#fffbeb');
  } else if (mode === 1) {
    // Kohaku / Sanke Koi: pearlescent ivory base with bold vermilion saddle markings across dorsal top
    bg.addColorStop(0.0, '#fff7ed');
    bg.addColorStop(0.5, '#ffffff');
    bg.addColorStop(1.0, '#fff7ed');
  } else {
    // Himalayan Rainbow Trout (Asala): silver belly -> rose-magenta lateral stripe -> teal flanks -> deep sapphire dorsal
    bg.addColorStop(0.0, '#f0f9ff');
    bg.addColorStop(0.14, '#bae6fd');
    bg.addColorStop(0.25, '#f472b6');
    bg.addColorStop(0.35, '#1e88b5');
    bg.addColorStop(0.5, '#0c3b61');
    bg.addColorStop(0.65, '#1e88b5');
    bg.addColorStop(0.75, '#f472b6');
    bg.addColorStop(0.86, '#bae6fd');
    bg.addColorStop(1.0, '#f0f9ff');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Species markings positioned along dorsal back (center x ≈ w/2) & upper flanks
  if (mode === 1) {
    // Bold Kohaku vermilion-orange saddle patches + ink-charcoal sumi spots across dorsal ridge
    ctx.fillStyle = '#ea580c';
    [
      { x: w * 0.5, y: 20, rx: 66, ry: 20 },
      { x: w * 0.44, y: 66, rx: 72, ry: 26 },
      { x: w * 0.56, y: 106, rx: 52, ry: 18 },
    ].forEach((p) => {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0.12, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#1e293b';
    [
      { x: w * 0.34, y: 46, r: 9 },
      { x: w * 0.64, y: 44, r: 10 },
      { x: w * 0.42, y: 88, r: 8 },
      { x: w * 0.6, y: 92, r: 7 },
    ].forEach((s) => {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (mode === 2) {
    // Crisp dark trout speckles across dorsal back & upper flanks (centered around w * 0.5)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
    for (let i = 0; i < 44; i++) {
      const sx = w * 0.24 + ((i * 53) % (w * 0.52));
      const sy = 10 + ((i * 37) % 108);
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.2 + (i % 3) * 0.8, 1.8 + (i % 2) * 0.7, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Mahseer subtle bronze dorsal shoulder bars
    ctx.fillStyle = 'rgba(120, 53, 15, 0.26)';
    for (let i = 0; i < 7; i++) {
      const sy = 20 + i * 14;
      ctx.fillRect(w * 0.32, sy, w * 0.36, 4);
    }
  }

  // Crisp overlapping hand-drawn fish scales across the body (below head line y > 18)
  const cols = 16;
  const rows = 14;
  const cellW = w / cols;
  const cellH = (h - 14) / rows;
  for (let r = 0; r < rows; r++) {
    const cy = 10 + r * cellH;
    const offset = r % 2 === 0 ? 0 : cellW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const cx = col * cellW + offset;
      ctx.strokeStyle =
        mode === 0
          ? 'rgba(120, 53, 15, 0.42)'
          : mode === 1
          ? 'rgba(148, 163, 184, 0.32)'
          : 'rgba(15, 76, 129, 0.36)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(cx, cy, cellW * 0.54, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(cx, cy - 1, cellW * 0.42, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
    }
  }

  // Darker head cap shading near snout (bottom of V in canvas corresponds to +Z head)
  const headGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  headGrad.addColorStop(0, 'rgba(0,0,0,0)');
  headGrad.addColorStop(1, mode === 0 ? 'rgba(92,52,8,0.22)' : mode === 2 ? 'rgba(12,74,110,0.25)' : 'rgba(234,88,12,0.12)');
  ctx.fillStyle = headGrad;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  return tex;
}

function createFishFinTexture(tintHex: string, edgeHex: string): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, S, 0, 0);
  grad.addColorStop(0.0, tintHex);
  grad.addColorStop(0.7, tintHex);
  grad.addColorStop(1.0, edgeHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Delicate translucent radiating fin rays
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const xBase = S * 0.5 + (t - 0.5) * S * 0.65;
    const xTip = t * S;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(xBase, S);
    ctx.lineTo(xTip, 0);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(xBase + 1.5, S);
    ctx.lineTo(xTip + 1.5, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  return tex;
}

function createFishSharedAssets(): SharedFishAssets {
  const finColors = [
    { base: '#f59e0b', edge: '#b45309', gill: 0x92400e, barbel: 0xd97706 }, // Mahseer
    { base: '#fed7aa', edge: '#f97316', gill: 0xc2410c, barbel: 0xfb923c }, // Koi
    { base: '#7dd3fc', edge: '#0369a1', gill: 0xbe185d, barbel: 0x0284c7 }, // Trout
  ];

  // Sculpted fusiform body profile along Y (0 = caudal tail root, 1.02 = rounded nose), later rotated so nose = +Z
  const pts = [
    new THREE.Vector2(0.02, -0.52),
    new THREE.Vector2(0.075, -0.45),
    new THREE.Vector2(0.11, -0.34),
    new THREE.Vector2(0.185, -0.18),
    new THREE.Vector2(0.245, 0.0),
    new THREE.Vector2(0.255, 0.14),
    new THREE.Vector2(0.23, 0.28),
    new THREE.Vector2(0.17, 0.41),
    new THREE.Vector2(0.095, 0.50),
    new THREE.Vector2(0.02, 0.535),
  ];
  const bodyGeo = markShared(new THREE.LatheGeometry(pts, 16));
  // Align nose along +Z, flatten laterally (X narrower, Y taller)
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.56, 0.94, 1.04);
  bodyGeo.computeVertexNormals();

  // Arched rayed dorsal fin shape
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0, 0);
  dorsalShape.quadraticCurveTo(0.14, 0.28, 0.34, 0.26);
  dorsalShape.quadraticCurveTo(0.46, 0.18, 0.48, 0);
  dorsalShape.closePath();
  const dorsalFinGeo = markShared(
    new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.016, bevelEnabled: false, curveSegments: 8 })
  );
  dorsalFinGeo.translate(-0.22, -0.02, -0.008);
  dorsalFinGeo.rotateY(Math.PI / 2);

  // Swept wing-like pectoral fin shape
  const pecShape = new THREE.Shape();
  pecShape.moveTo(0, 0);
  pecShape.quadraticCurveTo(0.16, 0.08, 0.34, -0.08);
  pecShape.quadraticCurveTo(0.22, -0.18, 0.02, -0.08);
  pecShape.closePath();
  const pecFinGeo = markShared(
    new THREE.ExtrudeGeometry(pecShape, { depth: 0.012, bevelEnabled: false, curveSegments: 7 })
  );
  pecFinGeo.translate(0, 0, -0.006);

  // Delicate ventral pelvic fin
  const pelvicShape = new THREE.Shape();
  pelvicShape.moveTo(0, 0);
  pelvicShape.quadraticCurveTo(0.08, -0.06, 0.2, -0.14);
  pelvicShape.quadraticCurveTo(0.06, -0.18, -0.02, -0.06);
  pelvicShape.closePath();
  const pelvicFinGeo = markShared(
    new THREE.ExtrudeGeometry(pelvicShape, { depth: 0.01, bevelEnabled: false, curveSegments: 6 })
  );
  pelvicFinGeo.translate(0, 0, -0.005);

  // Swept anal fin
  const analShape = new THREE.Shape();
  analShape.moveTo(0, 0);
  analShape.quadraticCurveTo(0.08, -0.16, 0.22, -0.13);
  analShape.quadraticCurveTo(0.24, -0.04, 0.2, 0);
  analShape.closePath();
  const analFinGeo = markShared(
    new THREE.ExtrudeGeometry(analShape, { depth: 0.012, bevelEnabled: false, curveSegments: 6 })
  );
  analFinGeo.translate(-0.08, 0, -0.006);
  analFinGeo.rotateY(Math.PI / 2);

  // Deeply forked graceful caudal tail fin
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.quadraticCurveTo(0.14, 0.14, 0.36, 0.29);
  tailShape.quadraticCurveTo(0.22, 0.06, 0.15, 0.0);
  tailShape.quadraticCurveTo(0.22, -0.06, 0.36, -0.29);
  tailShape.quadraticCurveTo(0.14, -0.14, 0, 0);
  const caudalFinGeo = markShared(
    new THREE.ExtrudeGeometry(tailShape, { depth: 0.014, bevelEnabled: false, curveSegments: 9 })
  );
  caudalFinGeo.translate(0, 0, -0.007);
  // Orient extending toward -Z (behind tailPivot)
  caudalFinGeo.rotateY(Math.PI / 2);

  // Double concentric surface ripple geometry (inner ring + crisp outer crest)
  const rInner = new THREE.RingGeometry(0.24, 0.30, 24);
  const rOuter = new THREE.RingGeometry(0.42, 0.49, 24);
  const rippleGeo = markShared(mergeStaticGeos([rInner, rOuter]));

  return {
    variants: [0, 1, 2].map((mode) => {
      const fc = finColors[mode];
      return {
        bodyMat: markShared(
          new THREE.MeshStandardMaterial({
            map: createFishScaleTexture(mode),
            roughness: mode === 1 ? 0.22 : 0.18,
            metalness: mode === 1 ? 0.24 : 0.52,
          })
        ),
        finMat: markShared(
          new THREE.MeshStandardMaterial({
            map: createFishFinTexture(fc.base, fc.edge),
            roughness: 0.3,
            metalness: 0.18,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.88,
          })
        ),
        gillMat: markShared(
          new THREE.MeshStandardMaterial({ color: fc.gill, roughness: 0.32, metalness: 0.35 })
        ),
        barbelMat: markShared(
          new THREE.MeshStandardMaterial({ color: fc.barbel, roughness: 0.42, metalness: 0.2 })
        ),
      };
    }),
    eyeRimMat: markShared(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.35 })),
    eyeMat: markShared(new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.06, metalness: 0.25 })),
    irisMat: markShared(new THREE.MeshBasicMaterial({ color: 0xfde047 })),
    glintMat: markShared(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    bodyGeo,
    lipGeo: markShared(new THREE.TorusGeometry(0.056, 0.017, 6, 12)),
    barbelGeo: markShared(new THREE.CylinderGeometry(0.008, 0.003, 0.16, 5)),
    gillPlateGeo: markShared(new THREE.SphereGeometry(0.115, 8, 6)),
    gillSlitGeo: markShared(new THREE.TorusGeometry(0.105, 0.011, 6, 10, Math.PI * 0.78)),
    eyeRimGeo: markShared(new THREE.SphereGeometry(0.052, 8, 6)),
    eyeRingGeo: markShared(new THREE.SphereGeometry(0.044, 8, 6)),
    pupilGeo: markShared(new THREE.SphereGeometry(0.029, 8, 6)),
    glintGeo: markShared(new THREE.SphereGeometry(0.011, 6, 4)),
    dorsalFinGeo,
    pecFinGeo,
    pelvicFinGeo,
    analFinGeo,
    peduncleGeo: markShared(new THREE.CylinderGeometry(0.072, 0.048, 0.16, 8)),
    caudalFinGeo,
    rippleGeo,
  };
}

function getFishSharedAssets(): SharedFishAssets {
  if (!_fishSharedAssets) {
    _fishSharedAssets = createFishSharedAssets();
  }
  return _fishSharedAssets;
}

/**
 * Ultra-Detailed Himalayan River Fish (*Macha*): Golden Mahseer (*Sahar*), Kohaku Koi & Rainbow Trout (*Asala*).
 * Uses sculpted fusiform LatheGeometry, procedural scale & fin-ray textures, gill plates, whiskers & full fin suite.
 * Reuses shared geometries/materials marked userData.shared = true for silky mobile WebGL performance.
 */
export function createRiverFish(variant = 0): RiverFishRig {
  const assets = getFishSharedAssets();
  const mode = Math.abs(variant) % 3;
  const v = assets.variants[mode];
  const group = new THREE.Group();

  const bodyGroup = new THREE.Group();
  // Sculpted fusiform body oriented forward along +Z
  const torso = new THREE.Mesh(assets.bodyGeo, v.bodyMat);
  bodyGroup.add(torso);

  // Expressive sculpted fish mouth lip ring
  const lip = new THREE.Mesh(assets.lipGeo, v.barbelMat);
  lip.scale.set(0.82, 0.62, 1.0);
  lip.position.set(0, -0.025, 0.545);
  bodyGroup.add(lip);

  // Twin golden sensory barbels (whiskers) on Golden Mahseer & Koi
  if (mode === 0 || mode === 1) {
    [-1, 1].forEach((side) => {
      const barbel = new THREE.Mesh(assets.barbelGeo, v.barbelMat);
      barbel.position.set(side * 0.072, -0.045, 0.50);
      barbel.rotation.z = side * 0.92;
      barbel.rotation.x = -0.42;
      bodyGroup.add(barbel);
    });
  }

  // Gill operculum plates, curved gill slits, glossy 3-layer eyes, pectoral & pelvic fins
  [-1, 1].forEach((side) => {
    // 3-layer glossy expressive eye (socket rim + golden iris + jet pupil + catchlight)
    const rim = new THREE.Mesh(assets.eyeRimGeo, assets.eyeRimMat);
    rim.scale.set(0.55, 0.92, 0.92);
    rim.position.set(side * 0.095, 0.06, 0.38);
    bodyGroup.add(rim);
    const eyeRing = new THREE.Mesh(assets.eyeRingGeo, assets.irisMat);
    eyeRing.scale.set(0.56, 0.95, 0.95);
    eyeRing.position.set(side * 0.106, 0.06, 0.384);
    bodyGroup.add(eyeRing);
    const pupil = new THREE.Mesh(assets.pupilGeo, assets.eyeMat);
    pupil.scale.set(0.6, 0.95, 0.95);
    pupil.position.set(side * 0.118, 0.06, 0.39);
    bodyGroup.add(pupil);
    const glint = new THREE.Mesh(assets.glintGeo, assets.glintMat);
    glint.position.set(side * 0.128, 0.074, 0.402);
    bodyGroup.add(glint);

    // Sculpted gill operculum plate + crisp curved gill slit
    const gillPlate = new THREE.Mesh(assets.gillPlateGeo, v.bodyMat);
    gillPlate.scale.set(0.28, 0.92, 0.65);
    gillPlate.position.set(side * 0.106, -0.005, 0.255);
    bodyGroup.add(gillPlate);

    const gillSlit = new THREE.Mesh(assets.gillSlitGeo, v.gillMat);
    gillSlit.position.set(side * 0.12, -0.005, 0.215);
    gillSlit.rotation.y = side * (Math.PI / 2 - 0.18);
    gillSlit.rotation.z = side > 0 ? -Math.PI * 0.42 : Math.PI * 0.58;
    bodyGroup.add(gillSlit);

    // Swept translucent rayed pectoral fins angled outward & backward (-Z)
    const pec = new THREE.Mesh(assets.pecFinGeo, v.finMat);
    pec.position.set(side * 0.12, -0.08, 0.16);
    pec.rotation.y = side > 0 ? 0.92 : Math.PI - 0.92;
    pec.rotation.z = -0.32;
    bodyGroup.add(pec);

    // Ventral pelvic fins swept outward & backward tucked beneath belly
    const pelvic = new THREE.Mesh(assets.pelvicFinGeo, v.finMat);
    pelvic.position.set(side * 0.055, -0.18, -0.02);
    pelvic.rotation.y = side > 0 ? 0.65 : Math.PI - 0.65;
    pelvic.rotation.x = 0.18;
    bodyGroup.add(pelvic);
  });

  // Prominent arched rayed dorsal fin
  const dorsal = new THREE.Mesh(assets.dorsalFinGeo, v.finMat);
  dorsal.position.set(0, 0.225, -0.02);
  bodyGroup.add(dorsal);

  // Rear anal fin
  const anal = new THREE.Mesh(assets.analFinGeo, v.finMat);
  anal.position.set(0, -0.14, -0.26);
  bodyGroup.add(anal);

  // Articulated caudal tail pivot with sculpted peduncle & deeply forked rayed tail fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.45);
  const peduncle = new THREE.Mesh(assets.peduncleGeo, v.bodyMat);
  peduncle.scale.set(0.55, 1.05, 1.0);
  peduncle.rotation.x = Math.PI / 2;
  peduncle.position.set(0, 0, -0.06);
  tailPivot.add(peduncle);
  const tailFin = new THREE.Mesh(assets.caudalFinGeo, v.finMat);
  tailFin.position.set(0, 0, -0.09);
  tailPivot.add(tailFin);
  bodyGroup.add(tailPivot);

  group.add(bodyGroup);

  // Per-fish opacity material on shared dual-concentric ripple ring geometry
  const ripple = new THREE.Mesh(
    assets.rippleGeo,
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = 0.03;
  group.add(ripple);

  return { group, tailPivot, ripple };
}

export interface HeronBirdRig {
  group: THREE.Group;
  neckPivot: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  leftWristPivot: THREE.Group;
  rightWristPivot: THREE.Group;
}

interface BirdSpeciesPalette {
  bodyMat: THREE.MeshStandardMaterial;
  wingMat: THREE.MeshStandardMaterial;
  covertMat: THREE.MeshStandardMaterial;
  tipMat: THREE.MeshStandardMaterial;
  neckMat: THREE.MeshStandardMaterial;
  crestMat: THREE.MeshStandardMaterial;
  beakMat: THREE.MeshStandardMaterial;
  beakTipMat: THREE.MeshStandardMaterial;
  legMat: THREE.MeshStandardMaterial;
  loreMat: THREE.MeshStandardMaterial;
  eyeRingMat: THREE.MeshBasicMaterial;
}

interface SharedHeronAssets {
  featherTex: THREE.CanvasTexture;
  featherBump: THREE.CanvasTexture;
  eyeMat: THREE.MeshStandardMaterial;
  eyeGlintMat: THREE.MeshBasicMaterial;
  rippleMat: THREE.MeshBasicMaterial;
  species: BirdSpeciesPalette[];
  torsoGeo: THREE.LatheGeometry;
  breastRuffGeo: THREE.ConeGeometry;
  scapularGeo: THREE.BufferGeometry;
  tailFeatherGeo: THREE.BufferGeometry;
  neckFlyingGeo: THREE.BufferGeometry;
  neckWadingGeo: THREE.BufferGeometry;
  headGeo: THREE.SphereGeometry;
  loreGeo: THREE.SphereGeometry;
  plumeSideGeo: THREE.BufferGeometry;
  plumeMidGeo: THREE.BufferGeometry;
  upperBeakGeo: THREE.ConeGeometry;
  lowerBeakGeo: THREE.ConeGeometry;
  beakTipGeo: THREE.ConeGeometry;
  irisGeo: THREE.SphereGeometry;
  pupilGeo: THREE.SphereGeometry;
  glintGeo: THREE.SphereGeometry;
  innerWingGeo: THREE.ExtrudeGeometry;
  innerCovertGeo: THREE.ExtrudeGeometry;
  outerWingGeo: THREE.ExtrudeGeometry;
  primaryFeatherGeos: THREE.BufferGeometry[];
  secondaryFeatherGeo: THREE.BufferGeometry;
  foldedWingGeo: THREE.ExtrudeGeometry;
  foldedTipGeo: THREE.BufferGeometry;
  thighCuffGeo: THREE.ConeGeometry;
  kneeJointGeo: THREE.SphereGeometry;
  flyLegGeo: THREE.CylinderGeometry;
  upperLegGeo: THREE.CylinderGeometry;
  lowerLegGeo: THREE.CylinderGeometry;
  toeGeo: THREE.CylinderGeometry;
  hindToeGeo: THREE.CylinderGeometry;
  rippleGeo: THREE.RingGeometry;
}

let _heronSharedAssets: SharedHeronAssets | null = null;
_sharedCacheResetters.push(() => {
  if (_heronSharedAssets) {
    _heronSharedAssets.featherTex.dispose();
    _heronSharedAssets.featherBump.dispose();
    _heronSharedAssets = null;
  }
});

function createFeatherPlumageMaps(): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = S;
  b.height = S;
  const bCtx = b.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, S, S);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, S, S);

    // Overlapping scalloped feather barbs for sunlit plumage depth
    const rows = 8;
    const cols = 6;
    const rh = S / rows;
    const cw = S / cols;
    for (let r = -1; r <= rows; r++) {
      const offsetX = r % 2 === 0 ? 0 : cw * 0.5;
      for (let col = -1; col <= cols; col++) {
        const cx = col * cw + offsetX + cw * 0.5;
        const cy = r * rh + rh * 0.5;

        const g = ctx.createRadialGradient(cx, cy - rh * 0.12, 1, cx, cy, cw * 0.62);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.68, '#edf2f7');
        g.addColorStop(1, '#cfd8e3');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, cw * 0.58, 0, Math.PI * 2);
        ctx.fill();

        // Delicate central feather rachis shaft line
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rh * 0.45);
        ctx.lineTo(cx, cy + rh * 0.45);
        ctx.stroke();

        // Matching bump map dome
        const bg = bCtx.createRadialGradient(cx, cy - rh * 0.15, 1, cx, cy, cw * 0.62);
        bg.addColorStop(0, '#e8e8e8');
        bg.addColorStop(0.75, '#969696');
        bg.addColorStop(1, '#323232');
        bCtx.fillStyle = bg;
        bCtx.beginPath();
        bCtx.arc(cx, cy, cw * 0.58, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  const color = new THREE.CanvasTexture(c);
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2, 2);
  color.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  return { color, bump };
}

function buildTaperedNeckGeo(
  curve: THREE.CatmullRomCurve3,
  rBase: number,
  rMid: number,
  rHead: number,
  tubularSegs = 14,
  radialSegs = 8
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const bn = frames.binormals[i];
    // Smooth organic taper: full feathered shoulder base -> slender neck -> subtle throat swell at head
    const r =
      t < 0.65
        ? THREE.MathUtils.lerp(rBase, rMid, Math.pow(t / 0.65, 0.85))
        : THREE.MathUtils.lerp(rMid, rHead, (t - 0.65) / 0.35);

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      verts.push(
        p.x + (n.x * cos + bn.x * sin) * r,
        p.y + (n.y * cos + bn.y * sin) * r,
        p.z + (n.z * cos + bn.z * sin) * r
      );
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return markShared(geo);
}

function buildCurvedFeatherBlade(len: number, width: number, arch = 0.04): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.62, len * 0.38, width * 0.34, len * 0.82);
  shape.quadraticCurveTo(0.02, len * 1.02, 0, len);
  shape.quadraticCurveTo(-width * 0.16, len * 0.96, -width * 0.42, len * 0.72);
  shape.quadraticCurveTo(-width * 0.56, len * 0.34, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 5);
  // Subtle natural quill camber arch
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / Math.max(0.001, len)));
    pos.setZ(i, Math.sin(t * Math.PI) * arch + t * t * arch * 0.5);
  }
  geo.computeVertexNormals();
  return markShared(geo);
}

function getHeronSharedAssets(): SharedHeronAssets {
  if (_heronSharedAssets) return _heronSharedAssets;

  const { color: featherTex, bump: featherBump } = createFeatherPlumageMaps();

  // Streamlined teardrop bird torso (revolved along Y then rotated so chest leads +Z, rump tapers -Z)
  const torsoPts = [
    new THREE.Vector2(0.001, -0.58), // narrow rump tip
    new THREE.Vector2(0.11, -0.46),
    new THREE.Vector2(0.20, -0.26),
    new THREE.Vector2(0.245, -0.02), // broad ribcage
    new THREE.Vector2(0.255, 0.20), // proud feathered breast
    new THREE.Vector2(0.21, 0.37),
    new THREE.Vector2(0.125, 0.49), // smooth neck collar
    new THREE.Vector2(0.001, 0.54),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(0.92, 0.96, 1.0);
  torsoGeo.computeVertexNormals();

  // Organic S-curved tapered necks
  const flyingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.07, 0.16),
    new THREE.Vector3(0, -0.02, 0.30),
    new THREE.Vector3(0, 0.08, 0.46),
    new THREE.Vector3(0, 0.10, 0.58),
  ]);
  const wadingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.18, 0.17),
    new THREE.Vector3(0, 0.42, 0.12),
    new THREE.Vector3(0, 0.64, 0.02),
    new THREE.Vector3(0, 0.84, 0.11),
  ]);

  // Cambered curved airfoil INNER wing (extends along +X; leading edge = -Y -> +Z after rotateX(-PI/2))
  const innerShape = new THREE.Shape();
  innerShape.moveTo(0, -0.22); // root leading edge
  innerShape.bezierCurveTo(0.32, -0.28, 0.72, -0.30, 1.04, -0.22); // graceful arched wrist leading edge
  innerShape.lineTo(1.04, 0.24); // wrist trailing edge
  // Scalloped secondary feather trailing edge back to shoulder flank
  innerShape.quadraticCurveTo(0.88, 0.30, 0.76, 0.25);
  innerShape.quadraticCurveTo(0.62, 0.34, 0.48, 0.27);
  innerShape.quadraticCurveTo(0.32, 0.36, 0.16, 0.31);
  innerShape.quadraticCurveTo(0.06, 0.34, 0, 0.29);
  innerShape.closePath();

  const innerWingGeo = new THREE.ExtrudeGeometry(innerShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 8,
  });
  innerWingGeo.rotateX(-Math.PI / 2);
  // Subtle airfoil lift camber upward at mid-chord
  const iwPos = innerWingGeo.attributes.position;
  for (let i = 0; i < iwPos.count; i++) {
    const x = iwPos.getX(i);
    const z = iwPos.getZ(i);
    const camber = Math.cos(Math.min(1, Math.abs(z) / 0.34) * (Math.PI * 0.5)) * 0.036;
    const arch = Math.sin(Math.min(1, x / 1.04) * Math.PI) * 0.045;
    iwPos.setY(i, iwPos.getY(i) + camber + arch);
  }
  innerWingGeo.computeVertexNormals();

  // Overlapping upper covert feather layer along leading 60% of inner wing
  const covertShape = new THREE.Shape();
  covertShape.moveTo(0, -0.21);
  covertShape.bezierCurveTo(0.32, -0.27, 0.70, -0.29, 0.98, -0.20);
  covertShape.quadraticCurveTo(0.75, 0.02, 0.48, 0.04);
  covertShape.quadraticCurveTo(0.22, 0.08, 0, 0.05);
  covertShape.closePath();
  const innerCovertGeo = new THREE.ExtrudeGeometry(covertShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 1,
    curveSegments: 6,
  });
  innerCovertGeo.rotateX(-Math.PI / 2);

  // Swept tapered OUTER wing hand (attached at wristPivot x=0..0.88)
  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, -0.20);
  outerShape.quadraticCurveTo(0.42, -0.17, 0.84, 0.02); // swept leading edge
  outerShape.quadraticCurveTo(0.68, 0.14, 0.54, 0.14);
  outerShape.quadraticCurveTo(0.40, 0.22, 0.26, 0.19);
  outerShape.quadraticCurveTo(0.12, 0.26, 0, 0.22);
  outerShape.closePath();
  const outerWingGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 7,
  });
  outerWingGeo.rotateX(-Math.PI / 2);

  // Sculpted curved folded wing panel for wading stance (length along sx -> mapped to -Z by rotateY(+PI/2)!)
  const foldShape = new THREE.Shape();
  foldShape.moveTo(-0.26, 0.08); // rounded shoulder front (z = +0.26)
  foldShape.bezierCurveTo(-0.18, 0.22, 0.16, 0.20, 0.42, 0.11); // high arched upper back curve
  foldShape.quadraticCurveTo(0.64, 0.04, 0.74, -0.04); // sleek tapered primary tip behind rump (z = -0.74)
  foldShape.quadraticCurveTo(0.56, -0.14, 0.22, -0.17); // graceful rounded lower flank
  foldShape.bezierCurveTo(-0.08, -0.18, -0.26, -0.08, -0.26, 0.08);
  foldShape.closePath();
  const foldedWingGeo = new THREE.ExtrudeGeometry(foldShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 8,
  });
  foldedWingGeo.translate(0, 0, -0.0275);
  foldedWingGeo.rotateY(Math.PI / 2);

  const makeMat = (col: number, rough: number, useMap = true, metal = 0.0, doubleSided = false) => {
    const params: THREE.MeshStandardMaterialParameters = {
      color: col,
      roughness: rough,
      metalness: metal,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    };
    if (useMap) {
      params.map = featherTex;
      params.bumpMap = featherBump;
      params.bumpScale = 0.022;
    }
    return markShared(new THREE.MeshStandardMaterial(params));
  };

  // 3 Authentic Nepali Himalayan Bird Species (all shared cached materials!)
  const species: BirdSpeciesPalette[] = [
    // 0: Snow-White Himalayan Egret (Bakula)
    {
      bodyMat: makeMat(0xffffff, 0.50, true, 0.0, false),
      wingMat: makeMat(0xf1f5f9, 0.54, true, 0.0, true),
      covertMat: makeMat(0xfefcf6, 0.48, true, 0.0, true),
      tipMat: makeMat(0x283548, 0.62, false, 0.05, true),
      neckMat: makeMat(0xfcfdff, 0.52, true, 0.0, false),
      crestMat: makeMat(0xffffff, 0.45, false, 0.0, true),
      beakMat: makeMat(0xf59e0b, 0.30, false, 0.14, false),
      beakTipMat: makeMat(0x3b2f2f, 0.36, false, 0.1, false),
      legMat: makeMat(0x334155, 0.55, false, 0.06, false),
      loreMat: makeMat(0xc5d86d, 0.52, false, 0.0, false),
      eyeRingMat: markShared(new THREE.MeshBasicMaterial({ color: 0xfde047 })),
    },
    // 1: Silvery Black-necked Himalayan Crane (Karyang-kurung)
    {
      bodyMat: makeMat(0xdce6f0, 0.52, true, 0.02, false),
      wingMat: makeMat(0xcbd5e1, 0.56, true, 0.02, true),
      covertMat: makeMat(0xe2e8f0, 0.50, true, 0.0, true),
      tipMat: makeMat(0x1e293b, 0.58, false, 0.06, true),
      neckMat: makeMat(0x1f2937, 0.58, true, 0.04, false),
      crestMat: makeMat(0xdc2626, 0.42, false, 0.0, true),
      beakMat: makeMat(0xd9a13b, 0.34, false, 0.12, false),
      beakTipMat: makeMat(0x4a3b2c, 0.40, false, 0.08, false),
      legMat: makeMat(0x1e293b, 0.56, false, 0.05, false),
      loreMat: makeMat(0x991b1b, 0.50, false, 0.0, false),
      eyeRingMat: markShared(new THREE.MeshBasicMaterial({ color: 0xfbbf24 })),
    },
    // 2: Iridescent Sapphire & Copper Himalayan Monal (Danphe)
    {
      bodyMat: makeMat(0x0f5f8c, 0.36, true, 0.32, false),
      wingMat: makeMat(0x16807b, 0.38, true, 0.28, true),
      covertMat: makeMat(0xc2410c, 0.34, true, 0.35, true),
      tipMat: makeMat(0x0f172a, 0.48, false, 0.18, true),
      neckMat: makeMat(0x0b7a5e, 0.32, true, 0.36, false),
      crestMat: makeMat(0x2dd4bf, 0.30, false, 0.32, true),
      beakMat: makeMat(0xeab308, 0.30, false, 0.18, false),
      beakTipMat: makeMat(0x292524, 0.36, false, 0.10, false),
      legMat: makeMat(0x57534e, 0.58, false, 0.05, false),
      loreMat: makeMat(0x38bdf8, 0.42, false, 0.15, false),
      eyeRingMat: markShared(new THREE.MeshBasicMaterial({ color: 0xfef08a })),
    },
  ];

  _heronSharedAssets = {
    featherTex,
    featherBump,
    eyeMat: markShared(new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.06, metalness: 0.15 })),
    eyeGlintMat: markShared(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    rippleMat: markShared(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    ),
    species,
    torsoGeo: markShared(torsoGeo),
    breastRuffGeo: markShared(new THREE.ConeGeometry(0.065, 0.28, 5)),
    scapularGeo: buildCurvedFeatherBlade(0.42, 0.14, 0.045),
    tailFeatherGeo: buildCurvedFeatherBlade(0.48, 0.13, -0.025),
    neckFlyingGeo: buildTaperedNeckGeo(flyingCurve, 0.125, 0.058, 0.072, 14, 8),
    neckWadingGeo: buildTaperedNeckGeo(wadingCurve, 0.13, 0.056, 0.072, 14, 8),
    headGeo: markShared(new THREE.SphereGeometry(0.118, 12, 10)),
    loreGeo: markShared(new THREE.SphereGeometry(0.042, 6, 5)),
    plumeSideGeo: buildCurvedFeatherBlade(0.32, 0.042, -0.03),
    plumeMidGeo: buildCurvedFeatherBlade(0.44, 0.052, -0.045),
    upperBeakGeo: markShared(new THREE.ConeGeometry(0.042, 0.44, 7)),
    lowerBeakGeo: markShared(new THREE.ConeGeometry(0.032, 0.40, 6)),
    beakTipGeo: markShared(new THREE.ConeGeometry(0.02, 0.13, 6)),
    irisGeo: markShared(new THREE.SphereGeometry(0.030, 8, 6)),
    pupilGeo: markShared(new THREE.SphereGeometry(0.020, 8, 6)),
    glintGeo: markShared(new THREE.SphereGeometry(0.008, 5, 5)),
    innerWingGeo: markShared(innerWingGeo),
    innerCovertGeo: markShared(innerCovertGeo),
    outerWingGeo: markShared(outerWingGeo),
    primaryFeatherGeos: [0, 1, 2, 3, 4, 5].map((f) =>
      buildCurvedFeatherBlade(0.56 - f * 0.055, 0.095 - f * 0.006, 0.055 - f * 0.005)
    ),
    secondaryFeatherGeo: buildCurvedFeatherBlade(0.28, 0.105, -0.02),
    foldedWingGeo: markShared(foldedWingGeo),
    foldedTipGeo: buildCurvedFeatherBlade(0.34, 0.12, -0.025),
    thighCuffGeo: markShared(new THREE.ConeGeometry(0.085, 0.24, 8)),
    kneeJointGeo: markShared(new THREE.SphereGeometry(0.032, 7, 6)),
    flyLegGeo: markShared(new THREE.CylinderGeometry(0.021, 0.015, 0.98, 6)),
    upperLegGeo: markShared(new THREE.CylinderGeometry(0.026, 0.021, 0.50, 7)),
    lowerLegGeo: markShared(new THREE.CylinderGeometry(0.019, 0.015, 0.62, 7)),
    toeGeo: markShared(new THREE.CylinderGeometry(0.011, 0.006, 0.26, 5)),
    hindToeGeo: markShared(new THREE.CylinderGeometry(0.010, 0.005, 0.14, 5)),
    rippleGeo: markShared(new THREE.RingGeometry(0.16, 0.26, 18)),
  };
  return _heronSharedAssets;
}

/**
 * Detailed Himalayan Bird Rig (Egret / Bakula, Black-necked Crane, and Danphe Monal).
 * Features procedural feather textures, sculpted teardrop torso, layered scapular & chest plumes,
 * tapered S-curve neck, two-part dagger beak, glossy ringed eyes with catchlights,
 * and curved two-joint airfoil wings with fanned upturned primary feathers.
 */
export function createHeronBird(flying = false, variant = 0): HeronBirdRig {
  const assets = getHeronSharedAssets();
  const pal = assets.species[Math.abs(variant) % assets.species.length];
  const group = new THREE.Group();

  const bodyAnchor = new THREE.Group();
  bodyAnchor.position.y = flying ? 0 : 1.06;
  group.add(bodyAnchor);

  // 1. Sculpted Streamlined Teardrop Torso
  const torso = new THREE.Mesh(assets.torsoGeo, pal.bodyMat);
  torso.rotation.x = flying ? 0.04 : -0.34;
  bodyAnchor.add(torso);

  // Soft silky breast aigrette ruff tufts down the chest
  for (let i = -1; i <= 1; i++) {
    const ruff = new THREE.Mesh(assets.breastRuffGeo, pal.covertMat);
    ruff.position.set(i * 0.075, flying ? -0.10 : -0.05, flying ? 0.30 : 0.34);
    ruff.rotation.x = flying ? -Math.PI * 0.62 : Math.PI * 0.88;
    ruff.rotation.z = i * 0.16;
    ruff.scale.setScalar(i === 0 ? 1.15 : 0.92);
    bodyAnchor.add(ruff);
  }

  // Draped back mantle scapular plumes flowing over rump
  for (let i = -1; i <= 1; i++) {
    const scap = new THREE.Mesh(assets.scapularGeo, i === 0 ? pal.covertMat : pal.wingMat);
    scap.position.set(i * 0.09, flying ? 0.21 : 0.12, -0.04);
    scap.rotation.x = -Math.PI / 2 - (flying ? 0.06 : -0.36);
    scap.rotation.z = i * 0.14;
    bodyAnchor.add(scap);
  }

  // 2. Fanned 5-Feather Layered Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, flying ? 0.01 : -0.18, -0.46);
  tailPivot.rotation.x = -Math.PI / 2 - (flying ? 0.02 : -0.32);
  for (let i = -2; i <= 2; i++) {
    const tf = new THREE.Mesh(
      assets.tailFeatherGeo,
      variant === 2 && Math.abs(i) === 2 ? pal.covertMat : Math.abs(i) >= 1 ? pal.wingMat : pal.tipMat
    );
    tf.position.set(i * 0.036, 0, Math.abs(i) * -0.008);
    tf.rotation.z = -i * 0.15;
    tf.scale.set(0.95, 1.0 - Math.abs(i) * 0.08, 1.0);
    tailPivot.add(tf);
  }
  bodyAnchor.add(tailPivot);

  // 3. Organic Tapered S-Curved Neck, Sculpted Head, Crest Plumes & Two-Part Dagger Beak
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, flying ? 0.04 : 0.26, 0.34);
  const neckMesh = new THREE.Mesh(flying ? assets.neckFlyingGeo : assets.neckWadingGeo, pal.neckMat);
  neckPivot.add(neckMesh);

  const headPos = flying ? new THREE.Vector3(0, 0.10, 0.60) : new THREE.Vector3(0, 0.87, 0.12);
  const head = new THREE.Mesh(assets.headGeo, variant === 1 ? pal.neckMat : pal.bodyMat);
  head.scale.set(0.84, 0.86, 1.28);
  head.position.copy(headPos);
  neckPivot.add(head);

  // Graceful sweeping crest plumes off the crown
  [-0.032, 0, 0.032].forEach((px, idx) => {
    const plume = new THREE.Mesh(idx === 1 ? assets.plumeMidGeo : assets.plumeSideGeo, pal.crestMat);
    plume.position.set(px, headPos.y + 0.072, headPos.z - 0.09);
    plume.rotation.x = -Math.PI * 0.60 + (idx === 1 ? 0.08 : 0.0);
    plume.rotation.z = px * 3.8;
    neckPivot.add(plume);
  });

  // Two-part elongated dagger beak with darker sharp tip
  const beakPitch = flying ? 0.04 : 0.18;
  const upperBeak = new THREE.Mesh(assets.upperBeakGeo, pal.beakMat);
  upperBeak.rotation.x = Math.PI / 2 + beakPitch;
  upperBeak.scale.set(0.86, 1.0, 0.66);
  upperBeak.position.set(0, headPos.y + 0.004, headPos.z + 0.29);
  neckPivot.add(upperBeak);

  const lowerBeak = new THREE.Mesh(assets.lowerBeakGeo, pal.beakMat);
  lowerBeak.rotation.x = Math.PI / 2 + beakPitch - 0.03;
  lowerBeak.scale.set(0.76, 1.0, 0.56);
  lowerBeak.position.set(0, headPos.y - 0.022, headPos.z + 0.26);
  neckPivot.add(lowerBeak);

  const beakTip = new THREE.Mesh(assets.beakTipGeo, pal.beakTipMat);
  beakTip.rotation.x = Math.PI / 2 + beakPitch;
  beakTip.position.set(0, headPos.y - (flying ? 0.01 : 0.045), headPos.z + 0.48);
  neckPivot.add(beakTip);

  // Colored facial lores, glossy ringed eyes & crisp white catchlight glints
  [-1, 1].forEach((side) => {
    const lore = new THREE.Mesh(assets.loreGeo, pal.loreMat);
    lore.scale.set(0.7, 0.65, 1.35);
    lore.position.set(side * 0.062, headPos.y + 0.012, headPos.z + 0.11);
    neckPivot.add(lore);

    const iris = new THREE.Mesh(assets.irisGeo, pal.eyeRingMat);
    iris.position.set(side * 0.075, headPos.y + 0.026, headPos.z + 0.056);
    neckPivot.add(iris);

    const pupil = new THREE.Mesh(assets.pupilGeo, assets.eyeMat);
    pupil.position.set(side * 0.089, headPos.y + 0.026, headPos.z + 0.064);
    neckPivot.add(pupil);

    const glint = new THREE.Mesh(assets.glintGeo, assets.eyeGlintMat);
    glint.position.set(side * 0.102, headPos.y + 0.034, headPos.z + 0.071);
    neckPivot.add(glint);
  });
  bodyAnchor.add(neckPivot);

  // 4. Two-Joint Cambered Airfoil Wings (Flying) OR Sculpted Layered Folded Wings (Wading)
  const leftWingPivot = new THREE.Group();
  const rightWingPivot = new THREE.Group();
  const leftWristPivot = new THREE.Group();
  const rightWristPivot = new THREE.Group();
  leftWingPivot.position.set(-0.18, flying ? 0.09 : 0.08, 0.06);
  rightWingPivot.position.set(0.18, flying ? 0.09 : 0.08, 0.06);

  [
    { pivot: leftWingPivot, wrist: leftWristPivot, side: -1 },
    { pivot: rightWingPivot, wrist: rightWristPivot, side: 1 },
  ].forEach(({ pivot, wrist, side }) => {
    if (flying) {
      const innerGroup = new THREE.Group();
      // Mirror left wing cleanly using group scale; materials are DoubleSide so normals stay bright!
      innerGroup.scale.set(side, 1, 1);

      const innerWing = new THREE.Mesh(assets.innerWingGeo, pal.wingMat);
      innerGroup.add(innerWing);

      const covert = new THREE.Mesh(assets.innerCovertGeo, pal.covertMat);
      covert.position.set(0, 0.036, 0.01);
      innerGroup.add(covert);

      // Overlapping scalloped secondary trailing feathers along back edge
      for (let s = 0; s < 4; s++) {
        const sf = new THREE.Mesh(assets.secondaryFeatherGeo, s === 3 ? pal.tipMat : pal.wingMat);
        sf.position.set(0.20 + s * 0.22, 0.015, -0.22);
        sf.rotation.x = -Math.PI / 2 - 0.06;
        sf.rotation.z = -0.08 - s * 0.04;
        innerGroup.add(sf);
      }

      pivot.add(innerGroup);

      // Outer wrist articulation segment for fluid whip-like wave on every wingbeat!
      wrist.position.set(side * 1.0, 0.04, 0.0);
      const outerGroup = new THREE.Group();
      outerGroup.scale.set(side, 1, 1);

      const outerWing = new THREE.Mesh(assets.outerWingGeo, pal.wingMat);
      outerGroup.add(outerWing);

      // 6 Fanned upturned primary "finger" flight feathers radiating clearly from the wingtip
      for (let f = 0; f < 6; f++) {
        const pf = new THREE.Mesh(assets.primaryFeatherGeos[f], f < 4 ? pal.tipMat : pal.wingMat);
        const spread = 0.02 + f * 0.18;
        pf.position.set(0.74 - f * 0.08, 0.025, 0.01 - f * 0.055);
        pf.rotation.order = 'YXZ';
        pf.rotation.x = -Math.PI / 2 + 0.14 - f * 0.03; // gentle aerodynamic upturned tip curl
        pf.rotation.z = -(Math.PI / 2) + spread;
        outerGroup.add(pf);
      }

      wrist.add(outerGroup);
      pivot.add(wrist);
    } else {
      const folded = new THREE.Mesh(assets.foldedWingGeo, pal.wingMat);
      folded.position.set(side * 0.025, 0.01, -0.02);
      folded.rotation.x = -0.32; // matches torso spine tilt cleanly backward & down
      folded.rotation.y = side * 0.08;
      pivot.add(folded);

      // Layered dark primary tips crossing gracefully over the rump
      for (let t = 0; t < 2; t++) {
        const tip = new THREE.Mesh(assets.foldedTipGeo, t === 0 ? pal.tipMat : pal.covertMat);
        tip.position.set(side * (0.04 - t * 0.015), -0.18 - t * 0.03, -0.52 - t * 0.06);
        tip.rotation.x = -Math.PI / 2 + 0.28;
        tip.rotation.z = -side * 0.16;
        pivot.add(tip);
      }
    }
    bodyAnchor.add(pivot);
  });

  // 5. Slender Articulated Legs, Feathered Thigh Cuffs, Ankle Joints, 4-Toe Feet & Water Ripples
  [-0.095, 0.095].forEach((lx, idx) => {
    if (flying) {
      const cuff = new THREE.Mesh(assets.thighCuffGeo, pal.bodyMat);
      cuff.rotation.x = -Math.PI / 2;
      cuff.position.set(lx, -0.10, -0.34);
      bodyAnchor.add(cuff);

      const leg = new THREE.Mesh(assets.flyLegGeo, pal.legMat);
      leg.rotation.x = Math.PI / 2 + 0.04;
      leg.position.set(lx, -0.08, -0.84);
      bodyAnchor.add(leg);
    } else {
      const zOff = idx === 0 ? -0.04 : 0.08;
      // Feathered upper drumstick cuff
      const cuff = new THREE.Mesh(assets.thighCuffGeo, pal.bodyMat);
      cuff.rotation.x = Math.PI;
      cuff.position.set(lx, -0.18, zOff);
      bodyAnchor.add(cuff);

      const upperLeg = new THREE.Mesh(assets.upperLegGeo, pal.legMat);
      upperLeg.position.set(lx, -0.40, zOff);
      upperLeg.rotation.x = idx === 0 ? 0.08 : -0.12;
      bodyAnchor.add(upperLeg);

      // True intertarsal ankle joint knob
      const knee = new THREE.Mesh(assets.kneeJointGeo, pal.legMat);
      knee.position.set(lx, -0.63, zOff + (idx === 0 ? -0.02 : 0.03));
      bodyAnchor.add(knee);

      const lowerLeg = new THREE.Mesh(assets.lowerLegGeo, pal.legMat);
      lowerLeg.position.set(lx, -0.86, zOff + (idx === 0 ? -0.02 : 0.02));
      bodyAnchor.add(lowerLeg);

      const footZ = zOff + (idx === 0 ? -0.02 : 0.02);
      // 3 splayed front toes + 1 backward hind hallux gripping the shallow river water
      [-0.36, 0, 0.36].forEach((rot) => {
        const toe = new THREE.Mesh(assets.toeGeo, pal.legMat);
        toe.rotation.x = Math.PI / 2;
        toe.rotation.z = rot;
        toe.position.set(lx + Math.sin(rot) * 0.09, -1.04, footZ + 0.11);
        bodyAnchor.add(toe);
      });
      const hindToe = new THREE.Mesh(assets.hindToeGeo, pal.legMat);
      hindToe.rotation.x = Math.PI / 2;
      hindToe.position.set(lx, -1.04, footZ - 0.08);
      bodyAnchor.add(hindToe);

      // Delicate shallow-water ripple ring hugging each planted wading leg
      const ripple = new THREE.Mesh(assets.rippleGeo, assets.rippleMat);
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(lx, -1.03, footZ);
      bodyAnchor.add(ripple);
    }
  });

  return { group, neckPivot, leftWingPivot, rightWingPivot, leftWristPivot, rightWristPivot };
}

// ============================================================================
// DISTANCE-PROGRESSIVE HIMALAYAN RIVER WILDLIFE
// (Turtle / Kachhuwa, Frog / Bhyaguto, Otter / Oot, Dolphin / Shish, Gharial)
// ============================================================================

export interface RiverTurtleRig {
  group: THREE.Group;
  flippers: THREE.Group[];
  headPivot: THREE.Group;
  ripple: THREE.Mesh;
}

export interface RiverFrogRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  ripple: THREE.Mesh;
}

export interface RiverOtterRig {
  group: THREE.Group;
  tailPivot: THREE.Group;
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  ripple: THREE.Mesh;
}

export interface RiverDolphinRig {
  group: THREE.Group;
  tailPivot: THREE.Group;
  ripple: THREE.Mesh;
}

export interface RiverGharialRig {
  group: THREE.Group;
  tailPivot: THREE.Group;
  headPivot: THREE.Group;
  ripple: THREE.Mesh;
}

function createWildlifeRippleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  const drawRing = (r: number, width: number, alpha: number) => {
    ctx.strokeStyle = `rgba(224, 248, 255, ${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  drawRing(32, 3.2, 0.72);
  drawRing(48, 2.2, 0.5);
  drawRing(60, 1.4, 0.25);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createTurtleShellTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createRadialGradient(256, 256, 18, 256, 256, 260);
  bg.addColorStop(0, '#6a8d3c');
  bg.addColorStop(0.48, '#41642b');
  bg.addColorStop(0.84, '#2a421d');
  bg.addColorStop(1, '#1a2b13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wet organic speckle across dome
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(182, 206, 118, 0.14)' : 'rgba(18, 30, 12, 0.18)';
    ctx.beginPath();
    ctx.arc((i * 73) % 512, (i * 137) % 512, 2 + (i % 6), 0, Math.PI * 2);
    ctx.fill();
  }

  const drawScute = (cx: number, cy: number, r: number, fill: string, centerTint: string) => {
    const drawPoly = (rad: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    drawPoly(r);
    const sg = ctx.createRadialGradient(cx - r * 0.16, cy - r * 0.16, r * 0.1, cx, cy, r);
    sg.addColorStop(0, centerTint);
    sg.addColorStop(0.7, fill);
    sg.addColorStop(1, '#1d2f14');
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = '#dfbe6f';
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // Inner bevel crevice seam
    drawPoly(r * 0.93);
    ctx.strokeStyle = 'rgba(20, 32, 12, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Concentric scute growth rings
    for (const frac of [0.76, 0.56, 0.36]) {
      drawPoly(r * frac);
      ctx.strokeStyle = `rgba(232, 208, 128, ${0.22 + (1 - frac) * 0.2})`;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
  };

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      const cx = col * 96 + (row % 2 === 1 ? 48 : 0) + 12;
      const cy = row * 84 + 24;
      const isCenter = Math.abs(col - 2.5) < 1.2;
      drawScute(
        cx,
        cy,
        46,
        isCenter ? '#466a2e' : '#3a5b28',
        isCenter ? '#8fb04d' : '#739540'
      );
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createTurtleShellBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, 512, 512);

  const drawScuteBump = (cx: number, cy: number, r: number) => {
    const drawPoly = (rad: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    drawPoly(r * 0.96);
    const bg = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.55, '#d0d0d0');
    bg.addColorStop(0.88, '#686868');
    bg.addColorStop(1, '#181818');
    ctx.fillStyle = bg;
    ctx.fill();

    for (const frac of [0.76, 0.56, 0.36]) {
      drawPoly(r * frac);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  };

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 6; col++) {
      drawScuteBump(col * 96 + (row % 2 === 1 ? 48 : 0) + 12, row * 84 + 24, 46);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createTurtleSkinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e6f35';
  ctx.fillRect(0, 0, 256, 256);
  // Crisp overlapping reptile pebble scales & golden olive flecks
  for (let i = 0; i < 260; i++) {
    const x = (i * 59) % 256;
    const y = (i * 89) % 256;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(28, 44, 16, 0.48)' : i % 3 === 1 ? 'rgba(146, 178, 96, 0.42)' : 'rgba(232, 210, 118, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, 5 + (i % 5), 3.4 + (i % 3), (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createTurtleSkinBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#505050';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = (i * 59) % 256;
    const y = (i * 89) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#dcdcdc' : '#969696';
    ctx.beginPath();
    ctx.ellipse(x, y, 4.6 + (i % 4), 3.2 + (i % 3), (i % 7) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createLilyPadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 12, 256, 256, 250);
  grad.addColorStop(0, '#7cc156');
  grad.addColorStop(0.55, '#428732');
  grad.addColorStop(0.88, '#285e20');
  grad.addColorStop(1, '#1b4315');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle dappled moss blotches
  for (let i = 0; i < 75; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(166, 224, 112, 0.14)' : 'rgba(22, 56, 18, 0.16)';
    ctx.beginPath();
    ctx.arc((i * 83) % 512, (i * 129) % 512, 10 + (i % 14), 0, Math.PI * 2);
    ctx.fill();
  }

  // Forked primary & secondary radial lotus pad veins
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.strokeStyle = 'rgba(196, 238, 134, 0.56)';
    ctx.lineWidth = i % 2 === 0 ? 4.2 : 2.8;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    const midX = 256 + Math.cos(a) * 145;
    const midY = 256 + Math.sin(a) * 145;
    ctx.lineTo(256 + Math.cos(a) * 238, 256 + Math.sin(a) * 238);
    ctx.stroke();

    // Forked outer vein tips
    ctx.lineWidth = 2.0;
    for (const df of [-0.14, 0.14]) {
      ctx.beginPath();
      ctx.moveTo(midX, midY);
      ctx.lineTo(256 + Math.cos(a + df) * 230, 256 + Math.sin(a + df) * 230);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFrogSkinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#4bb85b');
  g.addColorStop(0.5, '#258a42');
  g.addColorStop(1, '#4bb85b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle golden-lime dorsolateral stripes
  ctx.fillStyle = 'rgba(218, 248, 128, 0.55)';
  ctx.fillRect(46, 0, 12, 256);
  ctx.fillRect(198, 0, 12, 256);

  // Leopard river-frog spots with faint pale cream halo
  for (let i = 0; i < 34; i++) {
    const sx = (i * 61 + 23) % 256;
    const sy = (i * 47 + 19) % 256;
    const rx = 8 + (i % 7);
    const ry = 6 + (i % 5);
    ctx.fillStyle = 'rgba(220, 246, 178, 0.42)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx + 2.5, ry + 2.5, (i % 5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 === 0 ? '#1b4f26' : '#265322';
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, (i % 5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOtterFurTexture(): THREE.CanvasTexture {
  // LatheGeometry U=0/1 is belly (-Y), U=0.5 is dorsal back (+Y)
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#e8d0b5'); // soft cream belly
  g.addColorStop(0.22, '#bc926b'); // warm honey flank
  g.addColorStop(0.4, '#73482c'); // sleek chestnut shoulder
  g.addColorStop(0.5, '#4b2d1a'); // deep chocolate wet spine
  g.addColorStop(0.6, '#73482c');
  g.addColorStop(0.78, '#bc926b');
  g.addColorStop(1, '#e8d0b5');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Fine combed wet fur strokes running nose-to-tail
  for (let i = 0; i < 320; i++) {
    const x = (i * 19) % 256;
    const y = (i * 37) % 128;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 232, 200, 0.14)' : 'rgba(28, 16, 8, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 1.5, y + 14);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDolphinSkinTexture(): THREE.CanvasTexture {
  // LatheGeometry U=0/1 is belly (-Y), U=0.5 is dorsal back (+Y)
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, '#fae4ea'); // pearlescent blush belly
  g.addColorStop(0.2, '#e3c7d6'); // soft Himalayan river-dolphin rose flank
  g.addColorStop(0.36, '#9cb0c8'); // mist blue-lavender
  g.addColorStop(0.46, '#5f7f9e'); // deep slate-blue shoulder
  g.addColorStop(0.5, '#3e5e7a'); // dark glossy spine
  g.addColorStop(0.54, '#5f7f9e');
  g.addColorStop(0.64, '#9cb0c8');
  g.addColorStop(0.8, '#e3c7d6');
  g.addColorStop(1, '#fae4ea');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle iridescent water-caustic dappling & sleek flank markings
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 252, 255, 0.2)' : 'rgba(198, 224, 248, 0.14)';
    ctx.beginPath();
    ctx.ellipse((i * 57) % 512, (i * 41) % 256, 18 + (i % 10) * 2.5, 4 + (i % 3), 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  // Faint playful river-mark streaks along side shoulders
  ctx.strokeStyle = 'rgba(255, 240, 246, 0.28)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    const sy = 62 + k * 28;
    ctx.beginPath();
    ctx.moveTo(150, sy);
    ctx.quadraticCurveTo(175, sy + 6, 198, sy + 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(314, sy + 2);
    ctx.quadraticCurveTo(337, sy + 6, 362, sy);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGharialSkinTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4f5e32';
  ctx.fillRect(0, 0, 512, 256);

  // Dark olive cross-bands matching authentic Himalayan Gharial camouflage
  for (let x = 0; x < 512; x += 56) {
    const bg = ctx.createLinearGradient(x, 0, x + 28, 0);
    bg.addColorStop(0, 'rgba(26, 34, 16, 0)');
    bg.addColorStop(0.5, 'rgba(24, 32, 14, 0.56)');
    bg.addColorStop(1, 'rgba(26, 34, 16, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(x, 0, 28, 256);
  }

  // Individual armored rectangular osteoderm scale tiles
  const tw = 24;
  const th = 18;
  for (let row = 0; row < 256 / th; row++) {
    for (let col = 0; col < 512 / tw; col++) {
      const x = col * tw + (row % 2 === 1 ? 6 : 0);
      const y = row * th;
      const bright = (row + col) % 3 === 0;
      ctx.fillStyle = bright ? 'rgba(138, 152, 78, 0.22)' : 'rgba(42, 52, 24, 0.2)';
      ctx.fillRect(x + 2, y + 2, tw - 4, th - 4);
      ctx.strokeStyle = 'rgba(20, 28, 12, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + 1, y + 1, tw - 2, th - 2);
      // Tiny highlight edge on raised dorsal scale
      ctx.fillStyle = 'rgba(206, 214, 148, 0.14)';
      ctx.fillRect(x + 3, y + 2, tw - 6, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

interface SharedRiverWildlifeAssets {
  rippleTex: THREE.CanvasTexture;
  rippleGeo: THREE.PlaneGeometry;
  eyeBlackMat: THREE.MeshStandardMaterial;
  eyeGlintMat: THREE.MeshBasicMaterial;
  eyeGoldMat: THREE.MeshStandardMaterial;
  eyeAmberMat: THREE.MeshStandardMaterial;
  clawMat: THREE.MeshStandardMaterial;
  nostrilMat: THREE.MeshStandardMaterial;
  // Turtle
  turtleShellMat: THREE.MeshStandardMaterial;
  turtleScuteMat: THREE.MeshStandardMaterial;
  turtleRimMat: THREE.MeshStandardMaterial;
  turtleBellyMat: THREE.MeshStandardMaterial;
  turtleSkinMat: THREE.MeshStandardMaterial;
  turtleStripeMat: THREE.MeshStandardMaterial;
  turtleRedEarMat: THREE.MeshStandardMaterial;
  turtleWebMat: THREE.MeshStandardMaterial;
  turtleCarapaceGeo: THREE.SphereGeometry;
  turtleRimGeo: THREE.TorusGeometry;
  turtlePlastronGeo: THREE.CylinderGeometry;
  turtleKeelGeo: THREE.BoxGeometry;
  turtleScuteBeadGeo: THREE.SphereGeometry;
  turtleScuteDomeGeo: THREE.CylinderGeometry;
  turtleNeckGeo: THREE.CylinderGeometry;
  turtleCollarGeo: THREE.TorusGeometry;
  turtleHeadGeo: THREE.SphereGeometry;
  turtleBeakGeo: THREE.ConeGeometry;
  turtleStripeGeo: THREE.BoxGeometry;
  turtleFlipperGeo: THREE.SphereGeometry;
  turtleBackFootGeo: THREE.SphereGeometry;
  turtleWebGeo: THREE.PlaneGeometry;
  turtleTailGeo: THREE.ConeGeometry;
  turtleClawGeo: THREE.ConeGeometry;
  // Frog + Lily Pad
  lilyPadMat: THREE.MeshStandardMaterial;
  lilyPadRimMat: THREE.MeshStandardMaterial;
  lilyPadGeo: THREE.CircleGeometry;
  lilyPadRimGeo: THREE.TorusGeometry;
  dewDropMat: THREE.MeshStandardMaterial;
  dewDropGeo: THREE.SphereGeometry;
  lotusPetalMat: THREE.MeshStandardMaterial;
  lotusInnerPetalMat: THREE.MeshStandardMaterial;
  lotusCenterMat: THREE.MeshStandardMaterial;
  lotusPetalGeo: THREE.ConeGeometry;
  frogBackMat: THREE.MeshStandardMaterial;
  frogLimbMat: THREE.MeshStandardMaterial;
  frogBellyMat: THREE.MeshStandardMaterial;
  frogLidMat: THREE.MeshStandardMaterial;
  frogBodyGeo: THREE.SphereGeometry;
  frogHeadGeo: THREE.SphereGeometry;
  frogSacGeo: THREE.SphereGeometry;
  frogSmileGeo: THREE.TorusGeometry;
  frogEyeBumpGeo: THREE.SphereGeometry;
  frogEyeGeo: THREE.SphereGeometry;
  frogPupilGeo: THREE.BoxGeometry;
  frogThighGeo: THREE.SphereGeometry;
  frogCalfGeo: THREE.CylinderGeometry;
  frogFootGeo: THREE.SphereGeometry;
  frogArmGeo: THREE.CylinderGeometry;
  frogToePadGeo: THREE.SphereGeometry;
  // Otter
  otterFurMat: THREE.MeshStandardMaterial;
  otterDarkMat: THREE.MeshStandardMaterial;
  otterBellyMat: THREE.MeshStandardMaterial;
  otterEarInnerMat: THREE.MeshStandardMaterial;
  otterNoseMat: THREE.MeshStandardMaterial;
  otterWhiskerMat: THREE.MeshBasicMaterial;
  otterBodyGeo: THREE.LatheGeometry;
  otterHeadGeo: THREE.SphereGeometry;
  otterMuzzleGeo: THREE.SphereGeometry;
  otterWhiskerPadGeo: THREE.SphereGeometry;
  otterWhiskerGeo: THREE.CylinderGeometry;
  otterEarGeo: THREE.SphereGeometry;
  otterNoseGeo: THREE.SphereGeometry;
  otterPawGeo: THREE.SphereGeometry;
  otterTailGeo: THREE.ConeGeometry;
  // Dolphin
  dolphinSkinMat: THREE.MeshStandardMaterial;
  dolphinFinMat: THREE.MeshStandardMaterial;
  dolphinBellyFinMat: THREE.MeshStandardMaterial;
  dolphinBodyGeo: THREE.LatheGeometry;
  dolphinMelonGeo: THREE.SphereGeometry;
  dolphinBeakGeo: THREE.ConeGeometry;
  dolphinJawLineGeo: THREE.BoxGeometry;
  dolphinDorsalGeo: THREE.ConeGeometry;
  dolphinFlipperGeo: THREE.SphereGeometry;
  dolphinFlukeGeo: THREE.SphereGeometry;
  // Gharial
  gharialSkinMat: THREE.MeshStandardMaterial;
  gharialScuteMat: THREE.MeshStandardMaterial;
  gharialBellyMat: THREE.MeshStandardMaterial;
  gharialToothMat: THREE.MeshStandardMaterial;
  gharialBodyGeo: THREE.CylinderGeometry;
  gharialHeadGeo: THREE.BoxGeometry;
  gharialJawMuscleGeo: THREE.SphereGeometry;
  gharialSnoutGeo: THREE.BoxGeometry;
  gharialKnobGeo: THREE.SphereGeometry;
  gharialScuteGeo: THREE.ConeGeometry;
  gharialLegUpperGeo: THREE.BoxGeometry;
  gharialFootGeo: THREE.SphereGeometry;
  gharialTailBaseGeo: THREE.ConeGeometry;
  gharialToothGeo: THREE.ConeGeometry;
  gharialBrowGeo: THREE.SphereGeometry;
  gharialPupilGeo: THREE.BoxGeometry;
  smallEyeGeo: THREE.SphereGeometry;
  glintGeo: THREE.SphereGeometry;
  nostrilGeo: THREE.SphereGeometry;
}

let _riverWildlifeAssets: SharedRiverWildlifeAssets | null = null;
_sharedCacheResetters.push(() => {
  _riverWildlifeAssets = null;
});

function getRiverWildlifeAssets(): SharedRiverWildlifeAssets {
  if (_riverWildlifeAssets) return _riverWildlifeAssets;

  const rippleTex = createWildlifeRippleTexture();
  const turtleShellTex = createTurtleShellTexture();
  const turtleShellBump = createTurtleShellBumpTexture();
  const turtleSkinTex = createTurtleSkinTexture();
  const turtleSkinBump = createTurtleSkinBumpTexture();
  const lilyPadTex = createLilyPadTexture();
  const frogSkinTex = createFrogSkinTexture();
  const otterFurTex = createOtterFurTexture();
  const dolphinTex = createDolphinSkinTexture();
  const gharialTex = createGharialSkinTexture();

  // Sleek otter torso lathe along +Z
  const otterPts = [
    new THREE.Vector2(0.01, -0.66),
    new THREE.Vector2(0.16, -0.52),
    new THREE.Vector2(0.24, -0.26),
    new THREE.Vector2(0.265, 0.08),
    new THREE.Vector2(0.24, 0.34),
    new THREE.Vector2(0.165, 0.56),
    new THREE.Vector2(0.01, 0.64),
  ];
  const otterBodyGeo = new THREE.LatheGeometry(otterPts, 18);
  otterBodyGeo.rotateX(Math.PI / 2);

  // Graceful Himalayan river dolphin body lathe along +Z
  const dolphinPts = [
    new THREE.Vector2(0.01, -1.0),
    new THREE.Vector2(0.11, -0.84),
    new THREE.Vector2(0.21, -0.56),
    new THREE.Vector2(0.32, -0.22),
    new THREE.Vector2(0.365, 0.14),
    new THREE.Vector2(0.33, 0.44),
    new THREE.Vector2(0.24, 0.72),
    new THREE.Vector2(0.12, 0.9),
    new THREE.Vector2(0.01, 0.97),
  ];
  const dolphinBodyGeo = new THREE.LatheGeometry(dolphinPts, 20);
  dolphinBodyGeo.rotateX(Math.PI / 2);

  // Rounded-trapezoid armored Gharial torso along Z
  const gharialBodyGeo = new THREE.CylinderGeometry(0.3, 0.34, 1.48, 8);
  gharialBodyGeo.rotateX(Math.PI / 2);

  const rippleGeo = new THREE.PlaneGeometry(1.4, 1.4);
  rippleGeo.rotateX(-Math.PI / 2);

  const lilyPadGeo = new THREE.CircleGeometry(0.72, 24, 0.25, Math.PI * 1.84);
  lilyPadGeo.rotateX(-Math.PI / 2);

  _riverWildlifeAssets = {
    rippleTex,
    rippleGeo: markShared(rippleGeo),
    eyeBlackMat: markShared(new THREE.MeshStandardMaterial({ color: 0x0b1016, roughness: 0.12, metalness: 0.15 })),
    eyeGlintMat: markShared(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    eyeGoldMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf7c948, roughness: 0.18, metalness: 0.15 })),
    eyeAmberMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.42, roughness: 0.18 })),
    clawMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf3e8c8, roughness: 0.36 })),
    nostrilMat: markShared(new THREE.MeshStandardMaterial({ color: 0x161f12, roughness: 0.6 })),
    // Turtle
    turtleShellMat: markShared(
      new THREE.MeshStandardMaterial({
        map: turtleShellTex,
        bumpMap: turtleShellBump,
        bumpScale: 0.048,
        roughness: 0.28,
        metalness: 0.08,
      })
    ),
    turtleScuteMat: markShared(
      new THREE.MeshStandardMaterial({
        map: turtleShellTex,
        bumpMap: turtleShellBump,
        bumpScale: 0.036,
        color: 0xdff0b6,
        roughness: 0.26,
        metalness: 0.08,
      })
    ),
    turtleRimMat: markShared(new THREE.MeshStandardMaterial({ color: 0x33471d, roughness: 0.44 })),
    turtleBellyMat: markShared(new THREE.MeshStandardMaterial({ color: 0xe6cf92, roughness: 0.56 })),
    turtleSkinMat: markShared(
      new THREE.MeshStandardMaterial({
        map: turtleSkinTex,
        bumpMap: turtleSkinBump,
        bumpScale: 0.025,
        roughness: 0.38,
      })
    ),
    turtleStripeMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf4d35e, roughness: 0.36 })),
    turtleRedEarMat: markShared(new THREE.MeshStandardMaterial({ color: 0xdc4a32, roughness: 0.36 })),
    turtleWebMat: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x3c5d2a,
        roughness: 0.42,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      })
    ),
    turtleCarapaceGeo: markShared(new THREE.SphereGeometry(0.58, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    turtleRimGeo: markShared(new THREE.TorusGeometry(0.56, 0.064, 10, 26)),
    turtlePlastronGeo: markShared(new THREE.CylinderGeometry(0.47, 0.43, 0.1, 18)),
    turtleKeelGeo: markShared(new THREE.BoxGeometry(0.06, 0.055, 0.92)),
    turtleScuteBeadGeo: markShared(new THREE.SphereGeometry(0.062, 10, 8)),
    turtleScuteDomeGeo: markShared(new THREE.CylinderGeometry(0.09, 0.155, 0.065, 6)),
    turtleNeckGeo: markShared(new THREE.CylinderGeometry(0.088, 0.118, 0.31, 12)),
    turtleCollarGeo: markShared(new THREE.TorusGeometry(0.115, 0.026, 6, 14)),
    turtleHeadGeo: markShared(new THREE.SphereGeometry(0.138, 16, 14)),
    turtleBeakGeo: markShared(new THREE.ConeGeometry(0.075, 0.11, 8)),
    turtleStripeGeo: markShared(new THREE.BoxGeometry(0.024, 0.03, 0.2)),
    turtleFlipperGeo: markShared(new THREE.SphereGeometry(0.215, 14, 10)),
    turtleBackFootGeo: markShared(new THREE.SphereGeometry(0.148, 12, 8)),
    turtleWebGeo: markShared(new THREE.PlaneGeometry(0.12, 0.12)),
    turtleTailGeo: markShared(new THREE.ConeGeometry(0.055, 0.3, 8)),
    turtleClawGeo: markShared(new THREE.ConeGeometry(0.018, 0.082, 6)),
    // Frog + Lily Pad
    lilyPadMat: markShared(new THREE.MeshStandardMaterial({ map: lilyPadTex, roughness: 0.4, side: THREE.DoubleSide })),
    lilyPadRimMat: markShared(new THREE.MeshStandardMaterial({ color: 0x2a6621, roughness: 0.46 })),
    lilyPadGeo: markShared(lilyPadGeo),
    lilyPadRimGeo: markShared(new THREE.TorusGeometry(0.7, 0.022, 6, 26, Math.PI * 1.84)),
    dewDropMat: markShared(new THREE.MeshStandardMaterial({ color: 0xdff6ff, roughness: 0.08, metalness: 0.22 })),
    dewDropGeo: markShared(new THREE.SphereGeometry(0.035, 8, 6)),
    lotusPetalMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.36 })),
    lotusInnerPetalMat: markShared(new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.34 })),
    lotusCenterMat: markShared(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 })),
    lotusPetalGeo: markShared(new THREE.ConeGeometry(0.082, 0.24, 6)),
    frogBackMat: markShared(new THREE.MeshStandardMaterial({ map: frogSkinTex, roughness: 0.28 })),
    frogLimbMat: markShared(new THREE.MeshStandardMaterial({ color: 0x2ea048, roughness: 0.32 })),
    frogBellyMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf2fddb, roughness: 0.44 })),
    frogLidMat: markShared(new THREE.MeshStandardMaterial({ color: 0x227838, roughness: 0.35 })),
    frogBodyGeo: markShared(new THREE.SphereGeometry(0.225, 16, 12)),
    frogHeadGeo: markShared(new THREE.SphereGeometry(0.175, 14, 12)),
    frogSacGeo: markShared(new THREE.SphereGeometry(0.115, 12, 10)),
    frogSmileGeo: markShared(new THREE.TorusGeometry(0.11, 0.011, 6, 14, Math.PI * 0.85)),
    frogEyeBumpGeo: markShared(new THREE.SphereGeometry(0.072, 12, 10)),
    frogEyeGeo: markShared(new THREE.SphereGeometry(0.052, 10, 10)),
    frogPupilGeo: markShared(new THREE.BoxGeometry(0.048, 0.018, 0.022)),
    frogThighGeo: markShared(new THREE.SphereGeometry(0.125, 12, 10)),
    frogCalfGeo: markShared(new THREE.CylinderGeometry(0.036, 0.048, 0.2, 8)),
    frogFootGeo: markShared(new THREE.SphereGeometry(0.095, 10, 8)),
    frogArmGeo: markShared(new THREE.CylinderGeometry(0.03, 0.024, 0.21, 8)),
    frogToePadGeo: markShared(new THREE.SphereGeometry(0.024, 6, 6)),
    // Otter
    otterFurMat: markShared(new THREE.MeshStandardMaterial({ map: otterFurTex, roughness: 0.32 })),
    otterDarkMat: markShared(new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.38 })),
    otterBellyMat: markShared(new THREE.MeshStandardMaterial({ color: 0xe6cfb2, roughness: 0.48 })),
    otterEarInnerMat: markShared(new THREE.MeshStandardMaterial({ color: 0xc89a74, roughness: 0.5 })),
    otterNoseMat: markShared(new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.16 })),
    otterWhiskerMat: markShared(new THREE.MeshBasicMaterial({ color: 0xf7efe4 })),
    otterBodyGeo: markShared(otterBodyGeo),
    otterHeadGeo: markShared(new THREE.SphereGeometry(0.19, 14, 12)),
    otterMuzzleGeo: markShared(new THREE.SphereGeometry(0.1, 12, 10)),
    otterWhiskerPadGeo: markShared(new THREE.SphereGeometry(0.068, 10, 8)),
    otterWhiskerGeo: markShared(new THREE.CylinderGeometry(0.0045, 0.0025, 0.19, 4)),
    otterEarGeo: markShared(new THREE.SphereGeometry(0.056, 10, 8)),
    otterNoseGeo: markShared(new THREE.SphereGeometry(0.042, 10, 8)),
    otterPawGeo: markShared(new THREE.SphereGeometry(0.08, 10, 8)),
    otterTailGeo: markShared(new THREE.ConeGeometry(0.125, 0.78, 10)),
    // Dolphin
    dolphinSkinMat: markShared(new THREE.MeshStandardMaterial({ map: dolphinTex, roughness: 0.2, metalness: 0.1 })),
    dolphinFinMat: markShared(new THREE.MeshStandardMaterial({ color: 0x567794, roughness: 0.24, metalness: 0.08 })),
    dolphinBellyFinMat: markShared(new THREE.MeshStandardMaterial({ color: 0xd5bfd0, roughness: 0.26 })),
    dolphinBodyGeo: markShared(dolphinBodyGeo),
    dolphinMelonGeo: markShared(new THREE.SphereGeometry(0.21, 14, 12)),
    dolphinBeakGeo: markShared(new THREE.ConeGeometry(0.072, 0.58, 12)),
    dolphinJawLineGeo: markShared(new THREE.BoxGeometry(0.062, 0.014, 0.42)),
    dolphinDorsalGeo: markShared(new THREE.ConeGeometry(0.135, 0.36, 7)),
    dolphinFlipperGeo: markShared(new THREE.SphereGeometry(0.26, 12, 8)),
    dolphinFlukeGeo: markShared(new THREE.SphereGeometry(0.3, 12, 8)),
    // Gharial
    gharialSkinMat: markShared(new THREE.MeshStandardMaterial({ map: gharialTex, roughness: 0.46, metalness: 0.05 })),
    gharialScuteMat: markShared(new THREE.MeshStandardMaterial({ color: 0x2d381b, roughness: 0.52 })),
    gharialBellyMat: markShared(new THREE.MeshStandardMaterial({ color: 0xc2c789, roughness: 0.62 })),
    gharialToothMat: markShared(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.28 })),
    gharialBodyGeo: markShared(gharialBodyGeo),
    gharialHeadGeo: markShared(new THREE.BoxGeometry(0.46, 0.22, 0.56)),
    gharialJawMuscleGeo: markShared(new THREE.SphereGeometry(0.145, 10, 8)),
    gharialSnoutGeo: markShared(new THREE.BoxGeometry(0.14, 0.1, 1.24)),
    gharialKnobGeo: markShared(new THREE.SphereGeometry(0.105, 12, 10)),
    gharialScuteGeo: markShared(new THREE.ConeGeometry(0.07, 0.16, 4)),
    gharialLegUpperGeo: markShared(new THREE.BoxGeometry(0.24, 0.12, 0.18)),
    gharialFootGeo: markShared(new THREE.SphereGeometry(0.115, 10, 8)),
    gharialTailBaseGeo: markShared(new THREE.ConeGeometry(0.24, 1.78, 8)),
    gharialToothGeo: markShared(new THREE.ConeGeometry(0.017, 0.062, 4)),
    gharialBrowGeo: markShared(new THREE.SphereGeometry(0.075, 10, 8)),
    gharialPupilGeo: markShared(new THREE.BoxGeometry(0.014, 0.044, 0.018)),
    smallEyeGeo: markShared(new THREE.SphereGeometry(0.04, 10, 10)),
    glintGeo: markShared(new THREE.SphereGeometry(0.015, 6, 6)),
    nostrilGeo: markShared(new THREE.SphereGeometry(0.018, 6, 6)),
  };
  return _riverWildlifeAssets;
}

/**
 * Prewarms all shared fish & river wildlife geometries, materials, and high-res CanvasTextures
 * before gameplay begins so unlocking new species at 120m/250m/420m/650m/900m never hitches.
 */
export function getPrewarmedRiverTextures(): THREE.Texture[] {
  const textures: THREE.Texture[] = [];
  const fishAssets = getFishSharedAssets();
  for (let i = 0; i < fishAssets.variants.length; i++) {
    const v = fishAssets.variants[i];
    if (v.bodyMat.map) textures.push(v.bodyMat.map);
  }
  const wa = getRiverWildlifeAssets();
  textures.push(wa.rippleTex);
  if (wa.turtleShellMat.map) textures.push(wa.turtleShellMat.map);
  if (wa.turtleSkinMat.map) textures.push(wa.turtleSkinMat.map);
  if (wa.lilyPadMat.map) textures.push(wa.lilyPadMat.map);
  if (wa.frogBackMat.map) textures.push(wa.frogBackMat.map);
  if (wa.otterFurMat.map) textures.push(wa.otterFurMat.map);
  if (wa.dolphinSkinMat.map) textures.push(wa.dolphinSkinMat.map);
  if (wa.gharialSkinMat.map) textures.push(wa.gharialSkinMat.map);
  return textures;
}

function makeWildlifeRippleMesh(assets: SharedRiverWildlifeAssets, scaleX = 1, scaleZ = 1): THREE.Mesh {
  const rippleMat = new THREE.MeshBasicMaterial({
    map: assets.rippleTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const ripple = new THREE.Mesh(assets.rippleGeo, rippleMat);
  ripple.scale.set(scaleX, 1, scaleZ);
  ripple.position.y = 0.03;
  return ripple;
}

/** Ultra-detailed Himalayan river turtle/tortoise (*Kachhuwa*) with 3D raised hexagonal scutes, wet bump-mapped carapace, painted ear/cheek stripes, beak, and webbed clawed flippers. */
export function createRiverTurtle(): RiverTurtleRig {
  const a = getRiverWildlifeAssets();
  const group = new THREE.Group();

  const carapace = new THREE.Mesh(a.turtleCarapaceGeo, a.turtleShellMat);
  carapace.scale.set(0.96, 0.62, 1.2);
  carapace.position.y = 0.02;
  group.add(carapace);

  // Subtle dorsal keel ridge along the spine of the shell
  const keel = new THREE.Mesh(a.turtleKeelGeo, a.turtleRimMat);
  keel.position.set(0, 0.37, 0);
  keel.scale.set(0.88, 0.62, 1.0);
  group.add(keel);

  // 3D raised hexagonal vertebral scutes along center spine (5 plates)
  for (let v = 0; v < 5; v++) {
    const zPos = -0.36 + v * 0.18;
    const archY = Math.cos((zPos / 0.66) * Math.PI * 0.48) * 0.35 + 0.035;
    const dome = new THREE.Mesh(a.turtleScuteDomeGeo, a.turtleScuteMat);
    const s = v === 2 ? 1.08 : v === 1 || v === 3 ? 0.98 : 0.78;
    dome.scale.set(s * 0.95, s * 0.85, s * 0.92);
    dome.position.set(0, archY, zPos);
    dome.rotation.x = zPos * 0.65;
    group.add(dome);
  }

  // 3D raised costal scute domes flanking both sides (4 per side)
  [-1, 1].forEach((side) => {
    for (let c = 0; c < 4; c++) {
      const zPos = -0.28 + c * 0.19;
      const xPos = side * (c === 1 || c === 2 ? 0.27 : 0.22);
      const distNorm = Math.min(0.92, Math.hypot(xPos / 0.56, zPos / 0.7));
      const archY = Math.cos(distNorm * Math.PI * 0.48) * 0.36 + 0.03;
      const dome = new THREE.Mesh(a.turtleScuteDomeGeo, a.turtleScuteMat);
      dome.scale.set(0.86, 0.78, 0.88);
      dome.position.set(xPos, archY, zPos);
      dome.rotation.z = -side * 0.48;
      dome.rotation.x = zPos * 0.62;
      group.add(dome);
    }
  });

  const rim = new THREE.Mesh(a.turtleRimGeo, a.turtleRimMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.96, 1.2, 0.72);
  rim.position.y = 0.03;
  group.add(rim);

  // Scalloped marginal edge plates around the flared carapace skirt (14 plates)
  for (let m = 0; m < 14; m++) {
    const ang = (m / 14) * Math.PI * 2;
    const bead = new THREE.Mesh(a.turtleScuteBeadGeo, m % 2 === 0 ? a.turtleRimMat : a.turtleBellyMat);
    bead.scale.set(1.28, 0.42, 0.92);
    bead.position.set(Math.sin(ang) * 0.55, 0.025, Math.cos(ang) * 0.68);
    bead.rotation.y = ang;
    group.add(bead);
  }

  const plastron = new THREE.Mesh(a.turtlePlastronGeo, a.turtleBellyMat);
  plastron.scale.set(0.92, 1, 1.15);
  plastron.position.y = -0.022;
  group.add(plastron);

  // Side shell bridges linking carapace down to plastron
  [-1, 1].forEach((side) => {
    const bridge = new THREE.Mesh(a.turtleKeelGeo, a.turtleBellyMat);
    bridge.scale.set(1.1, 0.95, 0.42);
    bridge.position.set(side * 0.44, 0.0, 0.0);
    group.add(bridge);
  });

  // Articulated wrinkled neck + sculpted armored tortoise head (+Z)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.05, 0.58);

  const collar = new THREE.Mesh(a.turtleCollarGeo, a.turtleSkinMat);
  collar.position.set(0, 0.012, 0.035);
  headPivot.add(collar);
  const collar2 = new THREE.Mesh(a.turtleCollarGeo, a.turtleSkinMat);
  collar2.scale.setScalar(0.86);
  collar2.position.set(0, 0.026, 0.125);
  headPivot.add(collar2);

  const neck = new THREE.Mesh(a.turtleNeckGeo, a.turtleSkinMat);
  neck.rotation.x = Math.PI / 2 - 0.16;
  neck.position.set(0, 0.036, 0.16);
  headPivot.add(neck);

  const head = new THREE.Mesh(a.turtleHeadGeo, a.turtleSkinMat);
  head.scale.set(0.96, 0.82, 1.3);
  head.position.set(0, 0.07, 0.34);
  headPivot.add(head);

  // Sculpted beak ridge + cream chin plate
  const beak = new THREE.Mesh(a.turtleBeakGeo, a.turtleRimMat);
  beak.rotation.x = Math.PI / 2 + 0.18;
  beak.scale.set(1.05, 1.0, 0.55);
  beak.position.set(0, 0.055, 0.51);
  headPivot.add(beak);
  const chin = new THREE.Mesh(a.turtleScuteBeadGeo, a.turtleBellyMat);
  chin.scale.set(1.25, 0.42, 1.45);
  chin.position.set(0, 0.016, 0.4);
  headPivot.add(chin);

  // Golden cheek stripes + coral-red painted ear patches + nostrils + brow ridges + glossy ringed eyes
  [-1, 1].forEach((side) => {
    const stripe = new THREE.Mesh(a.turtleStripeGeo, a.turtleStripeMat);
    stripe.position.set(side * 0.112, 0.054, 0.29);
    stripe.rotation.y = side * 0.18;
    headPivot.add(stripe);

    const earPatch = new THREE.Mesh(a.turtleStripeGeo, a.turtleRedEarMat);
    earPatch.scale.set(1.1, 0.85, 0.58);
    earPatch.position.set(side * 0.118, 0.076, 0.27);
    earPatch.rotation.y = side * 0.2;
    headPivot.add(earPatch);

    const nostril = new THREE.Mesh(a.nostrilGeo, a.nostrilMat);
    nostril.scale.setScalar(0.75);
    nostril.position.set(side * 0.03, 0.088, 0.505);
    headPivot.add(nostril);

    const lid = new THREE.Mesh(a.turtleScuteBeadGeo, a.turtleRimMat);
    lid.scale.set(0.82, 0.62, 0.92);
    lid.position.set(side * 0.092, 0.122, 0.4);
    headPivot.add(lid);

    const iris = new THREE.Mesh(a.smallEyeGeo, a.eyeGoldMat);
    iris.scale.setScalar(1.18);
    iris.position.set(side * 0.094, 0.11, 0.41);
    headPivot.add(iris);

    const eye = new THREE.Mesh(a.smallEyeGeo, a.eyeBlackMat);
    eye.scale.setScalar(0.84);
    eye.position.set(side * 0.101, 0.112, 0.422);
    headPivot.add(eye);
    const glint = new THREE.Mesh(a.glintGeo, a.eyeGlintMat);
    glint.position.set(side * 0.112, 0.126, 0.442);
    headPivot.add(glint);
  });
  group.add(headPivot);

  // Sculpted segmented tail with 3 tiny dorsal crest scales
  const tail = new THREE.Mesh(a.turtleTailGeo, a.turtleSkinMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.02, -0.78);
  group.add(tail);
  for (let ts = 0; ts < 3; ts++) {
    const scale = new THREE.Mesh(a.turtleScuteBeadGeo, a.turtleRimMat);
    scale.scale.set(0.45, 0.42, 0.55);
    scale.position.set(0, 0.048 - ts * 0.008, -0.7 - ts * 0.068);
    group.add(scale);
  }

  // Four muscular oar-like paddling flippers with armored shoulder scales, webbed ridges & ivory claws
  const flippers: THREE.Group[] = [];
  const flCoords: Array<[number, number, boolean]> = [
    [-0.44, 0.28, true],
    [0.44, 0.28, true],
    [-0.39, -0.35, false],
    [0.39, -0.35, false],
  ];
  for (const [fx, fz, isFront] of flCoords) {
    const side = fx < 0 ? -1 : 1;
    const pivot = new THREE.Group();
    pivot.position.set(fx, 0.02, fz);

    const mesh = new THREE.Mesh(isFront ? a.turtleFlipperGeo : a.turtleBackFootGeo, a.turtleSkinMat);
    mesh.scale.set(isFront ? 1.65 : 1.24, 0.26, isFront ? 0.7 : 0.76);
    mesh.position.set(side * 0.2, 0, isFront ? 0.04 : -0.04);
    mesh.rotation.y = side * (isFront ? -0.32 : 0.45);
    pivot.add(mesh);

    // Armored olive leading-edge wrist/elbow scales
    for (let s = 0; s < 3; s++) {
      const armor = new THREE.Mesh(a.turtleScuteBeadGeo, a.turtleRimMat);
      armor.scale.set(0.62, 0.26, 0.48);
      armor.position.set(side * (0.14 + s * 0.095), 0.048, (isFront ? 0.09 : -0.01) - s * 0.015);
      pivot.add(armor);
    }

    // Webbed paddle fan membrane stretched across claw tips
    const web = new THREE.Mesh(a.turtleWebGeo, a.turtleWebMat);
    web.rotation.x = -Math.PI / 2;
    web.rotation.z = side * (isFront ? -0.22 : 0.35);
    web.scale.set(isFront ? 1.0 : 0.85, isFront ? 1.4 : 1.1, 1);
    web.position.set(side * (isFront ? 0.42 : 0.29), -0.008, isFront ? 0.065 : -0.05);
    pivot.add(web);

    // 3 curved ivory claws along each paddle tip
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(a.turtleClawGeo, a.clawMat);
      claw.rotation.z = side * (-Math.PI / 2);
      claw.rotation.y = side * (isFront ? -0.22 : 0.35);
      claw.position.set(side * (isFront ? 0.5 : 0.35), 0.0, (isFront ? 0.07 : -0.05) + c * 0.06);
      pivot.add(claw);
    }
    group.add(pivot);
    flippers.push(pivot);
  }

  const ripple = makeWildlifeRippleMesh(a, 1.45, 1.68);
  group.add(ripple);
  return { group, flippers, headPivot, ripple };
}

/** Detailed spotted emerald frog (*Bhyaguto*) perched on a veined lotus pad with dewdrops and blooming sacred lotus. */
export function createRiverFrog(): RiverFrogRig {
  const a = getRiverWildlifeAssets();
  const group = new THREE.Group();

  // Floating notched lotus lily pad with dark raised rim & glistening water dewdrops
  const pad = new THREE.Mesh(a.lilyPadGeo, a.lilyPadMat);
  pad.position.y = 0.035;
  group.add(pad);

  const rim = new THREE.Mesh(a.lilyPadRimGeo, a.lilyPadRimMat);
  rim.rotation.x = Math.PI / 2;
  rim.rotation.z = 0.25;
  rim.position.y = 0.042;
  group.add(rim);

  [
    [0.32, 0.052, -0.28],
    [0.24, 0.052, 0.36],
    [-0.18, 0.052, 0.32],
  ].forEach(([dx, dy, dz], i) => {
    const drop = new THREE.Mesh(a.dewDropGeo, a.dewDropMat);
    drop.scale.set(1.1 - i * 0.15, 0.65, 1.1 - i * 0.15);
    drop.position.set(dx, dy, dz);
    group.add(drop);
  });

  // Two-tier blooming pink & white sacred lotus flower resting on the pad edge
  const flower = new THREE.Group();
  flower.position.set(-0.36, 0.095, -0.26);
  for (let p = 0; p < 8; p++) {
    const petal = new THREE.Mesh(a.lotusPetalGeo, a.lotusPetalMat);
    const ang = (p / 8) * Math.PI * 2;
    petal.position.set(Math.cos(ang) * 0.1, 0.025, Math.sin(ang) * 0.1);
    petal.rotation.z = -Math.cos(ang) * 0.85;
    petal.rotation.x = Math.sin(ang) * 0.85;
    flower.add(petal);
  }
  for (let p = 0; p < 6; p++) {
    const petal = new THREE.Mesh(a.lotusPetalGeo, a.lotusInnerPetalMat);
    const ang = (p / 6) * Math.PI * 2 + 0.35;
    petal.scale.set(0.78, 0.82, 0.78);
    petal.position.set(Math.cos(ang) * 0.06, 0.065, Math.sin(ang) * 0.06);
    petal.rotation.z = -Math.cos(ang) * 0.42;
    petal.rotation.x = Math.sin(ang) * 0.42;
    flower.add(petal);
  }
  const bud = new THREE.Mesh(a.glintGeo, a.lotusCenterMat);
  bud.scale.set(3.8, 2.5, 3.8);
  bud.position.y = 0.075;
  flower.add(bud);
  group.add(flower);

  // Frog body pivot (hops vertically above the lily pad!)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0.06, 0.15, 0.05);

  const torso = new THREE.Mesh(a.frogBodyGeo, a.frogBackMat);
  torso.scale.set(0.98, 0.7, 1.28);
  torso.rotation.x = -0.26;
  bodyGroup.add(torso);

  const belly = new THREE.Mesh(a.frogBodyGeo, a.frogBellyMat);
  belly.scale.set(0.84, 0.42, 1.05);
  belly.position.set(0, -0.05, 0.04);
  bodyGroup.add(belly);

  const head = new THREE.Mesh(a.frogHeadGeo, a.frogBackMat);
  head.scale.set(1.22, 0.72, 1.1);
  head.position.set(0, 0.075, 0.22);
  bodyGroup.add(head);

  const vocalSac = new THREE.Mesh(a.frogSacGeo, a.frogBellyMat);
  vocalSac.scale.set(1.24, 0.74, 0.96);
  vocalSac.position.set(0, -0.015, 0.28);
  bodyGroup.add(vocalSac);

  // Sculpted smile contour + twin nostrils
  const smile = new THREE.Mesh(a.frogSmileGeo, a.frogLidMat);
  smile.position.set(0, 0.055, 0.295);
  smile.rotation.x = Math.PI / 2;
  smile.rotation.z = Math.PI * 0.075;
  bodyGroup.add(smile);

  [-0.04, 0.04].forEach((nx) => {
    const nostril = new THREE.Mesh(a.nostrilGeo, a.nostrilMat);
    nostril.scale.setScalar(0.65);
    nostril.position.set(nx, 0.105, 0.385);
    bodyGroup.add(nostril);
  });

  // Bulging golden frog eyes with upper eyelids, horizontal slit pupils & glints
  [-1, 1].forEach((side) => {
    const bump = new THREE.Mesh(a.frogEyeBumpGeo, a.frogLimbMat);
    bump.position.set(side * 0.12, 0.18, 0.25);
    bodyGroup.add(bump);
    const lid = new THREE.Mesh(a.frogEyeBumpGeo, a.frogLidMat);
    lid.scale.set(0.95, 0.42, 0.95);
    lid.position.set(side * 0.122, 0.22, 0.255);
    bodyGroup.add(lid);
    const iris = new THREE.Mesh(a.frogEyeGeo, a.eyeGoldMat);
    iris.position.set(side * 0.132, 0.195, 0.282);
    bodyGroup.add(iris);
    const pupil = new THREE.Mesh(a.frogPupilGeo, a.eyeBlackMat);
    pupil.position.set(side * 0.138, 0.198, 0.326);
    pupil.rotation.y = side * 0.25;
    bodyGroup.add(pupil);
    const glint = new THREE.Mesh(a.glintGeo, a.eyeGlintMat);
    glint.scale.setScalar(0.8);
    glint.position.set(side * 0.15, 0.215, 0.33);
    bodyGroup.add(glint);
  });

  // Multi-segment folded hind legs (thigh + calf + webbed fanned toes) & front arms with sticky toe pads
  [-1, 1].forEach((side) => {
    const thigh = new THREE.Mesh(a.frogThighGeo, a.frogLimbMat);
    thigh.scale.set(0.78, 0.78, 1.48);
    thigh.position.set(side * 0.23, -0.015, -0.1);
    thigh.rotation.y = side * -0.46;
    bodyGroup.add(thigh);

    const calf = new THREE.Mesh(a.frogCalfGeo, a.frogLimbMat);
    calf.rotation.x = Math.PI / 2 - 0.15;
    calf.rotation.z = side * 0.35;
    calf.position.set(side * 0.25, -0.065, -0.02);
    bodyGroup.add(calf);

    const foot = new THREE.Mesh(a.frogFootGeo, a.frogLimbMat);
    foot.scale.set(1.18, 0.2, 1.38);
    foot.position.set(side * 0.25, -0.098, 0.045);
    bodyGroup.add(foot);
    for (let t = -1; t <= 1; t++) {
      const toe = new THREE.Mesh(a.frogToePadGeo, a.frogBellyMat);
      toe.position.set(side * 0.25 + t * 0.048, -0.098, 0.165);
      bodyGroup.add(toe);
    }

    const arm = new THREE.Mesh(a.frogArmGeo, a.frogLimbMat);
    arm.position.set(side * 0.165, -0.035, 0.23);
    arm.rotation.x = 0.32;
    arm.rotation.z = side * 0.26;
    bodyGroup.add(arm);
    for (let t = -1; t <= 1; t++) {
      const padTip = new THREE.Mesh(a.frogToePadGeo, a.frogBellyMat);
      padTip.scale.setScalar(0.82);
      padTip.position.set(side * 0.175 + t * 0.032, -0.115, 0.295);
      bodyGroup.add(padTip);
    }
  });

  group.add(bodyGroup);
  const ripple = makeWildlifeRippleMesh(a, 1.32, 1.32);
  ripple.position.y = 0.025;
  group.add(ripple);
  return { group, bodyGroup, ripple };
}

/** Detailed sleek river otter (*Oot*) with combed fur texture, whisker pads, 6 whiskers, cupped ears, and rudder tail. */
export function createRiverOtter(): RiverOtterRig {
  const a = getRiverWildlifeAssets();
  const group = new THREE.Group();

  const body = new THREE.Mesh(a.otterBodyGeo, a.otterFurMat);
  body.scale.set(0.98, 0.85, 1.2);
  group.add(body);

  // Cream chest / throat highlight
  const chest = new THREE.Mesh(a.otterMuzzleGeo, a.otterBellyMat);
  chest.scale.set(1.65, 0.85, 3.35);
  chest.position.set(0, -0.115, 0.36);
  group.add(chest);

  // Broad rounded skull & charming face
  const head = new THREE.Mesh(a.otterHeadGeo, a.otterDarkMat);
  head.scale.set(1.16, 0.88, 1.12);
  head.position.set(0, 0.115, 0.72);
  group.add(head);

  const muzzle = new THREE.Mesh(a.otterMuzzleGeo, a.otterBellyMat);
  muzzle.scale.set(1.25, 0.72, 0.85);
  muzzle.position.set(0, 0.072, 0.88);
  group.add(muzzle);

  // Puffy dual whisker pads + 6 crisp fanning whiskers
  [-1, 1].forEach((side) => {
    const pad = new THREE.Mesh(a.otterWhiskerPadGeo, a.otterBellyMat);
    pad.scale.set(1.08, 0.85, 0.82);
    pad.position.set(side * 0.068, 0.072, 0.925);
    group.add(pad);

    for (let w = 0; w < 3; w++) {
      const whisker = new THREE.Mesh(a.otterWhiskerGeo, a.otterWhiskerMat);
      whisker.rotation.z = Math.PI / 2 - side * (0.14 - w * 0.14);
      whisker.rotation.y = side * -0.18;
      whisker.position.set(side * 0.16, 0.088 - w * 0.018, 0.925);
      group.add(whisker);
    }

    // Two-tone rounded river-otter ears
    const earOuter = new THREE.Mesh(a.otterEarGeo, a.otterDarkMat);
    earOuter.position.set(side * 0.165, 0.215, 0.64);
    group.add(earOuter);
    const earInner = new THREE.Mesh(a.otterEarGeo, a.otterEarInnerMat);
    earInner.scale.set(0.62, 0.62, 0.55);
    earInner.position.set(side * 0.165, 0.212, 0.672);
    group.add(earInner);

    // Expressive glossy eyes with catchlights
    const eye = new THREE.Mesh(a.smallEyeGeo, a.eyeBlackMat);
    eye.position.set(side * 0.095, 0.168, 0.855);
    group.add(eye);
    const glint = new THREE.Mesh(a.glintGeo, a.eyeGlintMat);
    glint.position.set(side * 0.104, 0.185, 0.888);
    group.add(glint);
  });

  // Glossy heart-shaped dark nose
  const nose = new THREE.Mesh(a.otterNoseGeo, a.otterNoseMat);
  nose.scale.set(1.25, 0.82, 0.92);
  nose.position.set(0, 0.118, 0.965);
  group.add(nose);

  // Paddling front paws + trailing webbed hind feet with tiny ivory claws
  const buildPaw = (side: number, zOff: number, isFront: boolean): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isFront ? 0.23 : 0.2), -0.08, zOff);
    const paw = new THREE.Mesh(a.otterPawGeo, a.otterDarkMat);
    paw.scale.set(isFront ? 1.2 : 1.35, 0.42, isFront ? 1.35 : 1.55);
    paw.position.set(side * 0.06, -0.02, isFront ? 0.08 : -0.08);
    pivot.add(paw);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(a.turtleClawGeo, a.clawMat);
      claw.scale.setScalar(0.62);
      claw.rotation.x = isFront ? Math.PI / 2 : -Math.PI / 2;
      claw.position.set(side * 0.06 + c * 0.04, -0.02, isFront ? 0.2 : -0.2);
      pivot.add(claw);
    }
    return pivot;
  };

  const frontLeftPivot = buildPaw(-1, 0.34, true);
  const frontRightPivot = buildPaw(1, 0.34, true);
  group.add(frontLeftPivot, frontRightPivot, buildPaw(-1, -0.44, false), buildPaw(1, -0.44, false));

  // Articulated flattened muscular otter rudder tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.0, -0.65);
  const tail = new THREE.Mesh(a.otterTailGeo, a.otterDarkMat);
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(1.18, 1.0, 0.62);
  tail.position.z = -0.39;
  tailPivot.add(tail);
  group.add(tailPivot);

  const ripple = makeWildlifeRippleMesh(a, 1.32, 1.96);
  group.add(ripple);
  return { group, tailPivot, frontLeftPivot, frontRightPivot, ripple };
}

/** Graceful Himalayan river dolphin (*Shish*) with iridescent slate-rose skin, melon dome, jaw line, and crescent flukes. */
export function createRiverDolphin(): RiverDolphinRig {
  const a = getRiverWildlifeAssets();
  const group = new THREE.Group();

  const body = new THREE.Mesh(a.dolphinBodyGeo, a.dolphinSkinMat);
  body.scale.set(0.96, 0.94, 1.16);
  group.add(body);

  // Rounded echolocation melon forehead dome & subtle blowhole dimple
  const melon = new THREE.Mesh(a.dolphinMelonGeo, a.dolphinFinMat);
  melon.scale.set(0.96, 0.85, 1.2);
  melon.position.set(0, 0.085, 0.78);
  group.add(melon);

  const blowhole = new THREE.Mesh(a.nostrilGeo, a.eyeBlackMat);
  blowhole.scale.set(1.3, 0.45, 0.85);
  blowhole.position.set(0, 0.255, 0.68);
  group.add(blowhole);

  // Upper & lower slender freshwater river-dolphin rostrum jaws with smile seam
  const upperBeak = new THREE.Mesh(a.dolphinBeakGeo, a.dolphinFinMat);
  upperBeak.rotation.x = Math.PI / 2;
  upperBeak.scale.set(0.95, 1.0, 0.56);
  upperBeak.position.set(0, 0.012, 1.28);
  group.add(upperBeak);

  const lowerJaw = new THREE.Mesh(a.dolphinBeakGeo, a.dolphinBellyFinMat);
  lowerJaw.rotation.x = Math.PI / 2;
  lowerJaw.scale.set(0.84, 0.92, 0.42);
  lowerJaw.position.set(0, -0.04, 1.22);
  group.add(lowerJaw);

  const jawLine = new THREE.Mesh(a.dolphinJawLineGeo, a.eyeBlackMat);
  jawLine.position.set(0, -0.018, 1.2);
  group.add(jawLine);

  // Low swept dorsal ridge curving smoothly along spine
  const dorsal = new THREE.Mesh(a.dolphinDorsalGeo, a.dolphinFinMat);
  dorsal.scale.set(0.3, 1.05, 1.55);
  dorsal.rotation.x = -0.52;
  dorsal.position.set(0, 0.36, -0.08);
  group.add(dorsal);

  // Broad scalloped river-dolphin pectoral flippers
  [-1, 1].forEach((side) => {
    const flip = new THREE.Mesh(a.dolphinFlipperGeo, a.dolphinFinMat);
    flip.scale.set(1.62, 0.17, 0.82);
    flip.position.set(side * 0.44, -0.085, 0.24);
    flip.rotation.y = side * -0.54;
    flip.rotation.z = side * -0.22;
    group.add(flip);

    // Glossy eyes tucked near the beak base
    const eye = new THREE.Mesh(a.smallEyeGeo, a.eyeBlackMat);
    eye.position.set(side * 0.165, 0.05, 0.92);
    group.add(eye);
    const glint = new THREE.Mesh(a.glintGeo, a.eyeGlintMat);
    glint.position.set(side * 0.178, 0.066, 0.946);
    group.add(glint);
  });

  // Articulated crescent notched horizontal tail flukes
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.0, -1.04);
  [-1, 1].forEach((side) => {
    const fluke = new THREE.Mesh(a.dolphinFlukeGeo, a.dolphinFinMat);
    fluke.scale.set(1.38, 0.13, 0.62);
    fluke.position.set(side * 0.27, 0, -0.14);
    fluke.rotation.y = side * -0.44;
    tailPivot.add(fluke);
  });
  group.add(tailPivot);

  const ripple = makeWildlifeRippleMesh(a, 1.95, 2.38);
  group.add(ripple);
  return { group, tailPivot, ripple };
}

/** Iconic armored Himalayan Gharial (*Ghadial*) with tiled osteoderm scales, jaw muscles, *ghara* knob, teeth, and crested tail. */
export function createRiverGharial(): RiverGharialRig {
  const a = getRiverWildlifeAssets();
  const group = new THREE.Group();

  // Rounded armored torso + light ochre belly
  const body = new THREE.Mesh(a.gharialBodyGeo, a.gharialSkinMat);
  body.scale.set(1.06, 0.56, 1.0);
  body.position.set(0, 0.06, 0);
  group.add(body);

  const belly = new THREE.Mesh(a.gharialBodyGeo, a.gharialBellyMat);
  belly.scale.set(0.95, 0.34, 0.96);
  belly.position.set(0, -0.055, 0);
  group.add(belly);

  // 4 rows of raised armored osteoderm scutes across dorsal carapace
  for (let i = 0; i < 7; i++) {
    const sz = -0.58 + i * 0.195;
    [-0.19, -0.065, 0.065, 0.19].forEach((sx, col) => {
      const scute = new THREE.Mesh(a.gharialScuteGeo, a.gharialScuteMat);
      const isInner = col === 1 || col === 2;
      scute.scale.set(0.75, isInner ? 1.15 : 0.78, 1.2);
      scute.position.set(sx, isInner ? 0.23 : 0.195, sz);
      group.add(scute);
    });
  }

  // Head + jaw muscles + signature slender snout + bulbous *ghara* knob with twin nostrils
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.07, 0.72);
  const skull = new THREE.Mesh(a.gharialHeadGeo, a.gharialSkinMat);
  skull.position.set(0, 0.025, 0.26);
  headPivot.add(skull);

  [-1, 1].forEach((side) => {
    const jawMuscle = new THREE.Mesh(a.gharialJawMuscleGeo, a.gharialSkinMat);
    jawMuscle.scale.set(0.9, 0.65, 1.25);
    jawMuscle.position.set(side * 0.21, 0.015, 0.16);
    headPivot.add(jawMuscle);
  });

  const snoutUpper = new THREE.Mesh(a.gharialSnoutGeo, a.gharialSkinMat);
  snoutUpper.position.set(0, 0.02, 1.08);
  headPivot.add(snoutUpper);

  const snoutLower = new THREE.Mesh(a.gharialSnoutGeo, a.gharialBellyMat);
  snoutLower.scale.set(0.88, 0.58, 0.96);
  snoutLower.position.set(0, -0.045, 1.04);
  headPivot.add(snoutLower);

  const knob = new THREE.Mesh(a.gharialKnobGeo, a.gharialScuteMat);
  knob.scale.set(1.12, 0.78, 1.2);
  knob.position.set(0, 0.045, 1.72);
  headPivot.add(knob);

  [-0.036, 0.036].forEach((nx) => {
    const nostril = new THREE.Mesh(a.nostrilGeo, a.nostrilMat);
    nostril.scale.setScalar(0.88);
    nostril.position.set(nx, 0.095, 1.76);
    headPivot.add(nostril);
  });

  // 18 interlocking slender ivory teeth lining both jaw edges
  for (let t = 0; t < 9; t++) {
    const tz = 0.56 + t * 0.125;
    [-0.072, 0.072].forEach((tx) => {
      const tooth = new THREE.Mesh(a.gharialToothGeo, a.gharialToothMat);
      tooth.rotation.x = t % 2 === 0 ? Math.PI : 0;
      tooth.position.set(tx, t % 2 === 0 ? -0.025 : -0.02, tz);
      headPivot.add(tooth);
    });
  }

  // Raised bony brow turrets with vertical-slit amber reptile eyes
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(a.gharialBrowGeo, a.gharialScuteMat);
    brow.scale.set(1.1, 0.85, 1.15);
    brow.position.set(side * 0.16, 0.145, 0.31);
    headPivot.add(brow);
    const eye = new THREE.Mesh(a.smallEyeGeo, a.eyeAmberMat);
    eye.position.set(side * 0.17, 0.165, 0.345);
    headPivot.add(eye);
    const pupil = new THREE.Mesh(a.gharialPupilGeo, a.eyeBlackMat);
    pupil.position.set(side * 0.175, 0.166, 0.382);
    headPivot.add(pupil);
  });
  group.add(headPivot);

  // Four muscular sprawling river legs with webbed clawed feet
  [
    [-0.38, 0.38, -0.25, -1],
    [0.38, 0.38, 0.25, 1],
    [-0.38, -0.42, 0.32, -1],
    [0.38, -0.42, -0.32, 1],
  ].forEach(([lx, lz, ry, side]) => {
    const upper = new THREE.Mesh(a.gharialLegUpperGeo, a.gharialSkinMat);
    upper.position.set(lx, 0.015, lz);
    upper.rotation.y = ry;
    group.add(upper);

    const foot = new THREE.Mesh(a.gharialFootGeo, a.gharialScuteMat);
    foot.scale.set(1.25, 0.3, 1.15);
    foot.position.set(lx + side * 0.16, -0.02, lz + 0.04);
    group.add(foot);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(a.turtleClawGeo, a.clawMat);
      claw.scale.setScalar(0.8);
      claw.rotation.z = side * -Math.PI / 2;
      claw.position.set(lx + side * 0.29, -0.02, lz + 0.04 + c * 0.052);
      group.add(claw);
    }
  });

  // Long articulated tail with double-fin serrated rear crest scutes
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.04, -0.7);
  const tail = new THREE.Mesh(a.gharialTailBaseGeo, a.gharialSkinMat);
  tail.rotation.x = -Math.PI / 2;
  tail.scale.set(0.96, 1.0, 0.62);
  tail.position.z = -0.89;
  tailPivot.add(tail);
  for (let i = 0; i < 6; i++) {
    const tz = -0.18 - i * 0.25;
    const hScale = 1.05 - i * 0.12;
    if (i < 3) {
      [-0.075, 0.075].forEach((tx) => {
        const scute = new THREE.Mesh(a.gharialScuteGeo, a.gharialScuteMat);
        scute.scale.set(0.55, hScale, 1.2);
        scute.position.set(tx, 0.145 - i * 0.02, tz);
        tailPivot.add(scute);
      });
    } else {
      const scute = new THREE.Mesh(a.gharialScuteGeo, a.gharialScuteMat);
      scute.scale.set(0.42, hScale * 1.15, 1.35);
      scute.position.set(0, 0.11 - i * 0.015, tz);
      tailPivot.add(scute);
    }
  }
  group.add(tailPivot);

  const ripple = makeWildlifeRippleMesh(a, 1.75, 3.35);
  ripple.position.z = 0.2;
  group.add(ripple);
  return { group, tailPivot, headPivot, ripple };
}

// ============================================================================
// WORLD TOUR COUNTRY ARCHITECTURE & FLORA (CHINA, AMERICA, INDIA)
// ============================================================================

export function createChinaPaifangGate(textures: ProceduralTextureSet, width = 8.4): THREE.Group {
  const group = new THREE.Group();
  const lacquerRedMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    roughness: 0.28,
    clearcoat: 0.65,
  });
  const jadeRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0x065f46,
    roughness: 0.34,
    clearcoat: 0.55,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.8,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3d1,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.85,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
    roughness: 0.45,
  });

  const halfW = width * 0.5;
  [-halfW, halfW].forEach((px) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 1.15), stoneMat);
    base.position.set(px, 0.325, 0);
    base.castShadow = true;
    group.add(base);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 6.2, 14), lacquerRedMat);
    pillar.position.set(px, 3.65, 0);
    pillar.castShadow = true;
    group.add(pillar);

    // Side upturned eave cap
    const sideRoof = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 1.25), jadeRoofMat);
    sideRoof.position.set(px + Math.sign(px) * 0.25, 5.85, 0);
    sideRoof.rotation.z = Math.sign(px) * 0.14;
    group.add(sideRoof);

    // Hanging glowing red silk lantern
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), goldMat);
    cord.position.set(px - Math.sign(px) * 0.85, 5.52, 0.15);
    group.add(cord);

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), lanternMat);
    lantern.scale.set(1.0, 1.28, 1.0);
    lantern.position.set(px - Math.sign(px) * 0.85, 5.08, 0.15);
    group.add(lantern);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10), goldMat);
    capTop.position.set(px - Math.sign(px) * 0.85, 5.42, 0.15);
    group.add(capTop);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.28, 8), goldMat);
    tassel.rotation.x = Math.PI;
    tassel.position.set(px - Math.sign(px) * 0.85, 4.56, 0.15);
    group.add(tassel);
  });

  // Ornate scarlet lintel beams + golden imperial plaque
  const beamLow = new THREE.Mesh(new THREE.BoxGeometry(width + 1.8, 0.44, 0.48), lacquerRedMat);
  beamLow.position.set(0, 6.1, 0);
  beamLow.castShadow = true;
  group.add(beamLow);

  const plaqueRim = new THREE.Mesh(new THREE.BoxGeometry(3.45, 1.02, 0.5), goldMat);
  plaqueRim.position.set(0, 6.22, 0.02);
  group.add(plaqueRim);

  const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.82, 0.56), lacquerRedMat);
  plaque.position.set(0, 6.22, 0.06);
  group.add(plaque);

  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
  crest.scale.set(1.2, 1.2, 0.45);
  crest.position.set(0, 6.22, 0.36);
  group.add(crest);

  // Sweeping green-jade imperial curved roof with upturned eaves & golden ridge ornaments
  const roofMain = new THREE.Mesh(new THREE.BoxGeometry(width + 2.8, 0.26, 1.65), jadeRoofMat);
  roofMain.position.set(0, 6.82, 0);
  roofMain.castShadow = true;
  group.add(roofMain);

  const roofUpper = new THREE.Mesh(new THREE.BoxGeometry(width + 1.2, 0.28, 1.05), jadeRoofMat);
  roofUpper.position.set(0, 7.12, 0);
  group.add(roofUpper);

  [-1, 1].forEach((side) => {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 1.55), jadeRoofMat);
    tip.position.set(side * (halfW + 1.6), 7.05, 0);
    tip.rotation.z = side * 0.34;
    group.add(tip);

    const chiwen = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 8), goldMat);
    chiwen.position.set(side * (halfW + 0.5), 7.46, 0);
    group.add(chiwen);
  });

  // 2 inner lanterns under center plaque
  [-2.1, 2.1].forEach((lx) => {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), lanternMat);
    lantern.scale.set(1, 1.25, 1);
    lantern.position.set(lx, 5.45, 0.14);
    group.add(lantern);
  });

  return group;
}

export function createChinesePagoda(textures?: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    bumpMap: textures?.rockBump,
    bumpScale: 0.03,
    roughness: 0.82,
  });
  const redWallMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
  const roofMat = new THREE.MeshPhysicalMaterial({ color: 0x064e3b, roughness: 0.35, clearcoat: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.8 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 3.6), stoneMat);
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  group.add(plinth);

  const tiers = [
    { w: 2.5, roofW: 3.8, h: 1.5, y: 1.3 },
    { w: 1.95, roofW: 3.1, h: 1.3, y: 2.7 },
    { w: 1.4, roofW: 2.35, h: 1.1, y: 3.9 },
  ];
  tiers.forEach((t) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), redWallMat);
    wall.position.y = t.y;
    wall.castShadow = true;
    group.add(wall);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(t.roofW * 0.68, 0.65, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = t.y + t.h * 0.5 + 0.22;
    roof.castShadow = true;
    group.add(roof);
  });

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 10), goldMat);
  spire.position.y = 5.15;
  group.add(spire);

  return group;
}

export function createBambooCluster(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.45 });
  const nodeMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const offsets = [
    { x: -0.34, z: -0.2, h: 5.2, tiltX: -0.05, tiltZ: 0.06 },
    { x: 0.32, z: 0.16, h: 5.7, tiltX: 0.04, tiltZ: -0.07 },
    { x: 0.02, z: -0.35, h: 4.6, tiltX: -0.06, tiltZ: -0.02 },
    { x: -0.18, z: 0.34, h: 4.9, tiltX: 0.05, tiltZ: 0.05 },
  ];

  offsets.forEach((o, i) => {
    const culmPivot = new THREE.Group();
    culmPivot.position.set(o.x, 0, o.z);
    culmPivot.rotation.set(o.tiltX, variant + i * 0.8, o.tiltZ);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, o.h, 8), stalkMat);
    pole.position.y = o.h * 0.5;
    pole.castShadow = true;
    culmPivot.add(pole);

    for (let y = 0.8; y < o.h - 0.4; y += 0.95) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 5, 10), nodeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      culmPivot.add(ring);

      if (y > o.h * 0.45) {
        const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 5), leafMat);
        sprig.scale.set(0.35, 1, 1.2);
        sprig.position.set((i % 2 === 0 ? 1 : -1) * 0.35, y + 0.15, 0);
        sprig.rotation.z = (i % 2 === 0 ? -1 : 1) * 0.95;
        culmPivot.add(sprig);
      }
    }
    group.add(culmPivot);
  });

  return group;
}

export function createRedLanternPost(): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3b1812, roughness: 0.6 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.8 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.6, 8), postMat);
  pole.position.y = 1.8;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.1), postMat);
  arm.position.set(0.4, 3.45, 0);
  group.add(arm);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), lanternMat);
  lantern.scale.set(1, 1.32, 1);
  lantern.position.set(0.76, 3.02, 0);
  group.add(lantern);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.07, 8), goldMat);
  topCap.position.set(0.76, 3.36, 0);
  group.add(topCap);

  return group;
}

export function createAmericaRouteGate(textures: ProceduralTextureSet, width = 8.4): THREE.Group {
  const group = new THREE.Group();
  // Iconic Crimson Golden-Gate / Route 66 Highway Steel Gantry Arch
  const steelCrimsonMat = new THREE.MeshPhysicalMaterial({
    color: 0xc22b23,
    roughness: 0.34,
    metalness: 0.52,
    clearcoat: 0.35,
  });
  const highwayGreenMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.42 });
  const shieldWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const starBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    normalMap: textures.rockNormal,
    roughness: 0.88,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.95,
  });

  const halfW = width * 0.5;
  [-halfW, halfW].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.15), concreteMat);
    pier.position.set(px, 0.36, 0);
    pier.castShadow = true;
    group.add(pier);

    // Twin Art-Deco vertical steel bridge/gantry legs + cross braces
    [-0.22, 0.22].forEach((ox) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.9, 0.42), steelCrimsonMat);
      leg.position.set(px + ox, 3.85, 0);
      leg.castShadow = true;
      group.add(leg);
    });
    [2.3, 4.4, 6.4].forEach((by) => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.32, 0.48), steelCrimsonMat);
      brace.position.set(px, by, 0);
      group.add(brace);
    });
    const spireCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.75, 0.48), steelCrimsonMat);
    spireCap.position.set(px, 7.4, 0);
    group.add(spireCap);
  });

  // Overhead Steel Highway Truss Beam
  const truss = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.56, 0.52), steelCrimsonMat);
  truss.position.set(0, 6.05, 0);
  truss.castShadow = true;
  group.add(truss);

  // Classic American Interstate Green Signboard + White/Red Route 66 Shield + Stars-and-Stripes Crest
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.42, 0.34), highwayGreenMat);
  signBoard.position.set(0, 6.28, 0.12);
  group.add(signBoard);

  const signBorder = new THREE.Mesh(new THREE.BoxGeometry(5.82, 1.58, 0.26), shieldWhiteMat);
  signBorder.position.set(0, 6.28, 0.08);
  group.add(signBorder);

  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.56, 0.38, 6), shieldWhiteMat);
  shield.rotation.x = Math.PI / 2;
  shield.position.set(0, 6.28, 0.18);
  group.add(shield);

  const blueBand = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 0.4), starBlueMat);
  blueBand.position.set(0, 6.62, 0.2);
  group.add(blueBand);

  const redStripe = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 0.38), steelCrimsonMat);
  redStripe.position.set(0, 5.72, 0.16);
  group.add(redStripe);

  // Overhead Highway Amber Floodlamps
  [-2.2, 0, 2.2].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), lampMat);
    lamp.position.set(lx, 5.56, 0.35);
    group.add(lamp);
  });

  return group;
}

export function createAmericaLandmark(textures: ProceduralTextureSet, variant = 0): THREE.Group {
  const group = new THREE.Group();
  if (variant % 2 === 0) {
    // Monument Valley Stepped Red Sandstone Canyon Butte / Mesa
    const mesaMat = new THREE.MeshStandardMaterial({
      color: 0xc25934,
      normalMap: textures.rockNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.9,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.92 });

    const talus = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.3, 1.5, 9), mesaMat);
    talus.position.y = 0.75;
    talus.castShadow = true;
    talus.receiveShadow = true;
    group.add(talus);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.65, 3.8, 8), capMat);
    spire.position.y = 3.2;
    spire.castShadow = true;
    group.add(spire);
  } else {
    // Golden Gate Crimson Art-Deco Suspension Tower
    const crimsonMat = new THREE.MeshPhysicalMaterial({
      color: 0xc22b23,
      roughness: 0.34,
      metalness: 0.5,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 1.4), new THREE.MeshStandardMaterial({ color: 0x64748b }));
    base.position.y = 0.32;
    group.add(base);

    [-0.62, 0.62].forEach((lx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.44), crimsonMat);
      col.position.set(lx, 3.4, 0);
      col.castShadow = true;
      group.add(col);
    });
    [2.1, 4.2, 6.1].forEach((by) => {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.34, 0.46), crimsonMat);
      cross.position.set(0, by, 0);
      group.add(cross);
    });
  }
  return group;
}

export function createSaguaroCactus(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f8f29, roughness: 0.74 });
  const bloomMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });

  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 3.1, 8, 10), cactusMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  group.add(trunk);

  [-1, 1].forEach((side, idx) => {
    const armY = 1.5 + idx * 0.55 + (variant % 2) * 0.15;
    const elbow = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.65, 6, 8), cactusMat);
    elbow.rotation.z = Math.PI / 2;
    elbow.position.set(side * 0.52, armY, 0);
    group.add(elbow);

    const verticalArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 1.05, 6, 8), cactusMat);
    verticalArm.position.set(side * 0.84, armY + 0.62, 0);
    verticalArm.castShadow = true;
    group.add(verticalArm);

    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), bloomMat);
    flower.position.set(side * 0.84, armY + 1.32, 0);
    group.add(flower);
  });

  const crownBloom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bloomMat);
  crownBloom.position.set(0, 3.62, 0);
  group.add(crownBloom);

  return group;
}

export function createIndiaToranaGate(textures: ProceduralTextureSet, width = 8.4): THREE.Group {
  const group = new THREE.Group();
  // Jaipur Pink Sandstone Archway + White Marble Inlays + Chhatri Domes + Marigold Garlands
  const pinkStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd96b52,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.78,
  });
  const marbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    clearcoat: 0.45,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.24, metalness: 0.82 });
  const marigoldOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.68 });
  const marigoldYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.68 });

  const halfW = width * 0.5;
  [-halfW, halfW].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.7, 1.25), pinkStoneMat);
    plinth.position.set(px, 0.35, 0);
    plinth.castShadow = true;
    group.add(plinth);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.88, 5.8, 0.88), pinkStoneMat);
    tower.position.set(px, 3.4, 0);
    tower.castShadow = true;
    group.add(tower);

    // Cream marble inlay bands
    [2.1, 4.6].forEach((by) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.22, 0.94), marbleMat);
      band.position.set(px, by, 0);
      group.add(band);
    });

    // Ornate Rajasthani Chhatri cupola atop each gate pillar
    const chhatriDome = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), marbleMat);
    chhatriDome.scale.set(1, 1.15, 1);
    chhatriDome.position.set(px, 6.72, 0);
    group.add(chhatriDome);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 8), goldMat);
    finial.position.set(px, 7.45, 0);
    group.add(finial);
  });

  // Grand Jaipur pink sandstone cornice arch + center marble dome crest
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.72, 0.84), pinkStoneMat);
  lintel.position.set(0, 6.18, 0);
  lintel.castShadow = true;
  group.add(lintel);

  const marbleTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 1.5, 0.18, 0.9), marbleMat);
  marbleTrim.position.set(0, 6.6, 0);
  group.add(marbleTrim);

  const centerCupola = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), marbleMat);
  centerCupola.scale.set(1.1, 1.18, 1.1);
  centerCupola.position.set(0, 7.05, 0);
  group.add(centerCupola);

  const centerSpire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 8), goldMat);
  centerSpire.position.set(0, 7.95, 0);
  group.add(centerSpire);

  // Hanging festive Marigold flower garlands (Genda Phool!) draped across the arch
  const beadCount = 17;
  const beadGeo = new THREE.SphereGeometry(0.16, 8, 8);
  for (let i = 0; i < beadCount; i++) {
    const t = i / (beadCount - 1);
    const gx = -halfW + 0.5 + t * (width - 1.0);
    const sag = Math.sin(t * Math.PI) * 0.65;
    const bloom = new THREE.Mesh(beadGeo, i % 2 === 0 ? marigoldOrangeMat : marigoldYellowMat);
    bloom.position.set(gx, 5.72 - sag, 0.42);
    group.add(bloom);
  }

  return group;
}

export function createTajPavilion(textures?: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const marbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    bumpMap: textures?.rockBump,
    bumpScale: 0.015,
    roughness: 0.24,
    clearcoat: 0.55,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xc26348, roughness: 0.85 });
  const archVoidMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.84 });

  // Plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.58, 4.4), sandstoneMat);
  plinth.position.y = 0.29;
  plinth.receiveShadow = true;
  group.add(plinth);

  const marbleBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 3.8), marbleMat);
  marbleBase.position.y = 0.74;
  group.add(marbleBase);

  // Main marble pavilion chamber + Mughal arched recesses
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.9, 2.65), marbleMat);
  body.position.y = 1.84;
  body.castShadow = true;
  group.add(body);

  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rot) => {
    const iwan = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.14), archVoidMat);
    iwan.position.set(Math.sin(rot) * 1.31, 1.65, Math.cos(rot) * 1.31);
    iwan.rotation.y = rot;
    group.add(iwan);
  });

  // Central Onion Dome + Golden Kalash Spire
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.55, 16), marbleMat);
  drum.position.y = 3.05;
  group.add(drum);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.08, 18, 14), marbleMat);
  dome.scale.set(1.0, 1.24, 1.0);
  dome.position.y = 3.78;
  dome.castShadow = true;
  group.add(dome);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.75, 10), goldMat);
  spire.position.y = 5.28;
  group.add(spire);

  // 4 slender corner minarets
  [-1.58, 1.58].forEach((mx) => {
    [-1.58, 1.58].forEach((mz) => {
      const min = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.8, 10), marbleMat);
      min.position.set(mx, 2.25, mz);
      min.castShadow = true;
      group.add(min);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), marbleMat);
      cap.position.set(mx, 3.74, mz);
      group.add(cap);
    });
  });

  return group;
}

let _marigoldShared: {
  leafMat: THREE.MeshStandardMaterial;
  orangeMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  baseGeo: THREE.BufferGeometry;
  flowerGeo: THREE.BufferGeometry;
} | null = null;
_sharedCacheResetters.push(() => {
  _marigoldShared = null;
});

export function createMarigoldBush(variant = 0): THREE.Group {
  if (!_marigoldShared) {
    _marigoldShared = {
      leafMat: markShared(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.76 })),
      orangeMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 })),
      yellowMat: markShared(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 })),
      baseGeo: markShared(new THREE.DodecahedronGeometry(0.72, 1)),
      flowerGeo: markShared(new THREE.SphereGeometry(0.16, 7, 6)),
    };
  }
  const m = _marigoldShared;
  const group = new THREE.Group();

  const base = new THREE.Mesh(m.baseGeo, m.leafMat);
  base.scale.set(1.2, 0.85, 1.15);
  base.position.y = 0.55;
  base.castShadow = false;
  group.add(base);

  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + variant;
    const rad = 0.35 + (i % 3) * 0.18;
    const flower = new THREE.Mesh(m.flowerGeo, i % 2 === 0 ? m.orangeMat : m.yellowMat);
    flower.position.set(Math.cos(ang) * rad, 0.85 + (i % 2) * 0.18, Math.sin(ang) * rad);
    group.add(flower);
  }

  return group;
}

export type CityTheme = 'city' | 'lake' | 'china' | 'india' | 'america';

const CITY_THEME_ACCENTS: Record<
  CityTheme,
  { neon: number; bodyTint: number[]; trainBody: number; trainStripe: number; trim: number }
> = {
  city: {
    neon: 0x38bdf8,
    bodyTint: [0x94a3b8, 0x64748b, 0x475569],
    trainBody: 0x94a3b8,
    trainStripe: 0x0284c7,
    trim: 0xfacc15,
  },
  lake: {
    neon: 0xfbbf24,
    bodyTint: [0xd6d3d1, 0xcbd5e1, 0x94a3b8],
    trainBody: 0xcbd5e1,
    trainStripe: 0xdc2626,
    trim: 0x1d4ed8,
  },
  china: {
    neon: 0xef4444,
    bodyTint: [0x64748b, 0x94a3b8, 0x7f1d1d],
    trainBody: 0xd6d3d1,
    trainStripe: 0xdc2626,
    trim: 0xfacc15,
  },
  india: {
    neon: 0xf97316,
    bodyTint: [0xd6b89c, 0xcbd5e1, 0x94a3b8],
    trainBody: 0xbae6fd,
    trainStripe: 0x1d4ed8,
    trim: 0xf97316,
  },
  america: {
    neon: 0xf43f5e,
    bodyTint: [0x64748b, 0x475569, 0x94a3b8],
    trainBody: 0x94a3b8,
    trainStripe: 0x1d4ed8,
    trim: 0xef4444,
  },
};

export function createCityBillboard(
  textures: ProceduralTextureSet,
  theme: CityTheme,
  variant = 0,
  compact = false
): THREE.Group {
  const group = new THREE.Group();
  const palette = CITY_THEME_ACCENTS[theme];
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 });
  const backingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.55 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: palette.neon,
    emissive: variant % 2 === 0 ? palette.neon : palette.trim,
    emissiveIntensity: 0.92,
    roughness: 0.2,
  });
  const screenTex = textures.billboardMaps[theme];
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissiveMap: screenTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.36,
    roughness: 0.72,
    metalness: 0.05,
  });

  const boardW = compact ? 5.6 : 7.6;
  const boardH = compact ? 2.8 : 3.8;
  const boardY = compact ? 4.4 : 6.4;

  // Heavy steel twin support piers + cross-bracing
  if (!compact) {
    [-boardW * 0.34, boardW * 0.34].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, boardY, 10), steelMat);
      post.position.set(px, boardY * 0.5, 0);
      post.castShadow = true;
      group.add(post);

      const footing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.75), steelMat);
      footing.position.set(px, 0.22, 0);
      group.add(footing);
    });

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.74, 0.22, 0.24), steelMat);
    crossbar.position.set(0, boardY * 0.52, 0);
    group.add(crossbar);
  }

  // Cabinet backing box
  const frame = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.38, boardH + 0.38, 0.34), backingMat);
  frame.position.set(0, boardY, 0);
  frame.castShadow = true;
  group.add(frame);

  // Glowing neon light bars framing the screen
  [-boardH * 0.5 - 0.14, boardH * 0.5 + 0.14].forEach((ny) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.42, 0.12, 0.42), neonMat);
    bar.position.set(0, boardY + ny, 0);
    group.add(bar);
  });

  // Double-sided high-contrast glowing LED screen panels
  const screenGeo = new THREE.PlaneGeometry(boardW, boardH);
  const frontScreen = new THREE.Mesh(screenGeo, screenMat);
  frontScreen.position.set(0, boardY, 0.185);
  group.add(frontScreen);

  const backScreen = new THREE.Mesh(screenGeo, screenMat);
  backScreen.position.set(0, boardY, -0.185);
  backScreen.rotation.y = Math.PI;
  group.add(backScreen);

  // Top visor gantry & floodlight lamp hoods
  const lampCount = compact ? 2 : 3;
  for (let i = 0; i < lampCount; i++) {
    const lx = ((i / Math.max(1, lampCount - 1)) - 0.5) * (boardW * 0.72);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.85), steelMat);
    arm.position.set(lx, boardY + boardH * 0.5 + 0.25, 0.38);
    group.add(arm);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.24), neonMat);
    hood.position.set(lx, boardY + boardH * 0.5 + 0.2, 0.78);
    group.add(hood);
  }

  return group;
}

export function createTownhouseBuilding(
  textures: ProceduralTextureSet,
  theme: CityTheme,
  variant = 0
): THREE.Group {
  const group = new THREE.Group();
  const palette = CITY_THEME_ACCENTS[theme];
  const wallTints = [0xf8ede3, 0xfef3c7, 0xdbeafe, 0xfde2e4, 0xdcfce7, 0xe2e8f0];
  const roofTints = [0x991b1b, 0x334155, 0xb45309, 0x1e3a8a, 0x14532d];
  const shutterTints = [0x1e3a8a, 0x991b1b, 0x0f766e, 0x92400e, 0x334155];
  const tint = wallTints[Math.abs(variant) % wallTints.length];
  const roofTint = roofTints[Math.abs(variant) % roofTints.length];
  const shutterTint = shutterTints[Math.abs(variant) % shutterTints.length];

  const width = 4.9 + (variant % 2) * 0.85;
  const depth = 5.4 + ((variant + 1) % 3) * 0.75;
  const stories = 2 + (Math.abs(variant) % 3); // 2 to 4 upper residential floors
  const groundH = 2.75;
  const upperH = stories * 2.45;
  const totalH = groundH + upperH;

  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoadMap,
    color: 0x64748b,
    roughness: 0.84,
  });
  const concreteEdgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const groundMat = new THREE.MeshStandardMaterial({
    map: variant % 2 === 0 ? textures.shopfrontMap : textures.brickWallMap,
    ...(variant % 2 === 0
      ? { emissiveMap: textures.shopfrontEmissiveMap, emissive: 0xffffff, emissiveIntensity: 0.38 }
      : {}),
    roughness: 0.65,
  });
  const resMat = new THREE.MeshStandardMaterial({
    map: textures.residentialFacadeMap,
    emissiveMap: textures.residentialEmissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.44,
    color: tint,
    roughness: 0.62,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTileMap,
    color: roofTint,
    roughness: 0.66,
  });
  const shutterMat = new THREE.MeshStandardMaterial({ color: shutterTint, roughness: 0.58 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.55 });
  const awningMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    roughness: 0.45,
  });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.72 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.4 });
  const tankBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
  const solarMat = new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.16, metalness: 0.55, clearcoat: 0.9 });
  const flowerLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
  const bloomMat = new THREE.MeshStandardMaterial({
    color: variant % 2 === 0 ? 0xf97316 : 0xf43f5e,
    roughness: 0.55,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  // Stone foundation + raised entrance steps
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.38, 0.34, depth + 0.38), plinthMat);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Ground floor (brick townhouse or illuminated storefront) + projecting awning & front entrance portico
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, groundH, depth + 0.14), groundMat);
  baseBox.position.y = 0.34 + groundH * 0.5;
  baseBox.castShadow = true;
  baseBox.receiveShadow = true;
  group.add(baseBox);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 0.85, 0.2, depth + 0.75), awningMat);
  canopy.position.set(0, 0.34 + groundH - 0.1, 0);
  group.add(canopy);

  // Street-facing (-X) entrance portico with twin pillars, steps & glowing porch lamp
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.08, 1.38), trimMat);
  doorFrame.position.set(-(width * 0.5 + 0.08), 1.38, depth * 0.24);
  group.add(doorFrame);

  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 1.75), roofMat);
  porticoRoof.position.set(-(width * 0.5 + 0.42), 2.52, depth * 0.24);
  group.add(porticoRoof);

  [-0.65, 0.65].forEach((pz) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.15, 7), concreteEdgeMat);
    post.position.set(-(width * 0.5 + 0.72), 1.4, depth * 0.24 + pz);
    group.add(post);
  });

  const stoop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 1.65), plinthMat);
  stoop.position.set(-(width * 0.5 + 0.42), 0.11, depth * 0.24);
  group.add(stoop);

  const porchLight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), warmGlowMat);
  porchLight.position.set(-(width * 0.5 + 0.72), 2.34, depth * 0.24);
  group.add(porchLight);

  // Upper residential apartment stories with shuttered windows
  const upperBox = new THREE.Mesh(new THREE.BoxGeometry(width, upperH, depth), resMat);
  upperBox.position.y = 0.34 + groundH + upperH * 0.5;
  upperBox.castShadow = true;
  upperBox.receiveShadow = true;
  group.add(upperBox);

  // 3D Cantilevered Balconies, Baluster Railings, Flower Planters, Shutters & A/C Units on BOTH street (-X) & camera-facing (+Z) walls!
  for (let s = 0; s < stories; s++) {
    const floorY = 0.34 + groundH + s * 2.45;
    const belt = new THREE.Mesh(new THREE.BoxGeometry(width + 0.28, 0.18, depth + 0.28), concreteEdgeMat);
    belt.position.y = floorY;
    group.add(belt);

    // Street-facing (-X) cantilevered balcony with baluster posts + lush flower boxes
    if (s % 2 === 0 || stories === 2) {
      const balW = 0.96;
      const balL = depth * 0.58;
      const balZ = (s % 2 === 0 ? -1 : 1) * (depth * 0.12);
      const balSlab = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.16, balL), concreteEdgeMat);
      balSlab.position.set(-(width * 0.5 + balW * 0.46), floorY + 0.08, balZ);
      balSlab.castShadow = true;
      group.add(balSlab);

      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, balL), railMat);
      railTop.position.set(-(width * 0.5 + balW * 0.88), floorY + 0.78, balZ);
      group.add(railTop);

      [-0.44, -0.22, 0, 0.22, 0.44].forEach((t) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.06), railMat);
        post.position.set(-(width * 0.5 + balW * 0.88), floorY + 0.44, balZ + t * balL);
        group.add(post);
      });

      [-balL * 0.48, balL * 0.48].forEach((rz) => {
        const railSide = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.08, 0.06), railMat);
        railSide.position.set(-(width * 0.5 + balW * 0.46), floorY + 0.78, balZ + rz);
        group.add(railSide);
      });

      const plants = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, balL * 0.62), flowerLeafMat);
      plants.position.set(-(width * 0.5 + balW * 0.74), floorY + 0.28, balZ);
      group.add(plants);

      [-0.2, 0, 0.2].forEach((ft) => {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), bloomMat);
        bloom.position.set(-(width * 0.5 + balW * 0.78), floorY + 0.44, balZ + ft * balL);
        group.add(bloom);
      });
    }

    // Camera-facing (+Z) & rear (-Z) 3D French balcony / shuttered window trim & flower boxes so houses look rich head-on!
    if (s === 0 || s % 2 === 1) {
      const frontBalW = width * 0.48;
      const frontBalD = 0.74;
      const frontSlab = new THREE.Mesh(new THREE.BoxGeometry(frontBalW, 0.16, frontBalD), concreteEdgeMat);
      frontSlab.position.set(-width * 0.06, floorY + 0.08, depth * 0.5 + frontBalD * 0.45);
      frontSlab.castShadow = true;
      group.add(frontSlab);

      const frontRail = new THREE.Mesh(new THREE.BoxGeometry(frontBalW, 0.08, 0.08), railMat);
      frontRail.position.set(-width * 0.06, floorY + 0.76, depth * 0.5 + frontBalD * 0.85);
      group.add(frontRail);

      [-0.45, 0, 0.45].forEach((ft) => {
        const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.66, 0.06), railMat);
        fPost.position.set(-width * 0.06 + ft * frontBalW, floorY + 0.42, depth * 0.5 + frontBalD * 0.85);
        group.add(fPost);
      });

      const fPlants = new THREE.Mesh(new THREE.BoxGeometry(frontBalW * 0.68, 0.24, 0.26), flowerLeafMat);
      fPlants.position.set(-width * 0.06, floorY + 0.28, depth * 0.5 + frontBalD * 0.66);
      group.add(fPlants);
      [-0.18, 0.18].forEach((bx) => {
        const bDot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), bloomMat);
        bDot.position.set(-width * 0.06 + bx * frontBalW, floorY + 0.43, depth * 0.5 + frontBalD * 0.68);
        group.add(bDot);
      });
    } else {
      // Projecting window frame + colorful wooden shutters on +Z wall
      [-width * 0.26, width * 0.24].forEach((wx) => {
        const wGlow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.05, 0.14), warmGlowMat);
        wGlow.position.set(wx, floorY + 1.25, depth * 0.5 + 0.02);
        group.add(wGlow);
        [-0.54, 0.54].forEach((sx) => {
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.08, 0.12), shutterMat);
          shutter.position.set(wx + sx, floorY + 1.25, depth * 0.5 + 0.05);
          group.add(shutter);
        });
      });
    }

    // Outdoor split A/C compressor box mounted beside windows on -X
    const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.62), concreteEdgeMat);
    acBox.position.set(-(width * 0.5 + 0.16), floorY + 0.85, (s % 2 === 0 ? 1 : -1) * (depth * 0.34));
    group.add(acBox);
    const acFan = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10), railMat);
    acFan.rotation.z = Math.PI / 2;
    acFan.position.set(-(width * 0.5 + 0.35), floorY + 0.85, (s % 2 === 0 ? 1 : -1) * (depth * 0.34));
    group.add(acFan);
  }

  // Rooftop Architecture: alternate between pitched tiled gabled roof + dormer & urban terrace with water tank + solar!
  const topY = 0.34 + totalH;
  if (variant % 2 === 0) {
    const pitchH = 2.1;
    const halfW = width * 0.5 + 0.48;
    const slopeLen = Math.hypot(halfW, pitchH);
    const angle = Math.atan2(pitchH, halfW);
    [-1, 1].forEach((side) => {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.18, depth + 0.7), roofMat);
      slope.position.set(side * halfW * 0.5, topY + pitchH * 0.5 - 0.04, 0);
      slope.rotation.z = -side * angle;
      slope.castShadow = true;
      group.add(slope);
    });
    // Triangular gable attic ends so pitched roof is sealed cleanly front & back
    [-depth * 0.47, depth * 0.47].forEach((gz) => {
      const gable = new THREE.Mesh(new THREE.ConeGeometry(width * 0.52, pitchH, 4), resMat);
      gable.rotation.y = Math.PI / 4;
      gable.scale.set(1, 1, 0.12);
      gable.position.set(0, topY + pitchH * 0.46, gz);
      group.add(gable);
    });
    // Street-facing dormer attic window
    const dormer = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 1.3), resMat);
    dormer.position.set(-width * 0.25, topY + 0.78, 0);
    group.add(dormer);
    const dormerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.8), warmGlowMat);
    dormerGlass.position.set(-width * 0.25 - 0.52, topY + 0.76, 0);
    group.add(dormerGlass);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.6, 0.68), trimMat);
    chimney.position.set(width * 0.2, topY + pitchH * 0.74, -depth * 0.26);
    group.add(chimney);
  } else {
    // Terrace parapet wall + stairwell cabin + rooftop water tank + tilted solar panel
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.32, 0.62, depth + 0.32), concreteEdgeMat);
    parapet.position.y = topY + 0.26;
    group.add(parapet);

    const stairCabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.46, 1.75, depth * 0.46), resMat);
    stairCabin.position.set(width * 0.16, topY + 1.0, -depth * 0.16);
    group.add(stairCabin);

    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.6, 1.2, 12),
      variant % 3 === 0 ? tankMat : tankBlueMat
    );
    tank.position.set(-width * 0.2, topY + 0.96, depth * 0.2);
    group.add(tank);

    const solar = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 1.15), solarMat);
    solar.position.set(-width * 0.15, topY + 0.9, -depth * 0.22);
    solar.rotation.x = 0.42;
    group.add(solar);
  }

  return group;
}

export function createSkyscraperBuilding(
  textures: ProceduralTextureSet,
  theme: CityTheme,
  variant = 0
): THREE.Group {
  const group = new THREE.Group();
  const palette = CITY_THEME_ACCENTS[theme];
  const glassTint = palette.bodyTint[Math.abs(variant) % palette.bodyTint.length];

  const width = 5.4 + (variant % 3) * 1.15;
  const depth = 5.2 + ((variant + 1) % 3) * 1.1;
  const totalHeight = 14.5 + (variant % 4) * 4.8;
  const podiumH = 3.1;
  const shaftH = totalHeight - podiumH;

  const podiumMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoadMap,
    color: 0x475569,
    roughness: 0.65,
    metalness: 0.2,
  });
  const facadeMat = new THREE.MeshStandardMaterial({
    map: textures.skyscraperMap,
    emissiveMap: textures.skyscraperEmissiveMap,
    emissive: 0xfff8e7,
    emissiveIntensity: 0.85,
    color: glassTint,
    roughness: 0.22,
    metalness: 0.58,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.72 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: palette.neon,
    emissive: palette.neon,
    emissiveIntensity: 1.0,
    roughness: 0.18,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    emissive: palette.trim,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const solarMat = new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.16, metalness: 0.55, clearcoat: 0.85 });

  // Ground-floor stone podium + realistic illuminated Café/Mart/Tech storefront windows + projecting street canopy
  const podium = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, podiumH, depth + 0.35), podiumMat);
  podium.position.y = podiumH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  const shopMat = new THREE.MeshStandardMaterial({
    map: textures.shopfrontMap,
    emissiveMap: textures.shopfrontEmissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.25,
  });
  const shopGlass = new THREE.Mesh(new THREE.BoxGeometry(width + 0.42, 2.35, depth + 0.28), shopMat);
  shopGlass.position.y = 1.28;
  group.add(shopGlass);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 0.98, 0.24, depth + 0.98), awningMat);
  canopy.position.y = podiumH - 0.14;
  group.add(canopy);

  // Street-facing (-X) recessed lobby entrance portico + glowing entrance frame + storefront awning overhang
  const lobbyPortico = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.45, 2.05), steelMat);
  lobbyPortico.position.set(-(width * 0.5 + 0.28), 1.25, 0);
  group.add(lobbyPortico);

  const entranceAwning = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 2.45), neonMat);
  entranceAwning.position.set(-(width * 0.5 + 0.55), 2.52, 0);
  group.add(entranceAwning);

  const archType = Math.abs(variant) % 3;

  // Main high-rise illuminated glass tower shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(width, shaftH, depth), facadeMat);
  shaft.position.y = podiumH + shaftH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Corner architectural steel mullions + vertical curtain-wall fin ribs for 3D facade relief
  [-width * 0.5, width * 0.5].forEach((mx) => {
    [-depth * 0.5, depth * 0.5].forEach((mz) => {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.32, totalHeight, 0.32), steelMat);
      mullion.position.set(mx, totalHeight * 0.5, mz);
      group.add(mullion);
    });
  });

  // Vertical facade ribs along street-facing wall (-X) + horizontal belt ledges
  [-depth * 0.22, depth * 0.22].forEach((rz) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, shaftH, 0.18), steelMat);
    fin.position.set(-(width * 0.5 + 0.06), podiumH + shaftH * 0.5, rz);
    group.add(fin);
  });

  if (archType === 1) {
    // Curtain-wall high-rise with cantilevered sky-terrace balconies & ledges
    [podiumH + shaftH * 0.34, podiumH + shaftH * 0.68].forEach((ly) => {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.24, depth + 0.55), steelMat);
      ledge.position.y = ly;
      group.add(ledge);

      const terraceBalcony = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, depth * 0.72), podiumMat);
      terraceBalcony.position.set(-(width * 0.5 + 0.3), ly + 0.32, 0);
      group.add(terraceBalcony);
    });
  } else if (archType === 2) {
    // Neon Downtown Mixed-Use Tower with projecting vertical 24H blade sign + mid-tower belt trim
    const belt = new THREE.Mesh(new THREE.BoxGeometry(width + 0.36, 0.22, depth + 0.36), steelMat);
    belt.position.y = podiumH + shaftH * 0.5;
    group.add(belt);

    const bladeMat = new THREE.MeshStandardMaterial({
      map: textures.verticalSignMap,
      emissiveMap: textures.verticalSignMap,
      emissive: 0xffffff,
      emissiveIntensity: 0.46,
      roughness: 0.4,
    });
    const bladeH = Math.min(6.4, shaftH * 0.55);
    const bladeY = podiumH + bladeH * 0.5 + 1.2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, bladeH, 0.22), bladeMat);
    blade.position.set(-(width * 0.5 + 0.72), bladeY, depth * 0.38);
    group.add(blade);
  }

  // Glowing neon crown band around roof parapet
  const crownY = totalHeight + 0.16;
  const crownParapet = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.44, depth + 0.3), steelMat);
  crownParapet.position.y = crownY;
  group.add(crownParapet);

  const crownNeon = new THREE.Mesh(new THREE.BoxGeometry(width + 0.38, 0.18, depth + 0.38), neonMat);
  crownNeon.position.y = crownY;
  group.add(crownNeon);

  // Upper penthouse setback + rooftop HVAC equipment + water tank / solar array / helipad or dual spires
  const pentW = width * 0.62;
  const pentD = depth * 0.62;
  const pentH = 2.6 + (variant % 2) * 1.4;
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(pentW, pentH, pentD), facadeMat);
  penthouse.position.y = crownY + pentH * 0.5;
  group.add(penthouse);

  const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 1.05), steelMat);
  hvac.position.set(pentW * 0.22, crownY + pentH + 0.38, -pentD * 0.15);
  group.add(hvac);

  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.95, 10), podiumMat);
  waterTank.position.set(-pentW * 0.26, crownY + pentH + 0.48, -pentD * 0.24);
  group.add(waterTank);

  if (archType === 0) {
    // Rooftop Helipad disc + twin broadcast beacons
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.14, 16), steelMat);
    pad.position.set(-pentW * 0.12, crownY + pentH + 0.08, pentD * 0.08);
    group.add(pad);
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 6, 20), awningMat);
    padRing.rotation.x = Math.PI / 2;
    padRing.position.set(-pentW * 0.12, crownY + pentH + 0.16, pentD * 0.08);
    group.add(padRing);
  } else {
    const solar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.1), solarMat);
    solar.position.set(pentW * 0.12, crownY + pentH + 0.42, pentD * 0.18);
    solar.rotation.x = 0.36;
    group.add(solar);
  }

  if (variant % 2 === 0) {
    const mastH = 3.4 + (variant % 3) * 0.8;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, mastH, 8), steelMat);
    mast.position.set(0, crownY + pentH + mastH * 0.5, 0);
    group.add(mast);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 })
    );
    beacon.position.set(0, crownY + pentH + mastH + 0.1, 0);
    group.add(beacon);
  }

  // Facade-mounted glowing light board facing road/street (+X / -X faces)
  const boardScreenTex = textures.billboardMaps[theme];
  const signScreenMat = new THREE.MeshStandardMaterial({
    map: boardScreenTex,
    emissiveMap: boardScreenTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.38,
    roughness: 0.72,
    metalness: 0.05,
  });
  const signW = Math.min(4.6, depth * 0.82);
  const signH = signW * 0.52;
  const signY = Math.min(totalHeight - 3.2, 6.2 + (variant % 3) * 1.4);

  [-width * 0.5 - 0.12, width * 0.5 + 0.12].forEach((sx) => {
    const backing = new THREE.Mesh(new THREE.BoxGeometry(0.18, signH + 0.24, signW + 0.24), neonMat);
    backing.position.set(sx, signY, 0);
    group.add(backing);

    const face = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signScreenMat);
    face.position.set(sx + (sx > 0 ? 0.1 : -0.1), signY, 0);
    face.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(face);
  });

  return group;
}

let cachedStreetLamp: {
  poleMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshStandardMaterial;
  poleGeo: THREE.BufferGeometry;
  bulbGeo: THREE.BufferGeometry;
} | null = null;
_sharedCacheResetters.push(() => {
  cachedStreetLamp = null;
});

export function createCityStreetLamp(): THREE.Group {
  if (!cachedStreetLamp) {
    const base = new THREE.CylinderGeometry(0.14, 0.2, 0.55, 10);
    base.translate(0, 0.28, 0);
    const post = new THREE.CylinderGeometry(0.075, 0.11, 5.1, 10);
    post.translate(0, 2.8, 0);
    const arm = new THREE.BoxGeometry(1.45, 0.09, 0.1);
    arm.translate(0.68, 5.25, 0);
    const hood = new THREE.BoxGeometry(0.56, 0.14, 0.28);
    hood.translate(1.22, 5.24, 0);
    const bulb = new THREE.BoxGeometry(0.46, 0.08, 0.22);
    bulb.translate(1.22, 5.15, 0);
    cachedStreetLamp = {
      poleMat: markShared(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.78 })),
      glowMat: markShared(new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfde047,
        emissiveIntensity: 1.25,
        roughness: 0.15,
      })),
      poleGeo: mergeStaticGeos([base, post, arm, hood]),
      bulbGeo: mergeStaticGeos([bulb]),
    };
  }
  const group = new THREE.Group();
  const pole = new THREE.Mesh(cachedStreetLamp.poleGeo, cachedStreetLamp.poleMat);
  pole.castShadow = true;
  group.add(pole);
  group.add(new THREE.Mesh(cachedStreetLamp.bulbGeo, cachedStreetLamp.glowMat));
  return group;
}

let cachedRailGate: {
  darkMetal: THREE.MeshStandardMaterial;
  redMat: THREE.MeshStandardMaterial;
  whiteMat: THREE.MeshStandardMaterial;
  metalGeo: THREE.BufferGeometry;
  redGeo: THREE.BufferGeometry;
  whiteGeo: THREE.BufferGeometry;
} | null = null;
_sharedCacheResetters.push(() => {
  cachedRailGate = null;
});

export function createRailCrossingGate(): THREE.Group {
  if (!cachedRailGate) {
    const metalGeos: THREE.BufferGeometry[] = [];
    const redGeos: THREE.BufferGeometry[] = [];
    const whiteGeos: THREE.BufferGeometry[] = [];

    const post = new THREE.CylinderGeometry(0.08, 0.1, 2.5, 8);
    post.translate(0, 1.25, 0);
    metalGeos.push(post);

    [-0.2, 0.2].forEach((lx) => {
      const housing = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10);
      housing.rotateX(Math.PI / 2);
      housing.translate(lx, 2.32, 0);
      metalGeos.push(housing);

      const lamp = new THREE.SphereGeometry(0.1, 8, 8);
      lamp.translate(lx, 2.32, 0.07);
      redGeos.push(lamp);
    });

    for (let i = 0; i < 6; i++) {
      const seg = new THREE.BoxGeometry(0.38, 0.09, 0.06);
      seg.translate(0.28 + i * 0.38, 0, 0);
      seg.rotateZ(0.22);
      seg.translate(0, 1.35, 0);
      (i % 2 === 0 ? redGeos : whiteGeos).push(seg);
    }

    cachedRailGate = {
      darkMetal: markShared(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 })),
      redMat: markShared(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.7 })),
      whiteMat: markShared(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })),
      metalGeo: mergeStaticGeos(metalGeos),
      redGeo: mergeStaticGeos(redGeos),
      whiteGeo: mergeStaticGeos(whiteGeos),
    };
  }
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(cachedRailGate.metalGeo, cachedRailGate.darkMetal),
    new THREE.Mesh(cachedRailGate.redGeo, cachedRailGate.redMat),
    new THREE.Mesh(cachedRailGate.whiteGeo, cachedRailGate.whiteMat)
  );
  return group;
}

export function createRealisticTrain(
  theme: CityTheme,
  carCount = 3,
  isElevated = false
): THREE.Group {
  const group = new THREE.Group();
  const palette = CITY_THEME_ACCENTS[theme];

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: palette.trainBody,
    roughness: 0.2,
    metalness: 0.44,
    clearcoat: 0.88,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: palette.trainStripe,
    roughness: 0.3,
    metalness: 0.34,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.46, metalness: 0.68 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.74 });
  const steelWheelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.92 });
  const springMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.78 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.62 });
  const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const destTex = getTrainDestTex(theme);
  const destMat = new THREE.MeshStandardMaterial({
    map: destTex,
    emissive: 0x38bdf8,
    emissiveMap: destTex,
    emissiveIntensity: 0.95,
    roughness: 0.22,
  });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.82,
    roughness: 0.12,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 1.55,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });

  const carLength = isElevated ? 4.4 : carCount === 1 ? 3.2 : 3.6;
  const carGap = 0.24;
  const totalCars = Math.max(1, carCount);
  const step = carLength + carGap;
  const startX = -((totalCars - 1) * step) * 0.5;

  for (let c = 0; c < totalCars; c++) {
    const cx = startX + c * step;
    const car = new THREE.Group();
    car.position.x = cx;

    const isLead = c === totalCars - 1;
    const isTail = c === 0;

    // Underframe chassis + equipment boxes + dual detailed bogie trucks with coil springs & flanged wheels
    const underframe = new THREE.Mesh(new THREE.BoxGeometry(carLength - 0.08, 0.26, 1.38), darkSteelMat);
    underframe.position.y = 0.38;
    car.add(underframe);

    const batteryBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 1.28), roofMat);
    batteryBox.position.set(0, 0.31, 0);
    car.add(batteryBox);

    [-carLength * 0.3, carLength * 0.3].forEach((bx) => {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.2, 1.24), darkSteelMat);
      bogie.position.set(bx, 0.24, 0);
      car.add(bogie);

      [-0.65, 0.65].forEach((sz) => {
        [-0.08, 0.08].forEach((sxOff) => {
          const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8), springMat);
          coil.position.set(bx + sxOff, 0.28, sz);
          car.add(coil);
        });
      });

      [-0.32, 0.32].forEach((wx) => {
        [-0.66, 0.66].forEach((wz) => {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.09, 14), steelWheelMat);
          wheel.rotation.x = Math.PI / 2;
          wheel.position.set(bx + wx, 0.21, wz);
          car.add(wheel);
          const axleBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), darkSteelMat);
          axleBox.position.set(bx + wx, 0.21, wz + Math.sign(wz) * 0.06);
          car.add(axleBox);
        });
      });
    });

    // Sleek passenger coach body + colored metro livery stripe + lower steel corrugation ribs
    const body = new THREE.Mesh(new THREE.BoxGeometry(carLength, 1.48, 1.48), shellMat);
    body.position.y = 1.24;
    body.castShadow = true;
    car.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(carLength + 0.02, 0.34, 1.51), stripeMat);
    stripe.position.y = 0.82;
    car.add(stripe);

    [0.58, 0.66, 1.03].forEach((ry) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(carLength + 0.02, 0.025, 1.52), steelWheelMat);
      rib.position.y = ry;
      car.add(rib);
    });

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(carLength - 0.14, 0.62, 1.49), darkSteelMat);
    winBand.position.y = 1.44;
    car.add(winBand);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(carLength - 0.16, 0.18, 1.32), roofMat);
    roof.position.y = 2.06;
    car.add(roof);

    // Rooftop HVAC pods with vent louver grilles + electric diamond pantograph with insulators
    [-carLength * 0.22, carLength * 0.22].forEach((ax) => {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.82), shellMat);
      ac.position.set(ax, 2.22, 0);
      car.add(ac);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 12), darkSteelMat);
      fan.position.set(ax, 2.23, 0);
      car.add(fan);
    });

    if (isLead || c === Math.floor(totalCars / 2)) {
      [-0.3, 0.3].forEach((iz) => {
        const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.16, 8), safetyYellowMat);
        insulator.position.set(-0.08, 2.22, iz);
        car.add(insulator);
      });
      const pantoL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.055), darkSteelMat);
      pantoL.position.set(0, 2.38, 0);
      pantoL.rotation.z = 0.55;
      car.add(pantoL);
      const pantoR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.055), darkSteelMat);
      pantoR.position.set(0.18, 2.58, 0);
      pantoR.rotation.z = -0.55;
      car.add(pantoR);
      const collector = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.98), steelWheelMat);
      collector.position.set(0.08, 2.72, 0);
      car.add(collector);
    }

    // Illuminated passenger windows + recessed sliding metro doors with yellow safety thresholds
    const doorPositions = [-carLength * 0.26, carLength * 0.26];
    doorPositions.forEach((dx) => {
      [-0.75, 0.75].forEach((wz) => {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.32, 0.04), doorMat);
        door.position.set(dx, 1.24, wz);
        car.add(door);
        const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.32, 0.05), darkSteelMat);
        doorSeam.position.set(dx, 1.24, wz);
        car.add(doorSeam);
        const doorWin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.055), winGlowMat);
        doorWin.position.set(dx, 1.48, wz);
        car.add(doorWin);
        const doorStep = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.08), safetyYellowMat);
        doorStep.position.set(dx, 0.56, wz + Math.sign(wz) * 0.02);
        car.add(doorStep);
      });
    });

    const winCount = isElevated ? 5 : 4;
    for (let w = 0; w < winCount; w++) {
      const wx = (w / (winCount - 1) - 0.5) * (carLength - 0.9);
      if (doorPositions.some((dx) => Math.abs(wx - dx) < 0.34)) continue;
      [-0.755, 0.755].forEach((wz) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.04), winGlowMat);
        win.position.set(wx, 1.46, wz);
        car.add(win);
      });
    }

    // Aerodynamic sloped front cab nose (+X) with destination LED, wiper, triple headlamps, coupler & cowcatcher
    if (isLead) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.36, 1.44), shellMat);
      nose.position.set(carLength * 0.5 + 0.25, 1.16, 0);
      nose.rotation.z = -0.2;
      car.add(nose);

      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.22), darkSteelMat);
      frontGlass.position.set(carLength * 0.5 + 0.58, 1.44, 0);
      frontGlass.rotation.z = -0.2;
      car.add(frontGlass);

      const frontDest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.76), [
        destMat,
        darkSteelMat,
        darkSteelMat,
        darkSteelMat,
        darkSteelMat,
        darkSteelMat,
      ]);
      frontDest.position.set(carLength * 0.5 + 0.49, 1.8, 0);
      frontDest.rotation.z = -0.2;
      car.add(frontDest);

      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.035), darkSteelMat);
      wiper.position.set(carLength * 0.5 + 0.65, 1.32, -0.18);
      wiper.rotation.z = -0.2;
      wiper.rotation.x = 0.4;
      car.add(wiper);

      // Cowcatcher plow skirt + steel coupler knuckle
      const plow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 1.36), darkSteelMat);
      plow.position.set(carLength * 0.5 + 0.62, 0.32, 0);
      plow.rotation.z = -0.32;
      car.add(plow);
      const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.24), steelWheelMat);
      coupler.position.set(carLength * 0.5 + 0.74, 0.44, 0);
      car.add(coupler);

      // Triple glowing headlamps (twin lower + center brow high-beam) + headlight cone
      [-0.44, 0.44].forEach((hz) => {
        const hLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), headlightMat);
        hLamp.position.set(carLength * 0.5 + 0.65, 0.76, hz);
        car.add(hLamp);
      });
      const browLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), headlightMat);
      browLamp.position.set(carLength * 0.5 + 0.45, 2.0, 0);
      car.add(browLamp);

      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.6, 10, 1, true), beamMat);
      beam.rotation.z = Math.PI / 2;
      beam.position.set(carLength * 0.5 + 1.9, 0.58, 0);
      car.add(beam);
    }

    // Rear observation end + red tail beacons & warning stripe (-X)
    if (isTail) {
      [-0.46, 0.46].forEach((tz) => {
        const tLamp = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), tailMat);
        tLamp.position.set(-carLength * 0.5 - 0.03, 0.78, tz);
        car.add(tLamp);
      });
      const rearCoupler = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.22), steelWheelMat);
      rearCoupler.position.set(-carLength * 0.5 - 0.12, 0.42, 0);
      car.add(rearCoupler);
    }

    // Inter-car rubber gangway accordion connector with ribbed bellows
    if (c < totalCars - 1) {
      const bellow = new THREE.Mesh(new THREE.BoxGeometry(carGap + 0.14, 1.32, 1.18), darkSteelMat);
      bellow.position.set(carLength * 0.5 + carGap * 0.5, 1.24, 0);
      car.add(bellow);
      const ribBellow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.34, 1.22), roofMat);
      ribBellow.position.set(carLength * 0.5 + carGap * 0.5, 1.24, 0);
      car.add(ribBellow);
    }

    group.add(car);
  }

  return group;
}

export function createElevatedTrainViaduct(
  textures: ProceduralTextureSet,
  spanWidth: number,
  theme: CityTheme
): THREE.Group {
  const group = new THREE.Group();
  const palette = CITY_THEME_ACCENTS[theme];
  const deckY = 9.4;

  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.stoneRoadMap,
    color: 0x64748b,
    roughness: 0.78,
  });
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.62 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.88 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
  const trimNeonMat = new THREE.MeshStandardMaterial({
    color: palette.neon,
    emissive: palette.neon,
    emissiveIntensity: 0.78,
    roughness: 0.22,
  });

  // Heavy twin concrete piers positioned safely outside track shoulders
  const pierX = spanWidth * 0.34;
  [-pierX, pierX].forEach((px) => {
    const column = new THREE.Mesh(new THREE.BoxGeometry(1.35, deckY, 1.85), concreteMat);
    column.position.set(px, deckY * 0.5, 0);
    column.castShadow = true;
    column.receiveShadow = true;
    group.add(column);

    const hammerCap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.75, 2.25), concreteMat);
    hammerCap.position.set(px, deckY - 0.38, 0);
    group.add(hammerCap);
  });

  // Box-girder elevated railway bridge deck + glowing LED architectural trim strips
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.92, 3.2), girderMat);
  deck.position.set(0, deckY + 0.24, 0);
  deck.castShadow = true;
  group.add(deck);

  [-1.62, 1.62].forEach((pz) => {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.52, 0.16), concreteMat);
    parapet.position.set(0, deckY + 0.92, pz);
    group.add(parapet);

    const neon = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.14, 0.18), trimNeonMat);
    neon.position.set(0, deckY + 0.16, pz);
    group.add(neon);
  });

  // Crosstie sleepers + twin polished steel rails atop viaduct
  const tieCount = Math.floor(spanWidth / 1.15);
  for (let i = 0; i < tieCount; i++) {
    const tx = ((i / Math.max(1, tieCount - 1)) - 0.5) * (spanWidth - 1.2);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.65), sleeperMat);
    tie.position.set(tx, deckY + 0.73, 0);
    group.add(tie);
  }
  [-0.58, 0.58].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(spanWidth, 0.1, 0.09), railMat);
    rail.position.set(0, deckY + 0.81, rz);
    group.add(rail);
  });

  // Overhead electric railway catenary masts & power wire above viaduct deck
  const mastCount = 4;
  for (let m = 0; m < mastCount; m++) {
    const mx = ((m / (mastCount - 1)) - 0.5) * (spanWidth * 0.72);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.6, 0.14), girderMat);
    mast.position.set(mx, deckY + 2.55, -1.52);
    group.add(mast);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.85), girderMat);
    arm.position.set(mx, deckY + 4.1, -0.65);
    group.add(arm);
  }
  const powerLine = new THREE.Mesh(new THREE.BoxGeometry(spanWidth * 0.9, 0.04, 0.04), railMat);
  powerLine.position.set(0, deckY + 3.92, 0);
  group.add(powerLine);

  return group;
}

export function createCityGantryPortal(
  textures: ProceduralTextureSet,
  gateWidth: number,
  theme: CityTheme = 'city'
): THREE.Group {
  const group = new THREE.Group();
  const palette = CITY_THEME_ACCENTS[theme];
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });
  const neonMat = new THREE.MeshStandardMaterial({
    color: palette.neon,
    emissive: palette.neon,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const screenTex = textures.billboardMaps[theme];
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissiveMap: screenTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.38,
    roughness: 0.72,
    metalness: 0.05,
  });

  const halfW = gateWidth * 0.64;
  const height = 5.45;

  // Heavy sidewalk steel arch columns safely outside driving lanes
  [-halfW, halfW].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.7, 1.05), steelMat);
    plinth.position.set(px, 0.35, 0);
    group.add(plinth);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, height, 10), steelMat);
    col.position.set(px, height * 0.5, 0);
    col.castShadow = true;
    group.add(col);
  });

  // Overhead steel highway truss beam sitting cleanly below sign bottom edge
  const beam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 1.0, 0.36, 0.56), steelMat);
  beam.position.set(0, height - 0.1, 0);
  group.add(beam);

  const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 0.8, 0.1, 0.62), neonMat);
  neonStrip.position.set(0, height - 0.32, 0);
  group.add(neonStrip);

  // Suspended 3-aspect glowing overhead lane traffic signals under the crossbeam
  const redSig = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.2 });
  const greenSig = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.3 });
  [-4.2, 4.2].forEach((sx, idx) => {
    const sigBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.05, 0.32), darkMat);
    sigBox.position.set(sx, height - 0.78, 0);
    group.add(sigBox);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), idx === 0 ? greenSig : redSig);
    lamp.position.set(sx, height - (idx === 0 ? 1.04 : 0.54), 0.17);
    group.add(lamp);
  });

  // Center overhead glowing city LED sign board seated cleanly ON TOP of the beam
  const signW = 7.4;
  const signH = 2.45;
  const signY = height + signH * 0.5 + 0.14;
  const signBox = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.3, signH + 0.3, 0.34), steelMat);
  signBox.position.set(0, signY, 0);
  group.add(signBox);

  const signGeo = new THREE.PlaneGeometry(signW, signH);
  const f = new THREE.Mesh(signGeo, screenMat);
  f.position.set(0, signY, 0.19);
  group.add(f);

  const b = new THREE.Mesh(signGeo, screenMat);
  b.position.set(0, signY, -0.19);
  b.rotation.y = Math.PI;
  group.add(b);

  return group;
}

let cachedTrafficLight: {
  poleMat: THREE.MeshStandardMaterial;
  housingMat: THREE.MeshStandardMaterial;
  bulbMats: THREE.MeshStandardMaterial[];
  poleGeo: THREE.BufferGeometry;
  housingGeo: THREE.BufferGeometry;
  bulbGeos: THREE.BufferGeometry[];
} | null = null;
_sharedCacheResetters.push(() => {
  cachedTrafficLight = null;
});

export function createCityTrafficLight(): THREE.Group {
  if (!cachedTrafficLight) {
    const base = new THREE.CylinderGeometry(0.16, 0.22, 0.45, 8);
    base.translate(0, 0.22, 0);
    const mast = new THREE.CylinderGeometry(0.08, 0.11, 4.7, 8);
    mast.translate(0, 2.45, 0);
    const arm = new THREE.BoxGeometry(2.1, 0.11, 0.11);
    arm.translate(0.95, 4.65, 0);

    const box = new THREE.BoxGeometry(0.42, 1.15, 0.32);
    box.translate(1.75, 4.25, 0);
    const pedBox = new THREE.BoxGeometry(0.28, 0.4, 0.26);
    pedBox.translate(0, 2.35, 0.14);

    const specs = [
      { y: 4.58, col: 0xef4444, em: 0.45 },
      { y: 4.25, col: 0xf59e0b, em: 0.45 },
      { y: 3.92, col: 0x22c55e, em: 1.4 },
    ];
    cachedTrafficLight = {
      poleMat: markShared(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.75 })),
      housingMat: markShared(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })),
      bulbMats: specs.map((l) =>
        markShared(new THREE.MeshStandardMaterial({ color: l.col, emissive: l.col, emissiveIntensity: l.em }))
      ),
      poleGeo: mergeStaticGeos([base, mast, arm]),
      housingGeo: mergeStaticGeos([box, pedBox]),
      bulbGeos: specs.map((l) => {
        const f = new THREE.SphereGeometry(0.11, 8, 8);
        f.translate(1.75, l.y, 0.17);
        const b = new THREE.SphereGeometry(0.11, 8, 8);
        b.translate(1.75, l.y, -0.17);
        return mergeStaticGeos([f, b]);
      }),
    };
  }
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(cachedTrafficLight.poleGeo, cachedTrafficLight.poleMat),
    new THREE.Mesh(cachedTrafficLight.housingGeo, cachedTrafficLight.housingMat),
    new THREE.Mesh(cachedTrafficLight.bulbGeos[0], cachedTrafficLight.bulbMats[0]),
    new THREE.Mesh(cachedTrafficLight.bulbGeos[1], cachedTrafficLight.bulbMats[1]),
    new THREE.Mesh(cachedTrafficLight.bulbGeos[2], cachedTrafficLight.bulbMats[2])
  );
  return group;
}

export function createMetroBusStop(
  textures: ProceduralTextureSet,
  theme: CityTheme = 'city'
): THREE.Group {
  const group = new THREE.Group();
  const palette = CITY_THEME_ACCENTS[theme];
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55,
  });
  const adMat = new THREE.MeshStandardMaterial({
    map: textures.billboardMaps[theme],
    emissiveMap: textures.billboardMaps[theme],
    emissive: 0xffffff,
    emissiveIntensity: 0.42,
    roughness: 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.neon,
    emissive: palette.neon,
    emissiveIntensity: 0.85,
  });

  // Concrete shelter pad + slim steel canopy columns
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 4.2), frameMat);
  pad.position.y = 0.06;
  group.add(pad);

  [-1.7, 1.7].forEach((pz) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 2.55, 8), frameMat);
    col.position.set(-0.62, 1.32, pz);
    group.add(col);
  });

  // Curved steel roof + illuminated metro strip
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 4.35), frameMat);
  roof.position.set(0.05, 2.62, 0);
  roof.rotation.z = -0.06;
  group.add(roof);

  const roofGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 4.2), accentMat);
  roofGlow.position.set(0.88, 2.56, 0);
  group.add(roofGlow);

  // Back glass windshield + glowing transit map ad light-box
  const glassBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 2.65), glassMat);
  glassBack.position.set(-0.62, 1.25, -0.45);
  group.add(glassBack);

  const lightBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.1, 1.15), adMat);
  lightBox.position.set(-0.55, 1.28, 1.35);
  group.add(lightBox);

  // Stainless waiting bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 2.2), frameMat);
  bench.position.set(-0.18, 0.56, -0.45);
  group.add(bench);

  return group;
}

export function createCityPlanterTree(
  crownMat: THREE.Material,
  trunkMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.92 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.52, 1.35), stoneMat);
  box.position.y = 0.26;
  group.add(box);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 1.12), soilMat);
  soil.position.y = 0.51;
  group.add(soil);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.9, 8), trunkMat);
  trunk.position.y = 1.42;
  group.add(trunk);

  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.92, 1), crownMat);
  crown.position.y = 2.65;
  crown.castShadow = true;
  group.add(crown);

  return group;
}

export interface ChaserDemonRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  capeGroup: THREE.Group;
  tailGroup: THREE.Group;
  tailSegments: THREE.Group[];
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  emberGroup: THREE.Group;
  fireGroup: THREE.Group;
  mouthGlow: THREE.Sprite;
  throatGlow: THREE.Sprite;
  fireLight: THREE.PointLight;
  fireWaterGlow: THREE.Mesh;
  fireUniforms: {
    uTime: { value: number };
    uIntensity: { value: number };
  };
  fireCoreUniforms: {
    uTime: { value: number };
    uIntensity: { value: number };
  };
  fireFlameSprites: THREE.Sprite[];
  fireSmokeSprites: THREE.Sprite[];
  fireEmberSprites: THREE.Sprite[];
  fireImpactSprites: THREE.Sprite[];
  jawFlameSprites: THREE.Sprite[];
  fireSteamSprites: THREE.Sprite[];
  nostrilSmokeSprites: THREE.Sprite[];
  wingDownwashRing: THREE.Mesh;
  wingDownwashRing2: THREE.Mesh;
  wingAirStreaks: THREE.Sprite[];
  wingSpraySprites: THREE.Sprite[];
}

interface DragonTextureBundle {
  scaleMap: THREE.CanvasTexture;
  scaleBump: THREE.CanvasTexture;
  scaleRough: THREE.CanvasTexture;
  bellyMap: THREE.CanvasTexture;
  bellyBump: THREE.CanvasTexture;
  hornMap: THREE.CanvasTexture;
  hornBump: THREE.CanvasTexture;
  wingMap: THREE.CanvasTexture;
  wingBump: THREE.CanvasTexture;
}

let cachedDragonTextures: DragonTextureBundle | null = null;

function getDragonTextures(): DragonTextureBundle | null {
  if (cachedDragonTextures) return cachedDragonTextures;
  if (typeof document === 'undefined') return null;

  // Deterministic pseudo-random for organic micro-detail without Math.random variance
  const hash2 = (x: number, y: number): number => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  // =========================================================================
  // 1. 512x512 HIGH-RELIEF CRIMSON REPTILE SCALES (albedo + bump + roughness)
  // =========================================================================
  const sSize = 512;
  const scaleCanvas = document.createElement('canvas');
  scaleCanvas.width = sSize;
  scaleCanvas.height = sSize;
  const sCtx = scaleCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = sSize;
  bumpCanvas.height = sSize;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = sSize;
  roughCanvas.height = sSize;
  const rCtx = roughCanvas.getContext('2d')!;

  sCtx.fillStyle = '#4c0507';
  sCtx.fillRect(0, 0, sSize, sSize);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, sSize, sSize);
  rCtx.fillStyle = '#b8b8b8';
  rCtx.fillRect(0, 0, sSize, sSize);

  const cols = 10;
  const rows = 12;
  const cellW = sSize / cols;
  const cellH = sSize / rows;
  for (let r = -1; r <= rows + 1; r++) {
    const offsetX = r % 2 === 0 ? 0 : cellW * 0.5;
    for (let c = -1; c <= cols + 1; c++) {
      const rnd = hash2(c + 13, r + 29);
      const rnd2 = hash2(c * 2.1, r * 1.7);
      const cx = c * cellW + offsetX + (rnd - 0.5) * 2.6;
      const cy = r * cellH + (rnd2 - 0.5) * 2.0;
      const rx = cellW * (0.52 + (rnd - 0.5) * 0.08);
      const ry = cellH * (0.72 + (rnd2 - 0.5) * 0.08);

      // Subtle organic crimson shade variation across scales
      const tint = Math.round((rnd - 0.5) * 26);
      const hiR = Math.min(255, Math.max(195, 244 + tint));
      const midR = Math.min(230, Math.max(155, 198 + tint));
      const darkR = Math.min(165, Math.max(95, 128 + tint));

      // Drop shadow in crevice beneath every overlapping scale tip
      sCtx.fillStyle = 'rgba(46,2,5,0.60)';
      sCtx.beginPath();
      sCtx.moveTo(cx, cy - ry * 0.85 + 3.0);
      sCtx.quadraticCurveTo(cx + rx * 1.03, cy + 2.0, cx, cy + ry * 1.06 + 3.0);
      sCtx.quadraticCurveTo(cx - rx * 1.03, cy + 2.0, cx, cy - ry * 0.85 + 3.0);
      sCtx.fill();

      // Albedo osteoderm scale with sculpted directional sunlight + rich crimson rim
      const g = sCtx.createRadialGradient(cx - rx * 0.14, cy - ry * 0.28, rx * 0.08, cx, cy, ry * 1.05);
      g.addColorStop(0, `rgb(${Math.min(255, hiR + 10)}, 58, 42)`);
      g.addColorStop(0.38, `rgb(${Math.min(242, midR + 12)}, 22, 20)`);
      g.addColorStop(0.80, `rgb(${Math.min(185, darkR + 24)}, 10, 12)`);
      g.addColorStop(1, '#580508');
      sCtx.fillStyle = g;
      sCtx.beginPath();
      sCtx.moveTo(cx, cy - ry);
      sCtx.quadraticCurveTo(cx + rx * 1.02, cy - ry * 0.18, cx, cy + ry);
      sCtx.quadraticCurveTo(cx - rx * 1.02, cy - ry * 0.18, cx, cy - ry);
      sCtx.closePath();
      sCtx.fill();

      // Raised central dragon keel ridge + warm highlight
      sCtx.strokeStyle = 'rgba(255,152,118,0.38)';
      sCtx.lineWidth = 2.0;
      sCtx.beginPath();
      sCtx.moveTo(cx, cy - ry * 0.72);
      sCtx.lineTo(cx, cy + ry * 0.56);
      sCtx.stroke();

      // Crisp specular rim near top edge of each scale
      sCtx.strokeStyle = 'rgba(255,192,158,0.28)';
      sCtx.lineWidth = 1.4;
      sCtx.beginPath();
      sCtx.moveTo(cx - rx * 0.45, cy - ry * 0.35);
      sCtx.quadraticCurveTo(cx, cy - ry * 0.65, cx + rx * 0.45, cy - ry * 0.35);
      sCtx.stroke();

      // High-relief bump map
      const bg = bCtx.createRadialGradient(cx, cy - ry * 0.14, 1, cx, cy, ry * 0.98);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.48, '#d4d4d4');
      bg.addColorStop(0.86, '#646464');
      bg.addColorStop(1, '#1c1c1c');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.moveTo(cx, cy - ry * 0.96);
      bCtx.quadraticCurveTo(cx + rx * 0.96, cy - ry * 0.16, cx, cy + ry * 0.96);
      bCtx.quadraticCurveTo(cx - rx * 0.96, cy - ry * 0.16, cx, cy - ry * 0.96);
      bCtx.closePath();
      bCtx.fill();

      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 2.2;
      bCtx.beginPath();
      bCtx.moveTo(cx, cy - ry * 0.65);
      bCtx.lineTo(cx, cy + ry * 0.55);
      bCtx.stroke();

      // Roughness map: satiny crimson crowns vs matte creases
      const rg = rCtx.createRadialGradient(cx, cy - ry * 0.2, rx * 0.08, cx, cy, ry * 0.95);
      rg.addColorStop(0, '#626262');
      rg.addColorStop(0.55, '#8c8c8c');
      rg.addColorStop(0.92, '#bcbcbc');
      rg.addColorStop(1, '#d4d4d4');
      rCtx.fillStyle = rg;
      rCtx.beginPath();
      rCtx.moveTo(cx, cy - ry * 0.94);
      rCtx.quadraticCurveTo(cx + rx * 0.94, cy - ry * 0.16, cx, cy + ry * 0.94);
      rCtx.quadraticCurveTo(cx - rx * 0.94, cy - ry * 0.16, cx, cy - ry * 0.94);
      rCtx.closePath();
      rCtx.fill();
    }
  }

  // Fine organic leather grain speckle for macro realism
  for (let i = 0; i < 420; i++) {
    const gx = hash2(i, 3.1) * sSize;
    const gy = hash2(i, 7.9) * sSize;
    const gr = 1.0 + hash2(i, 1.3) * 1.4;
    sCtx.fillStyle = i % 2 === 0 ? 'rgba(255,115,82,0.06)' : 'rgba(38,2,4,0.08)';
    sCtx.fillRect(gx, gy, gr, gr);
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    bCtx.fillRect(gx, gy, gr, gr);
  }

  const scaleMap = new THREE.CanvasTexture(scaleCanvas);
  scaleMap.colorSpace = THREE.SRGBColorSpace;
  scaleMap.wrapS = scaleMap.wrapT = THREE.RepeatWrapping;
  scaleMap.repeat.set(1.0, 1.0);
  scaleMap.anisotropy = 4;

  const scaleBump = new THREE.CanvasTexture(bumpCanvas);
  scaleBump.wrapS = scaleBump.wrapT = THREE.RepeatWrapping;
  scaleBump.repeat.set(1.0, 1.0);

  const scaleRough = new THREE.CanvasTexture(roughCanvas);
  scaleRough.wrapS = scaleRough.wrapT = THREE.RepeatWrapping;
  scaleRough.repeat.set(1.0, 1.0);

  // =========================================================================
  // 2. 512x512 V-CRESTED CREAM/TAN BELLY SCUTE ARMOR (albedo + bump)
  // =========================================================================
  const bellyCanvas = document.createElement('canvas');
  bellyCanvas.width = 512;
  bellyCanvas.height = 512;
  const blCtx = bellyCanvas.getContext('2d')!;

  const bBumpCanvas = document.createElement('canvas');
  bBumpCanvas.width = 512;
  bBumpCanvas.height = 512;
  const bbCtx = bBumpCanvas.getContext('2d')!;

  blCtx.fillStyle = '#3b2110';
  blCtx.fillRect(0, 0, 512, 512);
  bbCtx.fillStyle = '#181818';
  bbCtx.fillRect(0, 0, 512, 512);

  const bands = 13;
  const bandH = 512 / bands;
  for (let i = 0; i < bands; i++) {
    const y = i * bandH;
    const jitter = (hash2(i, 9.2) - 0.5) * 8;
    // Left bevelled scute wing
    const gradL = blCtx.createLinearGradient(0, y, 256, y + bandH);
    gradL.addColorStop(0, '#5a321a');
    gradL.addColorStop(0.22, '#c08b5d');
    gradL.addColorStop(0.75, '#f2d3aa');
    gradL.addColorStop(1, '#ddb081');
    blCtx.fillStyle = gradL;
    blCtx.beginPath();
    blCtx.moveTo(8, y + 2);
    blCtx.lineTo(256, y + 14 + jitter * 0.15);
    blCtx.lineTo(256, y + bandH - 1);
    blCtx.lineTo(8, y + bandH - 10);
    blCtx.closePath();
    blCtx.fill();

    // Right bevelled scute wing
    const gradR = blCtx.createLinearGradient(256, y, 512, y + bandH);
    gradR.addColorStop(0, '#d8a677');
    gradR.addColorStop(0.25, '#ebc293');
    gradR.addColorStop(0.76, '#b17b4c');
    gradR.addColorStop(1, '#522c17');
    blCtx.fillStyle = gradR;
    blCtx.beginPath();
    blCtx.moveTo(256, y + 14 + jitter * 0.15);
    blCtx.lineTo(504, y + 2);
    blCtx.lineTo(504, y + bandH - 10);
    blCtx.lineTo(256, y + bandH - 1);
    blCtx.closePath();
    blCtx.fill();

    // Raised scute bump plate
    const bbg = bbCtx.createLinearGradient(0, y, 0, y + bandH);
    bbg.addColorStop(0, '#2a2a2a');
    bbg.addColorStop(0.25, '#e8e8e8');
    bbg.addColorStop(0.75, '#cfcfcf');
    bbg.addColorStop(1, '#1a1a1a');
    bbCtx.fillStyle = bbg;
    bbCtx.beginPath();
    bbCtx.moveTo(10, y + 3);
    bbCtx.lineTo(256, y + 14);
    bbCtx.lineTo(502, y + 3);
    bbCtx.lineTo(502, y + bandH - 9);
    bbCtx.lineTo(256, y + bandH - 1);
    bbCtx.lineTo(10, y + bandH - 9);
    bbCtx.closePath();
    bbCtx.fill();

    // Fine leathery vertical striations across each bone scute
    blCtx.strokeStyle = 'rgba(72,38,16,0.20)';
    blCtx.lineWidth = 1.4;
    for (let sx = 24; sx < 490; sx += 18) {
      const syTop = y + (sx < 256 ? 2 + (sx / 256) * 12 : 14 - ((sx - 256) / 256) * 12);
      blCtx.beginPath();
      blCtx.moveTo(sx, syTop + 2);
      blCtx.lineTo(sx + (hash2(i, sx) - 0.5) * 4, syTop + bandH - 12);
      blCtx.stroke();
    }

    // Center keel shadow groove
    blCtx.strokeStyle = 'rgba(62,31,14,0.58)';
    blCtx.lineWidth = 3.2;
    blCtx.beginPath();
    blCtx.moveTo(256, y + 12);
    blCtx.lineTo(256, y + bandH - 1);
    blCtx.stroke();
  }
  const bellyMap = new THREE.CanvasTexture(bellyCanvas);
  bellyMap.colorSpace = THREE.SRGBColorSpace;
  bellyMap.wrapS = bellyMap.wrapT = THREE.RepeatWrapping;
  bellyMap.repeat.set(1, 1.8);

  const bellyBump = new THREE.CanvasTexture(bBumpCanvas);
  bellyBump.wrapS = bellyBump.wrapT = THREE.RepeatWrapping;
  bellyBump.repeat.set(1, 1.8);

  // =========================================================================
  // 3. 256x256 WEATHERED RINGED DRAGON HORN (albedo + bump)
  // =========================================================================
  const hornCanvas = document.createElement('canvas');
  hornCanvas.width = 256;
  hornCanvas.height = 256;
  const hCtx = hornCanvas.getContext('2d')!;
  const hBumpCanvas = document.createElement('canvas');
  hBumpCanvas.width = 256;
  hBumpCanvas.height = 256;
  const hbCtx = hBumpCanvas.getContext('2d')!;

  const hg = hCtx.createLinearGradient(0, 0, 0, 256);
  hg.addColorStop(0, '#c2a788');
  hg.addColorStop(0.45, '#8c7258');
  hg.addColorStop(0.78, '#4a3b30');
  hg.addColorStop(1, '#1e1714');
  hCtx.fillStyle = hg;
  hCtx.fillRect(0, 0, 256, 256);

  hbCtx.fillStyle = '#808080';
  hbCtx.fillRect(0, 0, 256, 256);

  // Authentic horizontal horn growth ridges + dark grooves
  for (let y = 6; y < 248; y += 11) {
    const alpha = 0.25 + (1 - y / 256) * 0.42;
    hCtx.fillStyle = `rgba(32,22,16,${alpha})`;
    hCtx.fillRect(0, y, 256, 4);
    hCtx.fillStyle = `rgba(225,205,178,${alpha * 0.45})`;
    hCtx.fillRect(0, y + 4, 256, 2.5);

    hbCtx.fillStyle = '#202020';
    hbCtx.fillRect(0, y, 256, 4);
    hbCtx.fillStyle = '#e8e8e8';
    hbCtx.fillRect(0, y + 4, 256, 3.5);
  }
  const hornMap = new THREE.CanvasTexture(hornCanvas);
  hornMap.colorSpace = THREE.SRGBColorSpace;
  hornMap.wrapS = hornMap.wrapT = THREE.RepeatWrapping;

  const hornBump = new THREE.CanvasTexture(hBumpCanvas);
  hornBump.wrapS = hornBump.wrapT = THREE.RepeatWrapping;

  // =========================================================================
  // 4. 512x512 BACKLIT TRANSLUCENT CRIMSON VEINED WING MEMBRANE (albedo + bump)
  // =========================================================================
  const wingCanvas = document.createElement('canvas');
  wingCanvas.width = 512;
  wingCanvas.height = 512;
  const wCtx = wingCanvas.getContext('2d')!;

  const wBumpCanvas = document.createElement('canvas');
  wBumpCanvas.width = 512;
  wBumpCanvas.height = 512;
  const wbCtx = wBumpCanvas.getContext('2d')!;

  const wGrad = wCtx.createRadialGradient(230, 180, 28, 256, 290, 390);
  wGrad.addColorStop(0, '#ff4824');
  wGrad.addColorStop(0.45, '#d81310');
  wGrad.addColorStop(0.82, '#91070a');
  wGrad.addColorStop(1, '#580306');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 512, 512);

  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 512, 512);

  // Translucent backlit cellular mottling
  for (let i = 0; i < 95; i++) {
    const px = hash2(i, 4.1) * 512;
    const py = hash2(i, 8.3) * 512;
    const rad = 18 + hash2(i, 2.7) * 34;
    const blotch = wCtx.createRadialGradient(px, py, 2, px, py, rad);
    blotch.addColorStop(0, i % 3 === 0 ? 'rgba(255,112,52,0.28)' : 'rgba(62,2,5,0.34)');
    blotch.addColorStop(1, 'rgba(0,0,0,0)');
    wCtx.fillStyle = blotch;
    wCtx.beginPath();
    wCtx.arc(px, py, rad, 0, Math.PI * 2);
    wCtx.fill();
  }

  // Rich organic branching vascular veins radiating out like real bat/dragon skin
  for (let v = 0; v < 22; v++) {
    const x0 = 12 + v * 23;
    const c1x = x0 + Math.sin(v * 1.3) * 58;
    const c2x = x0 - Math.cos(v * 1.7) * 52;
    const endX = x0 + Math.sin(v * 2.1) * 70;
    wCtx.strokeStyle = 'rgba(66,2,5,0.68)';
    wCtx.lineWidth = 3.0 + (v % 3) * 1.1;
    wCtx.beginPath();
    wCtx.moveTo(x0, 0);
    wCtx.bezierCurveTo(c1x, 165, c2x, 330, endX, 512);
    wCtx.stroke();

    wbCtx.strokeStyle = '#ececec';
    wbCtx.lineWidth = 3.4;
    wbCtx.beginPath();
    wbCtx.moveTo(x0, 0);
    wbCtx.bezierCurveTo(c1x, 165, c2x, 330, endX, 512);
    wbCtx.stroke();

    // Fine branching secondary capillaries
    for (let b = 0; b < 3; b++) {
      const t = 0.25 + b * 0.26;
      const bx = x0 + (c1x - x0) * t * 1.2;
      const by = t * 512;
      const dir = (v + b) % 2 === 0 ? 1 : -1;
      wCtx.strokeStyle = 'rgba(84,3,7,0.44)';
      wCtx.lineWidth = 1.5;
      wCtx.beginPath();
      wCtx.moveTo(bx, by);
      wCtx.quadraticCurveTo(bx + dir * 28, by + 26, bx + dir * 56, by + 58);
      wCtx.stroke();
    }
  }

  // Subtle curved leathery stretch ripples across wing panels
  for (let h = 1; h <= 9; h++) {
    const hy = h * 50;
    wCtx.strokeStyle = 'rgba(72,2,6,0.28)';
    wCtx.lineWidth = 1.6;
    wCtx.beginPath();
    wCtx.moveTo(0, hy);
    wCtx.quadraticCurveTo(256, hy + (h % 2 === 0 ? 28 : -24), 512, hy + 6);
    wCtx.stroke();

    wbCtx.strokeStyle = '#404040';
    wbCtx.lineWidth = 2.0;
    wbCtx.beginPath();
    wbCtx.moveTo(0, hy);
    wbCtx.quadraticCurveTo(256, hy + (h % 2 === 0 ? 28 : -24), 512, hy + 6);
    wbCtx.stroke();
  }

  const wingMap = new THREE.CanvasTexture(wingCanvas);
  wingMap.colorSpace = THREE.SRGBColorSpace;
  wingMap.anisotropy = 4;

  const wingBump = new THREE.CanvasTexture(wBumpCanvas);

  cachedDragonTextures = {
    scaleMap,
    scaleBump,
    scaleRough,
    bellyMap,
    bellyBump,
    hornMap,
    hornBump,
    wingMap,
    wingBump,
  };
  return cachedDragonTextures;
}

export function createChaserDemonRig(): ChaserDemonRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const tex = getDragonTextures();

  // Physical PBR materials with bump relief + roughness glints + warm reptile clearcoat!
  const scaleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex?.scaleMap ?? null,
    bumpMap: tex?.scaleBump ?? null,
    bumpScale: 0.055,
    roughnessMap: tex?.scaleRough ?? null,
    roughness: 0.68,
    metalness: 0.08,
    clearcoat: 0.24,
    clearcoatRoughness: 0.44,
    emissive: 0x3b0404,
    emissiveIntensity: 0.16,
  });
  if (!tex) {
    scaleMat.color.setHex(0xd41114);
    scaleMat.roughness = 0.4;
  }

  const scaleDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0xd01818,
    map: tex?.scaleMap ?? null,
    bumpMap: tex?.scaleBump ?? null,
    bumpScale: 0.050,
    roughnessMap: tex?.scaleRough ?? null,
    roughness: 0.72,
    metalness: 0.08,
    clearcoat: 0.20,
    clearcoatRoughness: 0.48,
    emissive: 0x260204,
    emissiveIntensity: 0.12,
  });

  const spineMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e080d,
    roughness: 0.32,
    metalness: 0.18,
    clearcoat: 0.42,
    clearcoatRoughness: 0.28,
    emissive: 0x350204,
    emissiveIntensity: 0.14,
  });

  const spineTipMat = new THREE.MeshPhysicalMaterial({
    color: 0xe61c1a,
    roughness: 0.26,
    metalness: 0.16,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
    emissive: 0x4f0404,
    emissiveIntensity: 0.18,
  });

  const bellyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex?.bellyMap ?? null,
    bumpMap: tex?.bellyBump ?? null,
    bumpScale: 0.075,
    roughness: 0.56,
    metalness: 0.04,
    clearcoat: 0.14,
    clearcoatRoughness: 0.55,
  });
  if (!tex) {
    bellyMat.color.setHex(0xdcb185);
  }

  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex?.hornMap ?? null,
    bumpMap: tex?.hornBump ?? null,
    bumpScale: 0.065,
    roughness: 0.44,
    metalness: 0.14,
  });
  if (!tex) {
    hornMat.color.setHex(0x7c6652);
  }

  const clawMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d1714,
    roughness: 0.24,
    metalness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });

  const mouthInsideMat = new THREE.MeshStandardMaterial({
    color: 0x260205,
    roughness: 0.72,
  });

  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    emissive: 0x881337,
    emissiveIntensity: 0.30,
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const fangMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffaf0,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });

  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
  });
  const eyeIrisMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
  });

  const wingMembraneMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: tex?.wingMap ?? null,
    bumpMap: tex?.wingBump ?? null,
    bumpScale: 0.055,
    emissive: 0x8b1010,
    emissiveIntensity: 0.20,
    roughness: 0.54,
    metalness: 0.04,
    clearcoat: 0.18,
    clearcoatRoughness: 0.52,
    side: THREE.DoubleSide,
  });
  if (!tex) {
    wingMembraneMat.color.setHex(0xe01b16);
  }

  // =========================================================================
  // ORGANIC CURVED GEOMETRY HELPERS (Bishop parallel-transport — ZERO twist!)
  // =========================================================================
  const buildTaperedTube = (
    curve: THREE.CatmullRomCurve3,
    segments: number,
    radiusAt: (t: number) => number,
    radialSegs: number,
    mat: THREE.Material,
    opts?: {
      scaleX?: (t: number) => number;
      scaleY?: (t: number) => number;
      uvU?: number;
      uvV?: number;
      capStart?: boolean;
      capEnd?: boolean;
    }
  ): THREE.Mesh => {
    const uvU = opts?.uvU ?? 1;
    const uvV = opts?.uvV ?? 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const pts = curve.getPoints(segments);
    const tangents: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      tangents.push(curve.getTangent(i / segments).normalize());
    }

    // Bishop parallel-transport frame avoids Frenet flips on S-curves
    const normals: THREE.Vector3[] = [];
    const binormals: THREE.Vector3[] = [];
    const ref = Math.abs(tangents[0].z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const n0 = new THREE.Vector3().crossVectors(tangents[0], ref).normalize();
    const b0 = new THREE.Vector3().crossVectors(tangents[0], n0).normalize();
    normals.push(n0);
    binormals.push(b0);

    const rotQ = new THREE.Quaternion();
    for (let i = 1; i <= segments; i++) {
      rotQ.setFromUnitVectors(tangents[i - 1], tangents[i]);
      const ni = normals[i - 1].clone().applyQuaternion(rotQ).normalize();
      const bi = new THREE.Vector3().crossVectors(tangents[i], ni).normalize();
      normals.push(ni);
      binormals.push(bi);
    }

    const rowLen = radialSegs + 1;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = pts[i];
      const baseR = Math.max(0.004, radiusAt(t));
      const sx = opts?.scaleX ? opts.scaleX(t) : 1;
      const sy = opts?.scaleY ? opts.scaleY(t) : 1;
      const n = normals[i];
      const b = binormals[i];
      for (let j = 0; j <= radialSegs; j++) {
        const ang = (j / radialSegs) * Math.PI * 2;
        const ca = Math.cos(ang) * baseR * sx;
        const sa = Math.sin(ang) * baseR * sy;
        positions.push(
          p.x + n.x * ca + b.x * sa,
          p.y + n.y * ca + b.y * sa,
          p.z + n.z * ca + b.z * sa
        );
        uvs.push((j / radialSegs) * uvU, t * uvV);
      }
    }

    // CRITICAL: Bishop basis (n, b, T) is left-handed, so (a, bIdx, c) faces OUTWARD!
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * rowLen + j;
        const bIdx = a + 1;
        const c = (i + 1) * rowLen + j;
        const d = c + 1;
        indices.push(a, bIdx, c, bIdx, d, c);
      }
    }

    if (opts?.capStart !== false) {
      const startCenter = positions.length / 3;
      positions.push(pts[0].x, pts[0].y, pts[0].z);
      uvs.push(0.5, 0);
      for (let j = 0; j < radialSegs; j++) {
        indices.push(startCenter, j + 1, j);
      }
    }
    if (opts?.capEnd !== false) {
      const endCenter = positions.length / 3;
      const pe = pts[segments];
      positions.push(pe.x, pe.y, pe.z);
      uvs.push(0.5, uvV);
      const base = segments * rowLen;
      for (let j = 0; j < radialSegs; j++) {
        indices.push(endCenter, base + j, base + j + 1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Helper: smoothly curved sharp dragon spine/horn/fang/claw blade
  const addCurvedBlade = (
    parent: THREE.Object3D,
    pts: THREE.Vector3[],
    rBase: number,
    rTip: number,
    mat: THREE.Material,
    segs = 8,
    radial = 7,
    flattenX = 1.0
  ): THREE.Mesh => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const mesh = buildTaperedTube(
      curve,
      segs,
      (t) => THREE.MathUtils.lerp(rBase, rTip, Math.pow(t, 0.85)),
      radial,
      mat,
      { scaleX: () => flattenX, uvU: 1, uvV: 1 }
    );
    parent.add(mesh);
    return mesh;
  };

  // Helper: razor-sharp swept curved dorsal dragon spine blade
  const addDorsalSpine = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    tiltBack = 0.72,
    tiltZ = 0,
    bright = false
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.x = tiltBack;
    g.rotation.z = tiltZ;
    addCurvedBlade(
      g,
      [
        new THREE.Vector3(0, -height * 0.14, 0),
        new THREE.Vector3(0, height * 0.42, height * 0.08),
        new THREE.Vector3(0, height * 0.92, height * 0.34),
      ],
      radius,
      0.008,
      bright ? spineTipMat : spineMat,
      6,
      6,
      0.56
    );
    parent.add(g);
  };

  // Helper: place a curved tapered tube connecting a simple 2-point span cleanly
  const addTaperedSpan = (
    parent: THREE.Object3D,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    rTop: number,
    rBot: number,
    mat: THREE.Material,
    radialSegs = 9
  ): THREE.Mesh => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, Math.max(0.01, len), radialSegs),
      mat
    );
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Helper: sculpted V-ridge cream belly plate ribbon wrapping seamlessly along a spine curve
  const buildBellyRibbon = (
    curve: THREE.CatmullRomCurve3,
    segments: number,
    widthAt: (t: number) => number,
    thickAt: (t: number) => number,
    offsetZAt: (t: number) => number,
    uvV = 1.6
  ): THREE.Mesh => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const pts = curve.getPoints(segments);
    // 5 cross-section points across front width forming a crisp beveled V-keel ridge!
    const prof = [
      { u: 0.0, px: -1.0, pz: 0.25 },
      { u: 0.26, px: -0.52, pz: -0.55 },
      { u: 0.5, px: 0.0, pz: -1.0 },
      { u: 0.74, px: 0.52, pz: -0.55 },
      { u: 1.0, px: 1.0, pz: 0.25 },
    ];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = pts[i];
      const w = widthAt(t);
      const th = thickAt(t);
      const oz = offsetZAt(t);
      for (const s of prof) {
        positions.push(p.x + s.px * w, p.y, p.z + oz + s.pz * th);
        uvs.push(s.u, t * uvV);
      }
    }
    // CRITICAL: Front-facing winding toward -Z so cream V-keel armor shows proudly on chest & neck!
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < prof.length - 1; j++) {
        const a = i * prof.length + j;
        const b = a + 1;
        const c = (i + 1) * prof.length + j;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, bellyMat);
    mesh.castShadow = true;
    return mesh;
  };

  // Empty capeGroup kept for Rig interface compatibility (back spines stay 100% unobstructed!)
  const capeGroup = new THREE.Group();
  bodyGroup.add(capeGroup);

  // =========================================================================
  // 1. CONTINUOUS ORGANIC MUSCULAR TORSO + S-NECK (ZERO cylinder seam rings!)
  // =========================================================================
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.90, 0.58),  // pelvis/tail root
    new THREE.Vector3(0, 1.16, 0.20),  // muscular waist
    new THREE.Vector3(0, 1.48, -0.18), // deep barrel chest
    new THREE.Vector3(0, 1.76, -0.36), // neck base
    new THREE.Vector3(0, 2.08, -0.46), // sweeping S-neck mid
    new THREE.Vector3(0, 2.38, -0.44), // graceful neck arch
    new THREE.Vector3(0, 2.62, -0.60), // skull base
  ]);

  const torsoNeckMesh = buildTaperedTube(
    spineCurve,
    26,
    (t) => {
      if (t < 0.18) return THREE.MathUtils.lerp(0.37, 0.44, t / 0.18);
      if (t < 0.42) return THREE.MathUtils.lerp(0.44, 0.54, (t - 0.18) / 0.24);
      if (t < 0.62) return THREE.MathUtils.lerp(0.54, 0.34, (t - 0.42) / 0.20);
      return THREE.MathUtils.lerp(0.34, 0.23, (t - 0.62) / 0.38);
    },
    18,
    scaleMat,
    {
      scaleX: (t) => (t > 0.2 && t < 0.5 ? 1.06 : 0.96),
      scaleY: (t) => (t > 0.15 && t < 0.48 ? 1.16 : 1.0),
      uvU: 1.5,
      uvV: 2.2,
    }
  );
  bodyGroup.add(torsoNeckMesh);

  // Continuous sculpted V-KEEL cream/tan armored belly + throat plate ribbon!
  const bellyRibbon = buildBellyRibbon(
    spineCurve,
    24,
    (t) => {
      if (t < 0.18) return THREE.MathUtils.lerp(0.18, 0.25, t / 0.18);
      if (t < 0.44) return THREE.MathUtils.lerp(0.25, 0.36, (t - 0.18) / 0.26);
      if (t < 0.68) return THREE.MathUtils.lerp(0.36, 0.23, (t - 0.44) / 0.24);
      return THREE.MathUtils.lerp(0.23, 0.16, (t - 0.68) / 0.32);
    },
    (t) => (t > 0.2 && t < 0.5 ? 0.22 : 0.15),
    (t) => {
      if (t < 0.2) return -0.34;
      if (t < 0.45) return -0.47;
      if (t < 0.68) return -0.32;
      return -0.20;
    },
    2.4
  );
  bodyGroup.add(bellyRibbon);

  // Sculpted pectoral & shoulder muscle caps blending organically into wings/forelegs
  for (const side of [-1, 1]) {
    addCurvedBlade(
      bodyGroup,
      [
        new THREE.Vector3(side * 0.20, 1.50, -0.30),
        new THREE.Vector3(side * 0.46, 1.54, -0.26),
        new THREE.Vector3(side * 0.68, 1.48, -0.22),
      ],
      0.30,
      0.19,
      scaleMat,
      8,
      11,
      1.0
    );
    // Double curved shoulder bone spur spikes (exact front reference silhouette!)
    addDorsalSpine(bodyGroup, side * 0.56, 1.78, -0.14, 0.068, 0.32, 0.85, -side * 0.52, true);
    addDorsalSpine(bodyGroup, side * 0.70, 1.66, -0.04, 0.052, 0.24, 0.96, -side * 0.68, false);
  }

  // Dense tiered razor-sharp crimson dorsal spine ridge running continuously from pelvis -> neck!
  const numSpines = 12;
  for (let i = 0; i < numSpines; i++) {
    const t = 0.06 + (i / (numSpines - 1)) * 0.88;
    const sp = spineCurve.getPoint(t);
    const radiusBack = t < 0.48 ? 0.46 : THREE.MathUtils.lerp(0.46, 0.22, (t - 0.48) / 0.46);
    const spineH = t < 0.2 ? 0.34 : t < 0.55 ? 0.48 : 0.34;
    addDorsalSpine(bodyGroup, 0, sp.y + 0.05, sp.z + radiusBack * 0.88, 0.11 - t * 0.025, spineH, 1.02, 0, true);
    // Flanking lateral dragon armor crests for dramatic layered width from behind!
    if (i > 0 && i < numSpines - 1) {
      for (const side of [-1, 1]) {
        addDorsalSpine(
          bodyGroup,
          side * (t < 0.5 ? 0.21 : 0.15),
          sp.y - 0.02,
          sp.z + radiusBack * 0.62,
          0.065 - t * 0.014,
          spineH * 0.58,
          1.12,
          -side * 0.60,
          false
        );
      }
    }
  }

  // =========================================================================
  // 2. HYPER-DETAILED SCULPTED FIERCE RED DRAGON HEAD
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.66, -0.60);
  bodyGroup.add(headGroup);

  // Seamless curved skull -> armored snout bridge -> flared nostril tip
  const snoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.06, 0.18),
    new THREE.Vector3(0, 0.05, -0.06),
    new THREE.Vector3(0, 0.02, -0.46),
    new THREE.Vector3(0, 0.00, -0.84),
  ]);
  const headShell = buildTaperedTube(
    snoutCurve,
    14,
    (t) => {
      if (t < 0.3) return THREE.MathUtils.lerp(0.28, 0.31, t / 0.3);
      if (t < 0.82) return THREE.MathUtils.lerp(0.31, 0.15, (t - 0.3) / 0.52);
      return THREE.MathUtils.lerp(0.15, 0.16, (t - 0.82) / 0.18);
    },
    14,
    scaleMat,
    {
      scaleX: (t) => (t > 0.3 ? 0.96 : 1.06),
      scaleY: (t) => (t > 0.35 ? 0.68 : 0.88),
      uvU: 1.0,
      uvV: 1.2,
    }
  );
  headGroup.add(headShell);

  // Sculpted flaring dragon nostrils + tiny curved nasal horn crest
  addCurvedBlade(
    headGroup,
    [
      new THREE.Vector3(0, 0.08, -0.74),
      new THREE.Vector3(0, 0.17, -0.70),
      new THREE.Vector3(0, 0.23, -0.62),
    ],
    0.044,
    0.008,
    spineTipMat,
    6,
    6,
    0.58
  );
  for (const side of [-1, 1]) {
    const nostrilRim = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 7), scaleDarkMat);
    nostrilRim.scale.set(0.85, 0.72, 1.32);
    nostrilRim.position.set(side * 0.095, 0.05, -0.79);
    headGroup.add(nostrilRim);

    const nostrilHole = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), mouthInsideMat);
    nostrilHole.position.set(side * 0.105, 0.048, -0.845);
    headGroup.add(nostrilHole);
  }

  // Crown dorsal spikes continuing cleanly up the back of the skull
  addDorsalSpine(headGroup, 0, 0.32, 0.20, 0.078, 0.36, 0.86, 0, true);
  addDorsalSpine(headGroup, 0, 0.26, -0.02, 0.065, 0.28, 0.96, 0, true);
  addDorsalSpine(headGroup, 0, 0.18, -0.22, 0.048, 0.18, 1.08, 0, false);

  // Iconic curved starburst cheek frill horns + curved dark-ringed bull horns!
  for (const side of [-1, 1]) {
    // 3 bold swept-back curved crimson cheek frill blades per side (matches back & front photos!)
    addCurvedBlade(
      headGroup,
      [
        new THREE.Vector3(side * 0.20, 0.14, 0.12),
        new THREE.Vector3(side * 0.46, 0.26, 0.38),
        new THREE.Vector3(side * 0.68, 0.38, 0.66),
      ],
      0.118,
      0.012,
      spineTipMat,
      9,
      8,
      0.66
    );
    addCurvedBlade(
      headGroup,
      [
        new THREE.Vector3(side * 0.22, 0.01, 0.14),
        new THREE.Vector3(side * 0.50, -0.01, 0.34),
        new THREE.Vector3(side * 0.72, -0.05, 0.56),
      ],
      0.108,
      0.012,
      spineTipMat,
      9,
      8,
      0.66
    );
    addCurvedBlade(
      headGroup,
      [
        new THREE.Vector3(side * 0.20, -0.11, 0.10),
        new THREE.Vector3(side * 0.42, -0.20, 0.28),
        new THREE.Vector3(side * 0.62, -0.32, 0.46),
      ],
      0.088,
      0.012,
      spineMat,
      8,
      7,
      0.66
    );

    // Sweeping weathered bone-to-obsidian curved main horn (seamless CatmullRomCurve3 + real growth rings!)
    addCurvedBlade(
      headGroup,
      [
        new THREE.Vector3(side * 0.18, 0.22, 0.08),
        new THREE.Vector3(side * 0.38, 0.36, 0.28),
        new THREE.Vector3(side * 0.56, 0.58, 0.52),
        new THREE.Vector3(side * 0.68, 0.90, 0.72),
      ],
      0.098,
      0.008,
      hornMat,
      14,
      10
    );
    // Secondary sharp curved horn tine
    addCurvedBlade(
      headGroup,
      [
        new THREE.Vector3(side * 0.34, 0.34, 0.24),
        new THREE.Vector3(side * 0.42, 0.52, 0.40),
        new THREE.Vector3(side * 0.46, 0.68, 0.54),
      ],
      0.040,
      0.008,
      hornMat,
      8,
      7
    );

    // Fierce swept crimson brow crest framing glowing amber-yellow vertical-slit eye
    addCurvedBlade(
      headGroup,
      [
        new THREE.Vector3(side * 0.10, 0.14, -0.44),
        new THREE.Vector3(side * 0.24, 0.18, -0.26),
        new THREE.Vector3(side * 0.30, 0.22, -0.02),
      ],
      0.068,
      0.018,
      scaleDarkMat,
      7,
      7,
      0.72
    );

    // Recessed dark socket + blazing amber iris + yellow vertical slit pupil
    const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.086, 10, 8), mouthInsideMat);
    eyeSocket.position.set(side * 0.195, 0.082, -0.27);
    headGroup.add(eyeSocket);

    const eyeIris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 9, 8), eyeIrisMat);
    eyeIris.position.set(side * 0.226, 0.082, -0.312);
    headGroup.add(eyeIris);

    const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), eyeGlowMat);
    eyeCore.position.set(side * 0.244, 0.082, -0.335);
    headGroup.add(eyeCore);

    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.082, 0.016), clawMat);
    slit.position.set(side * 0.262, 0.082, -0.352);
    headGroup.add(slit);
  }

  // Recessed rounded dark upper palate (never pokes flat box edge past curved snout!)
  const upperPalate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.58, 10), mouthInsideMat);
  upperPalate.rotation.x = Math.PI / 2;
  upperPalate.scale.set(0.95, 1.0, 0.34);
  upperPalate.position.set(0, -0.055, -0.44);
  headGroup.add(upperPalate);

  for (let i = 0; i < 5; i++) {
    const zPos = -0.26 - i * 0.135;
    const isCanine = i === 4 || i === 2;
    for (const side of [-1, 1]) {
      const fLen = i === 4 ? 0.19 : i === 2 ? 0.14 : 0.095;
      addCurvedBlade(
        headGroup,
        [
          new THREE.Vector3(side * (0.145 - i * 0.01), -0.075, zPos),
          new THREE.Vector3(side * (0.140 - i * 0.01), -0.075 - fLen * 0.55, zPos + 0.012),
          new THREE.Vector3(side * (0.135 - i * 0.01), -0.075 - fLen, zPos + 0.028),
        ],
        isCanine ? 0.032 : 0.021,
        0.004,
        fangMat,
        5,
        6
      );
    }
  }

  // Articulated curved lower roaring jaw (negative rotation.x opens DOWNWARD!)
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.10, -0.08);
  headGroup.add(jawGroup);

  const jawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, 0.02),
    new THREE.Vector3(0, -0.04, -0.34),
    new THREE.Vector3(0, -0.03, -0.70),
  ]);
  const lowerJaw = buildTaperedTube(
    jawCurve,
    10,
    (t) => THREE.MathUtils.lerp(0.185, 0.10, t),
    10,
    scaleMat,
    { scaleX: () => 0.98, scaleY: () => 0.52 }
  );
  jawGroup.add(lowerJaw);

  for (const side of [-1, 1]) {
    addCurvedBlade(
      jawGroup,
      [
        new THREE.Vector3(side * 0.15, 0.02, -0.02),
        new THREE.Vector3(side * 0.13, 0.00, -0.34),
        new THREE.Vector3(side * 0.08, 0.00, -0.68),
      ],
      0.068,
      0.036,
      scaleDarkMat,
      7,
      7
    );
  }

  const lowerMouth = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.05, 0.56), mouthInsideMat);
  lowerMouth.position.set(0, 0.015, -0.35);
  jawGroup.add(lowerMouth);

  // Glossy curved muscular red dragon tongue arching out while roaring!
  addCurvedBlade(
    jawGroup,
    [
      new THREE.Vector3(0, 0.03, -0.12),
      new THREE.Vector3(0, 0.08, -0.34),
      new THREE.Vector3(0, 0.09, -0.56),
      new THREE.Vector3(0, 0.05, -0.68),
    ],
    0.088,
    0.016,
    tongueMat,
    10,
    8,
    0.92
  );

  // Curved chin beard spikes along underside of roaring jaw
  for (let c = 0; c < 4; c++) {
    const zBase = -0.18 - c * 0.15;
    addCurvedBlade(
      jawGroup,
      [
        new THREE.Vector3(0, -0.06, zBase),
        new THREE.Vector3(0, -0.16 + c * 0.015, zBase + 0.08),
        new THREE.Vector3(0, -0.25 + c * 0.02, zBase + 0.17),
      ],
      0.044 - c * 0.006,
      0.006,
      spineTipMat,
      5,
      5,
      0.62
    );
  }

  for (let i = 0; i < 4; i++) {
    const zPos = -0.24 - i * 0.14;
    const isCanine = i === 3;
    for (const side of [-1, 1]) {
      const fLen = isCanine ? 0.16 : 0.095;
      addCurvedBlade(
        jawGroup,
        [
          new THREE.Vector3(side * (0.125 - i * 0.01), 0.02, zPos),
          new THREE.Vector3(side * (0.12 - i * 0.01), 0.02 + fLen, zPos - 0.015),
        ],
        isCanine ? 0.030 : 0.020,
        0.004,
        fangMat,
        4,
        5
      );
    }
  }

  // =========================================================================
  // 3. ENORMOUS SCULPTED M-ARCH DRAGON WINGS (seamlessly anchored inside back!)
  // =========================================================================
  const buildDragonWing = (side: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();
    // Anchor pivot deep inside the dragon's muscular upper-back shoulder ridge
    // so the wing root stays 100% locked inside the torso across every flap angle!
    wing.position.set(side * 0.20, 1.64, -0.02);

    // Subtle organic scapular muscle socket on bodyGroup wrapping the wing root cleanly
    addCurvedBlade(
      bodyGroup,
      [
        new THREE.Vector3(side * 0.08, 1.66, -0.10),
        new THREE.Vector3(side * 0.24, 1.64, -0.02),
        new THREE.Vector3(side * 0.40, 1.56, 0.04),
      ],
      0.24,
      0.16,
      scaleMat,
      10,
      10,
      0.95
    );

    // All wing bones & membrane share ONE centered plane (z ≈ 0) so the bone arm
    // never floats behind the back or detaches/pops through the membrane during flaps.
    const pRoot = new THREE.Vector3(side * -0.12, 0.04, 0.0);
    const pElbow = new THREE.Vector3(side * 0.90, 0.16, 0.02);
    const pWrist = new THREE.Vector3(side * 1.68, 1.70, 0.02);
    const pTip1 = new THREE.Vector3(side * 2.84, 0.80, 0.02);
    const pTip2 = new THREE.Vector3(side * 2.58, -0.52, 0.02);
    const pTip3 = new THREE.Vector3(side * 1.76, -0.88, 0.02);
    const pTip4 = new THREE.Vector3(side * 0.92, -0.78, 0.02);
    // Keep inner flank tucked close to the pivot so rotating ±flap never pokes out
    // the opposite side of the waist or leaves a gap on the near side!
    const pFlank = new THREE.Vector3(side * -0.10, -0.38, 0.0);

    // Continuous seamless muscular wing arm embedded right along the leading edge of the sail
    addCurvedBlade(
      wing,
      [
        new THREE.Vector3(side * -0.14, -0.02, -0.02),
        new THREE.Vector3(side * 0.38, 0.06, 0.01),
        pElbow,
        new THREE.Vector3(side * 1.28, 0.90, 0.02),
        pWrist,
      ],
      0.175,
      0.10,
      scaleMat,
      18,
      11
    );

    // Curved arching wing finger bones ribbing cleanly through both front & back of the sail
    const f1Mid = new THREE.Vector3(side * 2.34, 1.38, 0.02);
    const f2Mid = new THREE.Vector3(side * 2.30, 0.58, 0.02);
    const f3Mid = new THREE.Vector3(side * 1.86, 0.28, 0.02);
    const f4Mid = new THREE.Vector3(side * 1.32, 0.28, 0.02);

    const fingerSpecs = [
      { mid: f1Mid, tip: pTip1, rB: 0.082, rT: 0.036 },
      { mid: f2Mid, tip: pTip2, rB: 0.064, rT: 0.028 },
      { mid: f3Mid, tip: pTip3, rB: 0.056, rT: 0.024 },
      { mid: f4Mid, tip: pTip4, rB: 0.050, rT: 0.020 },
    ];
    for (const f of fingerSpecs) {
      addCurvedBlade(wing, [pWrist, f.mid, f.tip], f.rB, f.rT, scaleMat, 9, 8);
      // Curved obsidian talon hooking smoothly downward from every wingtip
      addCurvedBlade(
        wing,
        [
          f.tip,
          f.tip.clone().add(new THREE.Vector3(side * 0.08, -0.12, 0.0)),
          f.tip.clone().add(new THREE.Vector3(side * 0.04, -0.26, -0.02)),
        ],
        0.038,
        0.005,
        clawMat,
        6,
        6
      );
    }

    // Subtle scaly elbow bone spur seamlessly integrated at the elbow bend
    addDorsalSpine(wing, pElbow.x, pElbow.y - 0.06, pElbow.z + 0.04, 0.046, 0.18, 1.4, -side * 0.65, false);

    // Sleek hooked wing-wrist thumb claw crowning the arch crest
    addCurvedBlade(
      wing,
      [
        pWrist.clone().add(new THREE.Vector3(0, 0.04, 0.0)),
        pWrist.clone().add(new THREE.Vector3(side * 0.12, 0.18, -0.02)),
        pWrist.clone().add(new THREE.Vector3(side * 0.28, 0.18, -0.06)),
        pWrist.clone().add(new THREE.Vector3(side * 0.30, 0.04, -0.10)),
      ],
      0.062,
      0.006,
      hornMat,
      9,
      7
    );

    // Scalloped translucent crimson veined membrane centered on the bone plane (zero swallowing!)
    const memShape = new THREE.Shape();
    memShape.moveTo(pRoot.x, pRoot.y);
    memShape.quadraticCurveTo(side * 0.42, 0.04, pElbow.x, pElbow.y);
    memShape.quadraticCurveTo(side * 1.28, 0.90, pWrist.x, pWrist.y);
    memShape.quadraticCurveTo(f1Mid.x, f1Mid.y, pTip1.x, pTip1.y);
    memShape.quadraticCurveTo(side * 2.30, 0.16, pTip2.x, pTip2.y);
    memShape.quadraticCurveTo(side * 1.92, -0.32, pTip3.x, pTip3.y);
    memShape.quadraticCurveTo(side * 1.24, -0.40, pTip4.x, pTip4.y);
    memShape.quadraticCurveTo(side * 0.44, -0.38, pFlank.x, pFlank.y);
    memShape.closePath();

    const memGeo = new THREE.ShapeGeometry(memShape, 16);
    const posAttr = memGeo.attributes.position;
    const uvAttr = memGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const vx = Math.abs(px) / 2.85;
      const vy = (py + 1.0) / 2.8;
      uvAttr.setXY(i, Math.min(1, Math.max(0, vx)), Math.min(1, Math.max(0, vy)));
      // Subtle centered camber (<= 0.025m) so every bone stays cleanly visible on both sides!
      const billow = (Math.sin(Math.min(1, vx) * Math.PI) - 0.5) * 0.04;
      posAttr.setZ(i, billow);
    }
    posAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
    memGeo.computeVertexNormals();

    const memMesh = new THREE.Mesh(memGeo, wingMembraneMat);
    memMesh.position.set(0, 0, 0.02);
    memMesh.castShadow = true;
    wing.add(memMesh);

    return wing;
  };

  const leftWing = buildDragonWing(-1);
  const rightWing = buildDragonWing(1);
  bodyGroup.add(leftWing, rightWing);

  // =========================================================================
  // 4. SEAMLESS S-CURVING 7-SEGMENT TAPERING RED DRAGON TAIL
  // =========================================================================
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.90, 0.58);
  bodyGroup.add(tailGroup);

  const tailSegments: THREE.Group[] = [];
  let parentTail: THREE.Object3D = tailGroup;
  const tailConfigs = [
    { len: 0.58, rTop: 0.29, rBot: 0.365, rotX: 0.24, rotY: 0.08, spineH: 0.38 },
    { len: 0.56, rTop: 0.23, rBot: 0.29, rotX: 0.14, rotY: 0.14, spineH: 0.33 },
    { len: 0.54, rTop: 0.18, rBot: 0.23, rotX: 0.00, rotY: 0.18, spineH: 0.28 },
    { len: 0.52, rTop: 0.135, rBot: 0.18, rotX: -0.10, rotY: 0.14, spineH: 0.23 },
    { len: 0.50, rTop: 0.095, rBot: 0.135, rotX: -0.18, rotY: 0.06, spineH: 0.18 },
    { len: 0.48, rTop: 0.056, rBot: 0.095, rotX: -0.22, rotY: -0.08, spineH: 0.14 },
    { len: 0.50, rTop: 0.008, rBot: 0.056, rotX: -0.20, rotY: -0.16, spineH: 0.10 },
  ];

  tailConfigs.forEach((cfg, idx) => {
    const segGroup = new THREE.Group();
    segGroup.position.set(0, 0, idx === 0 ? 0 : tailConfigs[idx - 1].len * 0.86);
    segGroup.rotation.set(cfg.rotX, cfg.rotY, 0);

    // Unified crimson dragon scales across every tail segment (zero zebra striping!)
    const joint = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.rBot * 0.99, 12, 10),
      scaleMat
    );
    segGroup.add(joint);

    const segMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(cfg.rTop, cfg.rBot, cfg.len * 1.06, 12),
      scaleMat
    );
    segMesh.rotation.x = Math.PI / 2;
    segMesh.position.set(0, 0, cfg.len * 0.48);
    segMesh.castShadow = true;
    segGroup.add(segMesh);

    if (idx < 6) {
      const under = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.rTop * 0.65, cfg.rBot * 0.68, cfg.len * 0.96, 8),
        bellyMat
      );
      under.rotation.x = Math.PI / 2;
      under.scale.set(0.92, 1.0, 0.52);
      under.position.set(0, -cfg.rBot * 0.60, cfg.len * 0.48);
      segGroup.add(under);
    }

    // Double curved crimson dorsal spine ridge along every segment
    addDorsalSpine(segGroup, 0, cfg.rBot * 0.92 + cfg.spineH * 0.28, cfg.len * 0.26, cfg.rBot * 0.30, cfg.spineH, 1.04, 0, true);
    if (idx < 6) {
      addDorsalSpine(segGroup, 0, cfg.rTop * 0.92 + cfg.spineH * 0.25, cfg.len * 0.72, cfg.rTop * 0.28, cfg.spineH * 0.88, 1.06, 0, true);
    }

    parentTail.add(segGroup);
    tailSegments.push(segGroup);
    parentTail = segGroup;
  });

  // =========================================================================
  // 5. POWERFUL CURVED CLAWED FORELEGS (4 curved dark talons each!)
  // =========================================================================
  const buildDragonForeleg = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.58, 1.46, -0.30);

    const p0 = new THREE.Vector3(0, 0, 0);
    const p1 = new THREE.Vector3(side * 0.14, -0.44, 0.08);
    const p2 = new THREE.Vector3(side * 0.06, -0.78, -0.40);

    addCurvedBlade(arm, [p0, new THREE.Vector3(side * 0.12, -0.22, 0.02), p1, p2], 0.215, 0.138, scaleMat, 12, 11);
    // Sharp curved forearm elbow spur
    addDorsalSpine(arm, p1.x + side * 0.12, p1.y + 0.04, p1.z + 0.14, 0.052, 0.24, 1.25, -side * 0.4, true);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.165, 11, 9), scaleMat);
    hand.scale.set(1.24, 0.72, 1.26);
    hand.position.copy(p2);
    arm.add(hand);

    for (let c = 0; c < 4; c++) {
      const ang = -0.64 + (c / 3) * 1.28;
      const toeStart = p2.clone().add(new THREE.Vector3(Math.sin(ang) * 0.15, -0.04, -Math.cos(ang) * 0.12));
      const toeMid = toeStart.clone().add(new THREE.Vector3(Math.sin(ang) * 0.14, -0.06, -Math.cos(ang) * 0.16));
      const clawEnd = toeMid.clone().add(new THREE.Vector3(Math.sin(ang) * 0.06, -0.20, -Math.cos(ang) * 0.10));
      addTaperedSpan(arm, toeStart, toeMid, 0.040, 0.056, scaleDarkMat, 7);
      addCurvedBlade(arm, [toeMid, toeMid.clone().lerp(clawEnd, 0.5).add(new THREE.Vector3(0, 0.02, -0.03)), clawEnd], 0.042, 0.005, clawMat, 6, 6);
    }

    return arm;
  };

  const leftArm = buildDragonForeleg(-1);
  const rightArm = buildDragonForeleg(1);
  bodyGroup.add(leftArm, rightArm);

  // =========================================================================
  // 6. POWERFUL CURVED HIND LEGS (muscular bent thighs, hocks, 4 curved talons!)
  // =========================================================================
  const buildDragonHindLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.40, 0.94, 0.46);

    const p0 = new THREE.Vector3(0, 0, 0);
    const pKnee = new THREE.Vector3(side * 0.16, -0.34, -0.22);
    const pAnkle = new THREE.Vector3(side * 0.12, -0.66, 0.14);
    const pFoot = new THREE.Vector3(side * 0.10, -0.92, -0.12);

    const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), scaleMat);
    thigh.scale.set(0.84, 1.24, 1.16);
    thigh.position.set(side * 0.08, -0.16, -0.08);
    thigh.castShadow = true;
    leg.add(thigh);

    addCurvedBlade(leg, [p0, pKnee, pAnkle, pFoot], 0.225, 0.115, scaleMat, 14, 10);
    addDorsalSpine(leg, pAnkle.x + side * 0.06, pAnkle.y + 0.06, pAnkle.z + 0.14, 0.045, 0.18, 1.28, -side * 0.35, false);

    const footPad = new THREE.Mesh(new THREE.SphereGeometry(0.155, 10, 8), scaleMat);
    footPad.scale.set(1.26, 0.66, 1.28);
    footPad.position.copy(pFoot);
    leg.add(footPad);

    for (let c = 0; c < 4; c++) {
      const ang = -0.64 + (c / 3) * 1.28;
      const toeStart = pFoot.clone().add(new THREE.Vector3(Math.sin(ang) * 0.14, -0.04, -Math.cos(ang) * 0.10));
      const toeMid = toeStart.clone().add(new THREE.Vector3(Math.sin(ang) * 0.13, -0.04, -Math.cos(ang) * 0.16));
      const clawEnd = toeMid.clone().add(new THREE.Vector3(Math.sin(ang) * 0.05, -0.18, -Math.cos(ang) * 0.10));
      addTaperedSpan(leg, toeStart, toeMid, 0.040, 0.056, scaleDarkMat, 7);
      addCurvedBlade(leg, [toeMid, toeMid.clone().lerp(clawEnd, 0.5).add(new THREE.Vector3(0, 0.02, -0.03)), clawEnd], 0.042, 0.005, clawMat, 6, 6);
    }

    return leg;
  };

  const leftLeg = buildDragonHindLeg(-1);
  const rightLeg = buildDragonHindLeg(1);
  root.add(leftLeg, rightLeg);

  // Subtle floating fiery embers orbiting the red dragon in flight
  const emberGroup = new THREE.Group();
  emberGroup.position.set(0, 1.95, 0);
  root.add(emberGroup);
  const emberGlowMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
  const emberPositions: Array<[number, number, number, number]> = [
    [1.76, 0.74, -0.35, 0.056],
    [-1.78, 0.46, 0.42, 0.052],
    [1.04, 1.28, 1.05, 0.048],
    [-1.10, -0.12, -0.82, 0.046],
  ];
  for (const [ex, ey, ez, er] of emberPositions) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(er, 6, 5), emberGlowMat);
    orb.position.set(ex, ey, ez);
    emberGroup.add(orb);
  }

  // =========================================================================
  // 7. REALISTIC VOLUMETRIC GLSL TURBULENT DRAGON FIRE BREATH + SMOKE SPRITES
  // =========================================================================
  const createFeatheryPuffTexture = (mode: 'flame' | 'smoke' | 'glow'): THREE.CanvasTexture | null => {
    if (typeof document === 'undefined') return null;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    if (mode === 'glow') {
      const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
      g.addColorStop(0.0, 'rgba(255, 255, 248, 1.0)');
      g.addColorStop(0.18, 'rgba(255, 236, 150, 0.96)');
      g.addColorStop(0.42, 'rgba(255, 148, 28, 0.65)');
      g.addColorStop(0.72, 'rgba(225, 48, 6, 0.24)');
      g.addColorStop(1.0, 'rgba(160, 12, 0, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    } else if (mode === 'flame') {
      // Multi-layered ragged licking flame plume with dark internal curl pockets & bright fiery filaments!
      const lobes = [
        [128, 144, 66, 0.98],
        [96, 126, 48, 0.80],
        [160, 124, 48, 0.78],
        [128, 88, 46, 0.74],
        [108, 66, 30, 0.56],
        [148, 70, 28, 0.52],
        [82, 102, 30, 0.46],
        [174, 104, 30, 0.44],
        [128, 168, 44, 0.72],
        [98, 164, 34, 0.52],
        [158, 162, 34, 0.50],
      ];
      for (const [lx, ly, r, a] of lobes) {
        const g = ctx.createRadialGradient(lx, ly, r * 0.04, lx, ly, r);
        g.addColorStop(0.0, `rgba(255, 255, 240, ${a})`);
        g.addColorStop(0.28, `rgba(255, 214, 92, ${a * 0.86})`);
        g.addColorStop(0.62, `rgba(255, 104, 18, ${a * 0.42})`);
        g.addColorStop(1.0, 'rgba(180, 20, 0, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Carve subtle wispy licking flame streaks for razor-sharp photograph-like detail
      ctx.globalCompositeOperation = 'source-atop';
      for (let s = 0; s < 7; s++) {
        const sx = 86 + s * 14;
        const g = ctx.createRadialGradient(sx, 118 + (s % 2) * 18, 2, sx, 94, 42);
        g.addColorStop(0.0, 'rgba(255, 252, 210, 0.42)');
        g.addColorStop(0.55, 'rgba(255, 130, 24, 0.14)');
        g.addColorStop(1.0, 'rgba(255, 80, 0, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(sx, 108, 10, 52, (s - 3) * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    } else {
      // Fractal multi-puff billowing volumetric smoke cloud with feathery curled edges
      const puffs = [
        [128, 128, 68, 0.88],
        [90, 124, 52, 0.72],
        [166, 122, 52, 0.70],
        [114, 88, 48, 0.66],
        [146, 92, 44, 0.60],
        [102, 158, 42, 0.56],
        [154, 156, 44, 0.54],
        [72, 140, 30, 0.36],
        [184, 138, 30, 0.34],
        [128, 68, 32, 0.42],
      ];
      for (const [px, py, r, a] of puffs) {
        const g = ctx.createRadialGradient(px, py, r * 0.06, px, py, r);
        g.addColorStop(0.0, `rgba(255, 255, 255, ${a})`);
        g.addColorStop(0.38, `rgba(225, 220, 220, ${a * 0.72})`);
        g.addColorStop(0.75, `rgba(170, 162, 162, ${a * 0.26})`);
        g.addColorStop(1.0, 'rgba(110, 105, 105, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const flameSpriteTex = createFeatheryPuffTexture('flame');
  const smokeSpriteTex = createFeatheryPuffTexture('smoke');
  const glowSpriteTex = createFeatheryPuffTexture('glow');

  // Outer fiery crimson-amber furnace halo behind roaring dragon fangs
  const mouthGlowMat = new THREE.SpriteMaterial({
    map: glowSpriteTex,
    color: 0xff9a24,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mouthGlow = new THREE.Sprite(mouthGlowMat);
  mouthGlow.position.set(0, -0.09, -0.50);
  mouthGlow.scale.set(0.72, 0.72, 1);
  headGroup.add(mouthGlow);

  // Tight blinding white-hot throat core right between the dragon's teeth!
  const throatGlowMat = new THREE.SpriteMaterial({
    map: glowSpriteTex,
    color: 0xfffce0,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const throatGlow = new THREE.Sprite(throatGlowMat);
  throatGlow.position.set(0, -0.09, -0.44);
  throatGlow.scale.set(0.42, 0.36, 1);
  headGroup.add(throatGlow);

  // Real dynamic flickering fiery orange PointLight illuminating dragon jaws, water & charred bunny!
  const fireLight = new THREE.PointLight(0xff6b12, 0.0, 15.5, 1.45);
  fireLight.position.set(0, -0.02, -1.65);
  headGroup.add(fireLight);

  // Shimmering fiery molten-orange water reflection pool cast right onto the lake under the blast!
  const waterGlowMat = new THREE.MeshBasicMaterial({
    map: glowSpriteTex,
    color: 0xff5a0c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fireWaterGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 5.6), waterGlowMat);
  fireWaterGlow.rotation.x = -Math.PI / 2;
  fireWaterGlow.position.set(0, 0.08, -2.25);
  root.add(fireWaterGlow);

  // 6 delicate curling nostril smoke/ember wisps drifting right off the dragon's snout nostrils!
  const nostrilSmokeSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const nMat = new THREE.SpriteMaterial({
      map: smokeSpriteTex,
      color: i < 2 ? 0x5c2b18 : 0x262121,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(nMat);
    headGroup.add(sp);
    nostrilSmokeSprites.push(sp);
  }

  const fireGroup = new THREE.Group();
  fireGroup.position.set(0, -0.09, -0.60);
  fireGroup.visible = false;
  headGroup.add(fireGroup);

  // Shared GLSL ES 1.00 turbulent scrolling FBM dragon fire shader (100% seamless & ragged alpha!)
  const fireVertexShader = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vLocalPos;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uIsSheet;

    void main() {
      vUv = uv;
      vec3 pos = position;
      float t = uv.y;
      float waveA = sin(t * 10.2 - uTime * 21.0 + pos.x * 5.2) * 0.135;
      float waveB = cos(t * 15.0 - uTime * 27.5 + pos.z * 6.0) * 0.105;
      float ripple = (0.36 + t * 1.65) * uIntensity;
      if (uIsSheet > 0.5) {
        pos.y += (waveA + waveB) * ripple;
        pos.x += sin(t * 7.8 - uTime * 16.5) * 0.11 * t * uIntensity;
      } else {
        float radial = (waveA + waveB) * ripple;
        vec2 radDir = normalize(pos.xy + vec2(0.0001));
        pos.x += radDir.x * radial;
        pos.y += radDir.y * radial;
      }
      // Natural thermal buoyancy: roaring jet blasts straight through hero then curls UP off the water!
      pos.y += t * t * 0.42 * uIntensity;
      vLocalPos = pos;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const fireFragmentShader = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vLocalPos;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uIsSheet;
    uniform float uIsCore;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.52;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.08 + vec2(3.7, 1.9);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      float dist = vUv.y; // 0 = dragon mouth, 1 = blast end

      // Tighter helical twisting vortex coordinates so dragon flames break into real licking ribbons!
      float ang = vUv.x * 6.2831853 + dist * 4.4 - uTime * 3.0;
      vec2 baseUv = uIsSheet > 0.5
        ? vec2((vUv.x - 0.5) * 5.4, dist * 6.4 - uTime * 7.6)
        : vec2(sin(ang) * 2.05 + cos(ang) * 1.12, dist * 6.6 - uTime * 8.0);

      // 2-pass domain-warped FBM: visceral rolling billows, torn flame wisps & dark smoky gaps
      vec2 q = vec2(
        fbm(baseUv),
        fbm(baseUv + vec2(5.2, 1.3 - uTime * 1.7))
      );
      vec2 r = vec2(
        fbm(baseUv + 1.45 * q + vec2(1.7, 9.2 - uTime * 2.1)),
        fbm(baseUv + 1.35 * q + vec2(8.3, 2.8 - uTime * 2.4))
      );
      float warped = fbm(baseUv + 1.62 * r + vec2(0.0, -uTime * 3.0));
      float micro = noise(baseUv * 6.2 + r * 2.5 + vec2(uTime * 1.2, -uTime * 9.0));
      float turb = warped * 0.72 + micro * 0.28;

      // Aggressive ragged edge erosion on BOTH sheets & outer shell so zero straight geometric cone edge shows!
      float sideMask = 1.0;
      if (uIsSheet > 0.5) {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        sideMask = smoothstep(0.92, 0.04 + dist * 0.24, xDist + (0.62 - turb) * 0.92);
      } else if (uIsCore < 0.5) {
        // Break up cylinder silhouette organically with rotating FBM turbulence
        sideMask = smoothstep(0.18, 0.62, warped + (1.0 - dist) * 0.22);
      }

      // Soft mouth entry + deeply serrated wispy dissolving flame tail
      float startMask = smoothstep(0.0, 0.06, dist);
      float endMask = smoothstep(0.96, 0.14, dist + (0.62 - turb) * 1.05);

      // Traveling pressure pulses ripping smoothly down the slow-mo jet
      float shock = 0.5 + 0.5 * sin(dist * 22.0 - uTime * 24.0 + warped * 4.8);
      float shockPulse = smoothstep(0.36, 0.98, shock) * (1.0 - dist * 0.65);

      // High-contrast lacy flame breakup so individual tongues & dark smoky gaps pop naturally in bright daylight!
      float lowCut = uIsCore > 0.5 ? 0.28 : 0.34;
      float density = sideMask * startMask * endMask * smoothstep(lowCut, 0.72, turb + (1.0 - dist) * 0.38 + shockPulse * 0.14);
      float filament = smoothstep(0.52, 0.88, micro) * (1.0 - dist * 0.58);
      float heat = clamp(
        (1.0 - dist * 0.82) * (0.34 + turb * 1.08 + filament * 0.44 + shockPulse * 0.26) * (uIsCore > 0.5 ? 1.48 : 0.98),
        0.0,
        1.0
      );

      // Realistic blackbody ramp: dark soot -> blood ember -> deep crimson -> fiery orange -> golden amber -> bright throat white
      vec3 cSmoke = vec3(0.04, 0.025, 0.022);
      vec3 cEmber = vec3(0.52, 0.04, 0.01);
      vec3 cCrimson = vec3(0.88, 0.11, 0.01);
      vec3 cOrange = vec3(1.00, 0.36, 0.02);
      vec3 cGold = vec3(1.00, 0.76, 0.14);
      vec3 cWhite = vec3(1.00, 0.98, 0.86);

      vec3 col = mix(cSmoke, cEmber, smoothstep(0.05, 0.22, heat));
      col = mix(col, cCrimson, smoothstep(0.19, 0.40, heat));
      col = mix(col, cOrange, smoothstep(0.36, 0.60, heat));
      col = mix(col, cGold, smoothstep(0.56, 0.82, heat));
      col = mix(col, cWhite, smoothstep(0.80, 0.96, heat));

      // Intense white-blue pressurized core flash strictly at the dragon's open fangs
      if (uIsCore > 0.5) {
        float throatFlash = smoothstep(0.18, 0.0, dist);
        col = mix(col, vec3(0.96, 0.98, 1.00), throatFlash * 0.34);
      }

      // Smoky darkened wisps along outer cooling edges for volumetric real-fire contrast
      float smokeRim = smoothstep(0.60, 0.10, density) * smoothstep(0.14, 0.72, dist) * (1.0 - uIsCore);
      col = mix(col, vec3(0.055, 0.032, 0.028), smokeRim * 0.68);

      float alpha = clamp(density * uIntensity * (uIsCore > 0.5 ? 0.92 : 0.96), 0.0, 1.0);
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  const fireUniforms = {
    uTime: { value: 0.0 },
    uIntensity: { value: 0.0 },
  };
  const fireCoreUniforms = {
    uTime: { value: 0.0 },
    uIntensity: { value: 0.0 },
  };

  // A. Tapered open turbulent outer flame shell (sleeker flare so fire rolls cleanly past hero above water!)
  const outerGeo = new THREE.CylinderGeometry(0.76, 0.11, 2.95, 24, 20, true);
  // Orient cylinder so narrow uv.y=0 end (-Y -> +Z=0) starts at mouth and wide uv.y=1 end (+Y -> -Z) flares outward!
  outerGeo.rotateX(-Math.PI / 2);
  outerGeo.translate(0, 0, -1.475);
  const outerShaderMat = new THREE.ShaderMaterial({
    vertexShader: fireVertexShader,
    fragmentShader: fireFragmentShader,
    uniforms: {
      uTime: fireUniforms.uTime,
      uIntensity: fireUniforms.uIntensity,
      uIsSheet: { value: 0.0 },
      uIsCore: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerShell = new THREE.Mesh(outerGeo, outerShaderMat);
  fireGroup.add(outerShell);

  // B. 5 crossed tapered longitudinal turbulent flame-tongue sheets for 360° volumetric richness!
  const sheetShaderMat = new THREE.ShaderMaterial({
    vertexShader: fireVertexShader,
    fragmentShader: fireFragmentShader,
    uniforms: {
      uTime: fireUniforms.uTime,
      uIntensity: fireUniforms.uIntensity,
      uIsSheet: { value: 1.0 },
      uIsCore: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // 5 crossed radial flame-tongue sheets + 2 outer angled upward-licking flare sheets!
  for (let s = 0; s < 5; s++) {
    const sGeo = new THREE.PlaneGeometry(1.42, 3.15, 8, 22);
    const sp = sGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const yVal = sp.getY(i);
      const t = THREE.MathUtils.clamp((yVal + 1.575) / 3.15, 0, 1);
      const flare = THREE.MathUtils.lerp(0.14, 1.24, Math.pow(t, 0.72));
      sp.setX(i, sp.getX(i) * flare);
      sp.setY(i, 0);
      sp.setZ(i, -t * 3.12);
    }
    sGeo.computeVertexNormals();
    const sheetMesh = new THREE.Mesh(sGeo, sheetShaderMat);
    sheetMesh.rotation.z = (s * Math.PI) / 5;
    fireGroup.add(sheetMesh);
  }
  for (let f = 0; f < 2; f++) {
    const fGeo = new THREE.PlaneGeometry(1.28, 2.75, 6, 16);
    const fp = fGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const yVal = fp.getY(i);
      const t = THREE.MathUtils.clamp((yVal + 1.375) / 2.75, 0, 1);
      const flare = THREE.MathUtils.lerp(0.20, 1.36, Math.pow(t, 0.74));
      fp.setX(i, fp.getX(i) * flare);
      fp.setY(i, f === 0 ? t * t * 0.52 : t * t * 0.14);
      fp.setZ(i, -0.32 - t * 2.68);
    }
    fGeo.computeVertexNormals();
    const flareMesh = new THREE.Mesh(fGeo, sheetShaderMat);
    flareMesh.rotation.y = (f === 0 ? 1 : -1) * 0.10;
    fireGroup.add(flareMesh);
  }

  // C. Blinding additive white-gold inner core jet bursting out of the open fangs
  const coreGeo = new THREE.CylinderGeometry(0.32, 0.06, 1.85, 18, 14, true);
  coreGeo.rotateX(-Math.PI / 2);
  coreGeo.translate(0, 0, -0.925);
  const coreShaderMat = new THREE.ShaderMaterial({
    vertexShader: fireVertexShader,
    fragmentShader: fireFragmentShader,
    uniforms: {
      uTime: fireCoreUniforms.uTime,
      uIntensity: fireCoreUniforms.uIntensity,
      uIsSheet: { value: 0.0 },
      uIsCore: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const coreShell = new THREE.Mesh(coreGeo, coreShaderMat);
  fireGroup.add(coreShell);

  // D. 18 soft feathery billowing flame sprites streaming rapidly outward from snout
  const fireFlameSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 18; i++) {
    const fMat = new THREE.SpriteMaterial({
      map: flameSpriteTex,
      color: 0xffa020,
      transparent: true,
      opacity: 0.0,
      blending: i < 5 ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(fMat);
    fireGroup.add(sp);
    fireFlameSprites.push(sp);
  }

  // E. 18 2-tone lit billowing smoke sprites (warm fire-lit ember underbelly -> dark charcoal rising soot!)
  const fireSmokeSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 18; i++) {
    const smMat = new THREE.SpriteMaterial({
      map: smokeSpriteTex,
      color: i < 7 ? 0x421f13 : 0x181517,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(smMat);
    fireGroup.add(sp);
    fireSmokeSprites.push(sp);
  }

  // F. 44 ultra-detailed glowing ember sparks & velocity-stretched fiery cinders swirling across the blast
  const fireEmberSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 44; i++) {
    const emMat = new THREE.SpriteMaterial({
      map: glowSpriteTex,
      color: i % 4 === 0 ? 0xfffce4 : i % 3 === 0 ? 0xffca3a : i % 2 === 0 ? 0xff7512 : 0xd9320a,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(emMat);
    fireGroup.add(sp);
    fireEmberSprites.push(sp);
  }

  // G. 12 radial impact splash-flame tongues erupting outward where fire slams into the target/front!
  const fireImpactSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 12; i++) {
    const imMat = new THREE.SpriteMaterial({
      map: flameSpriteTex,
      color: i < 4 ? 0xffe066 : i < 8 ? 0xff6b0a : 0xb81d13,
      transparent: true,
      opacity: 0.0,
      blending: i < 4 ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(imMat);
    fireGroup.add(sp);
    fireImpactSprites.push(sp);
  }

  // H. 8 tight white-gold licking flame curls spilling over the dragon's open fangs & jaw edges!
  const jawFlameSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 8; i++) {
    const jMat = new THREE.SpriteMaterial({
      map: flameSpriteTex,
      color: i < 4 ? 0xfff8cc : 0xff9f1c,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(jMat);
    headGroup.add(sp);
    jawFlameSprites.push(sp);
  }

  // I. 10 soft fire-lit boiling steam puffs rising off the alpine lake water beneath the roaring blast!
  const fireSteamSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 10; i++) {
    const stMat = new THREE.SpriteMaterial({
      map: smokeSpriteTex,
      color: i < 4 ? 0xffcfa3 : 0xeef5fa,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(stMat);
    root.add(sp);
    fireSteamSprites.push(sp);
  }

  // =========================================================================
  // 8. AERODYNAMIC FLIGHT VFX: LAKE DOWNWASH RINGS, SPRAY & WINGTIP VORTEX!
  // =========================================================================
  const createDownwashRingTex = (): THREE.CanvasTexture | null => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 44, 128, 128, 124);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.50, 'rgba(224, 246, 255, 0.05)');
    g.addColorStop(0.72, 'rgba(240, 251, 255, 0.85)');
    g.addColorStop(0.84, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(1.0, 'rgba(200, 238, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const downwashTex = createDownwashRingTex();

  const makeDownwashRing = () => {
    const mat = new THREE.MeshBasicMaterial({
      map: downwashTex,
      color: 0xe6f7ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.8), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.09, 0);
    root.add(ring);
    return ring;
  };
  const wingDownwashRing = makeDownwashRing();
  const wingDownwashRing2 = makeDownwashRing();

  // 10 translucent white-mist wingtip vortex streaks trailing backward off left & right wings
  const wingAirStreaks: THREE.Sprite[] = [];
  for (let i = 0; i < 10; i++) {
    const stMat = new THREE.SpriteMaterial({
      map: smokeSpriteTex,
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(stMat);
    const wingParent = i % 2 === 0 ? leftWing : rightWing;
    wingParent.add(sp);
    wingAirStreaks.push(sp);
  }

  // 12 soft misty water-spray puffs kicked outward across the lake under the beating wings
  const wingSpraySprites: THREE.Sprite[] = [];
  for (let i = 0; i < 12; i++) {
    const spMat = new THREE.SpriteMaterial({
      map: smokeSpriteTex,
      color: 0xeef9ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(spMat);
    root.add(sp);
    wingSpraySprites.push(sp);
  }

  root.visible = false;
  markTreeShared(root);

  return {
    root,
    bodyGroup,
    headGroup,
    jawGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    capeGroup,
    tailGroup,
    tailSegments,
    leftWing,
    rightWing,
    emberGroup,
    fireGroup,
    mouthGlow,
    throatGlow,
    fireLight,
    fireWaterGlow,
    fireUniforms,
    fireCoreUniforms,
    fireFlameSprites,
    fireSmokeSprites,
    fireEmberSprites,
    fireImpactSprites,
    jawFlameSprites,
    fireSteamSprites,
    nostrilSmokeSprites,
    wingDownwashRing,
    wingDownwashRing2,
    wingAirStreaks,
    wingSpraySprites,
  };
}





