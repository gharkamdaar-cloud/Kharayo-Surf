import * as THREE from 'three';

export interface ProceduralTextureSet {
  waterMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  alpineGrassMap: THREE.CanvasTexture;
  alpineGrassBump: THREE.CanvasTexture;
  alpineGrassNormal: THREE.CanvasTexture;
  mustardGrassMap: THREE.CanvasTexture;
  mustangEarthMap: THREE.CanvasTexture;
  everestIceMap: THREE.CanvasTexture;
  chitwanSandMap: THREE.CanvasTexture;
  stoneRoadMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  chinaCourtyardMap: THREE.CanvasTexture;
  americaHighwayMap: THREE.CanvasTexture;
  indiaPalaceMap: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  brickWallMap: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  pineBranchMap: THREE.CanvasTexture;
  autumnLeafMap: THREE.CanvasTexture;
  greenLeafMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  boostChevronMap: THREE.CanvasTexture;
  dhakaScarfMap: THREE.CanvasTexture;
  dhakaNormal: THREE.CanvasTexture;
  tubMap: THREE.CanvasTexture;
  tubNormal: THREE.CanvasTexture;
  ropeMap: THREE.CanvasTexture;
  ropeNormal: THREE.CanvasTexture;
  stupaEyesMap: THREE.CanvasTexture;
  prayerFlagMap: THREE.CanvasTexture;
  trailAlphaMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  bunnyIrisMap: THREE.CanvasTexture;
  bunnyInnerEarMap: THREE.CanvasTexture;
  bunnyBlushMap: THREE.CanvasTexture;
  bunnyFurMap: THREE.CanvasTexture;
  bunnyFurBump: THREE.CanvasTexture;
  bunnyFurNormal: THREE.CanvasTexture;
  knitRibMap: THREE.CanvasTexture;
  knitRibNormal: THREE.CanvasTexture;
  emeraldIrisMap: THREE.CanvasTexture;
  glacierIrisMap: THREE.CanvasTexture;
  amberScarfMap: THREE.CanvasTexture;
  tealScarfMap: THREE.CanvasTexture;
  coinFaceMap: THREE.CanvasTexture;
  coinFaceBump: THREE.CanvasTexture;
  cityRoadMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  shopfrontMap: THREE.CanvasTexture;
  shopfrontEmissiveMap: THREE.CanvasTexture;
  verticalSignMap: THREE.CanvasTexture;
  skyscraperMap: THREE.CanvasTexture;
  skyscraperEmissiveMap: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  residentialFacadeMap: THREE.CanvasTexture;
  residentialEmissiveMap: THREE.CanvasTexture;
  billboardMaps: Record<'city' | 'lake' | 'china' | 'india' | 'america', THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Fast deterministic periodic 2D hash + bilinear value noise + FBM for 100% seamless tileable textures
function hash2(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}

function smoothNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2(ix, iy, period, seed);
  const n10 = hash2(ix + 1, iy, period, seed);
  const n01 = hash2(ix, iy + 1, period, seed);
  const n11 = hash2(ix + 1, iy + 1, period, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmTile(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let val = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    val += smoothNoise(u, v, period, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return val / norm;
}

function heightToNormalCanvas(heights: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clampEdge = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 1);
  const S = 256;

  // 1. Phewa Lake & World Rivers Water (Rich glacial depth + lacy cellular caustic webs + crisp tangent normal map)
  const [waterC, wCtx] = makeCanvas(S, S);
  const [wbC, wbCtx] = makeCanvas(S, S);
  const wImg = wCtx.createImageData(S, S);
  const wbImg = wbCtx.createImageData(S, S);
  const waterHeights = new Float32Array(S * S);

  // Tileable Voronoi-like caustic helper using 3 offset harmonic cell lattices
  const causticWeb = (u: number, v: number, freq: number, seed: number): number => {
    const gx = u * freq;
    const gy = v * freq;
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    const fx = gx - ix;
    const fy = gy - iy;
    let d1 = 9.0;
    let d2 = 9.0;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const cx = ((ix + ox) % freq + freq) % freq;
        const cy = ((iy + oy) % freq + freq) % freq;
        const h1 = Math.sin(cx * 127.1 + cy * 311.7 + seed * 74.7) * 43758.5453;
        const h2 = Math.sin(cx * 269.5 + cy * 183.3 + seed * 19.3) * 43758.5453;
        const rx = h1 - Math.floor(h1);
        const ry = h2 - Math.floor(h2);
        const dx = ox + rx * 0.78 + 0.11 - fx;
        const dy = oy + ry * 0.78 + 0.11 - fy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
    }
    return Math.pow(Math.max(0, 1 - (d2 - d1) * 4.2), 2.8);
  };

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const n1 = fbmTile(u, v, 6, 4, 11);
      const n2 = fbmTile(u + 0.37, v + 0.19, 14, 4, 29);
      const fine = fbmTile(u * 2 + 0.13, v * 2 + 0.41, 10, 3, 53);
      const swell =
        Math.sin((u * 3 + n1 * 0.65) * Math.PI * 2) * 0.32 +
        Math.cos((v * 6 + n2 * 0.72) * Math.PI * 2) * 0.36 +
        Math.sin((u * 8 - v * 11 + fine * 0.45) * Math.PI * 2) * 0.32;
      const h = THREE.MathUtils.clamp(0.36 * n1 + 0.3 * n2 + 0.14 * fine + 0.2 * (swell * 0.5 + 0.5), 0, 1);
      waterHeights[y * S + x] = h;

      // Crisp lacy underwater caustics + subtle pebble mottle showing through clear water
      const cA = causticWeb(u + n1 * 0.04, v + n2 * 0.04, 6, 1.3);
      const cB = causticWeb(u + 0.42 - n2 * 0.03, v + 0.27 + n1 * 0.03, 9, 4.7);
      const caustic = Math.min(1, cA * 0.72 + cB * 0.58);
      const pebble = fbmTile(u, v, 18, 2, 83);
      const r = Math.round(6 + h * 18 + pebble * 12 + caustic * 78);
      const g = Math.round(58 + h * 48 + pebble * 16 + caustic * 96);
      const b = Math.round(88 + h * 54 + pebble * 18 + caustic * 84);

      const idx = (y * S + x) * 4;
      wImg.data[idx] = Math.min(255, r);
      wImg.data[idx + 1] = Math.min(255, g);
      wImg.data[idx + 2] = Math.min(255, b);
      wImg.data[idx + 3] = 255;

      const bv = Math.round(h * 245);
      wbImg.data[idx] = bv;
      wbImg.data[idx + 1] = bv;
      wbImg.data[idx + 2] = bv;
      wbImg.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);
  wbCtx.putImageData(wbImg, 0, 0);
  const waterMap = finalizeTexture(waterC, true, maxAniso, 3, 7);
  const waterBump = finalizeTexture(wbC, false, maxAniso, 4, 9);
  const waterNormal = finalizeTexture(heightToNormalCanvas(waterHeights, S, 6.4), false, maxAniso, 4, 9);

  // 2. Himalayan Alpine Meadow Grass, Moss & Loam (high-detail organic FBM + tangent normal map)
  const [agC, agCtx] = makeCanvas(S, S);
  const [agbC, agbCtx] = makeCanvas(S, S);
  const agImg = agCtx.createImageData(S, S);
  const agbImg = agbCtx.createImageData(S, S);
  const grassHeights = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const macro = fbmTile(u, v, 4, 3, 101);
      const mid = fbmTile(u, v, 14, 3, 173);
      const blades = fbmTile(u * 1.4, v * 0.7, 32, 3, 211);
      const grit = hash2(x, y, S, 307);

      const patch = THREE.MathUtils.clamp(macro * 0.58 + mid * 0.42, 0, 1);
      const blade = blades * 0.72 + grit * 0.28;
      const h = THREE.MathUtils.clamp(patch * 0.45 + blade * 0.55, 0, 1);
      grassHeights[y * S + x] = h;

      // Natural deep forest moss -> olive alpine turf -> sunlit herb tips + soil specks
      const soil = Math.max(0, 0.34 - patch) * 2.2;
      const r = Math.round(34 + patch * 38 + blade * 22 + soil * 36);
      const g = Math.round(64 + patch * 46 + blade * 32 - soil * 14);
      const b = Math.round(24 + patch * 16 + blade * 12 + soil * 12);

      const idx = (y * S + x) * 4;
      agImg.data[idx] = THREE.MathUtils.clamp(r, 0, 255);
      agImg.data[idx + 1] = THREE.MathUtils.clamp(g, 0, 255);
      agImg.data[idx + 2] = THREE.MathUtils.clamp(b, 0, 255);
      agImg.data[idx + 3] = 255;

      const bv = Math.round(h * 255);
      agbImg.data[idx] = bv;
      agbImg.data[idx + 1] = bv;
      agbImg.data[idx + 2] = bv;
      agbImg.data[idx + 3] = 255;
    }
  }
  agCtx.putImageData(agImg, 0, 0);
  agbCtx.putImageData(agbImg, 0, 0);
  const alpineGrassMap = finalizeTexture(agC, true, maxAniso, 3, 6);
  const alpineGrassBump = finalizeTexture(agbC, false, maxAniso, 3, 6);
  const alpineGrassNormal = finalizeTexture(heightToNormalCanvas(grassHeights, S, 3.6), false, maxAniso, 3, 6);

  // 3. Pokhara Golden Mustard & Fertile Loam Field Texture
  const [grassC, gCtx] = makeCanvas(S, S);
  const gImg = gCtx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const macro = fbmTile(u, v, 5, 3, 401);
      const fine = fbmTile(u, v, 28, 3, 503);
      const grit = hash2(x, y, S, 541);
      const t = macro * 0.55 + fine * 0.35 + grit * 0.1;
      const idx = (y * S + x) * 4;
      gImg.data[idx] = Math.round(122 + t * 102);
      gImg.data[idx + 1] = Math.round(74 + t * 88);
      gImg.data[idx + 2] = Math.round(16 + t * 24);
      gImg.data[idx + 3] = 255;
    }
  }
  gCtx.putImageData(gImg, 0, 0);
  const mustardGrassMap = finalizeTexture(grassC, true, maxAniso, 3, 6);

  // 4. Mustang Sedimentary Sandstone, Scree & Red Canyon Trail
  const [earthC, eCtx] = makeCanvas(S, S);
  const eImg = eCtx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const n = fbmTile(u, v, 6, 4, 607);
      const strata = Math.sin((u * 3 + n * 1.4) * Math.PI * 2) * 0.5 + 0.5;
      const grit = hash2(x, y, S, 709);
      const mix = n * 0.52 + strata * 0.24 + grit * 0.24;
      const idx = (y * S + x) * 4;
      eImg.data[idx] = Math.round(112 + mix * 86);
      eImg.data[idx + 1] = Math.round(62 + mix * 54);
      eImg.data[idx + 2] = Math.round(34 + mix * 36);
      eImg.data[idx + 3] = 255;
    }
  }
  eCtx.putImageData(eImg, 0, 0);
  const mustangEarthMap = finalizeTexture(earthC, true, maxAniso, 3, 6);

  // 5. Kathmandu Wet Chiseled Flagstone Road + Tangent Normal Map
  const [roadC, rCtx] = makeCanvas(S, S);
  const [sbC, sbCtx] = makeCanvas(S, S);
  rCtx.fillStyle = '#20262c';
  rCtx.fillRect(0, 0, S, S);
  sbCtx.fillStyle = '#202020';
  sbCtx.fillRect(0, 0, S, S);

  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = (row % 2) * 24;
    for (let col = -1; col < 6; col++) {
      const x = col * 48 + offset;
      const tone = hash2(col + 10, row + 10, 32, 811);
      const shade = Math.round(64 + tone * 34);
      rCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 9})`;
      rCtx.beginPath();
      rCtx.roundRect(x + 2.5, y + 2.5, 43, 27, 4);
      rCtx.fill();

      rCtx.fillStyle = 'rgba(255,255,255,0.08)';
      rCtx.fillRect(x + 6, y + 4, 36, 3);
      rCtx.fillStyle = 'rgba(0,0,0,0.16)';
      rCtx.fillRect(x + 5, y + 25, 38, 3);

      const bVal = Math.round(165 + tone * 70);
      sbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      sbCtx.beginPath();
      sbCtx.roundRect(x + 3.5, y + 3.5, 41, 25, 4);
      sbCtx.fill();
    }
  }
  // Micro-granite grain + rain dampness over stones
  const rImg = rCtx.getImageData(0, 0, S, S);
  const sbImg = sbCtx.getImageData(0, 0, S, S);
  const stoneHeights = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbmTile(x / S, y / S, 16, 3, 839);
      const idx = (y * S + x) * 4;
      const grain = (n - 0.5) * 26;
      rImg.data[idx] = THREE.MathUtils.clamp(rImg.data[idx] + grain, 0, 255);
      rImg.data[idx + 1] = THREE.MathUtils.clamp(rImg.data[idx + 1] + grain, 0, 255);
      rImg.data[idx + 2] = THREE.MathUtils.clamp(rImg.data[idx + 2] + grain, 0, 255);
      stoneHeights[y * S + x] = THREE.MathUtils.clamp((sbImg.data[idx] + grain * 1.4) / 255, 0, 1);
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  const roadGrad = rCtx.createLinearGradient(0, 0, S, 0);
  roadGrad.addColorStop(0, 'rgba(30, 58, 42, 0.28)');
  roadGrad.addColorStop(0.5, 'rgba(180, 218, 248, 0.16)');
  roadGrad.addColorStop(1, 'rgba(30, 58, 42, 0.28)');
  rCtx.fillStyle = roadGrad;
  rCtx.fillRect(0, 0, S, S);
  const stoneRoadMap = finalizeTexture(roadC, true, maxAniso, 2, 5);
  const stoneBump = finalizeTexture(sbC, false, maxAniso, 2, 5);
  const stoneNormal = finalizeTexture(heightToNormalCanvas(stoneHeights, S, 4.2), false, maxAniso, 2, 5);

  // 6. Weathered Himalayan Timber Wood Planks + Real Grain Normal Map
  const [woodC, wdCtx] = makeCanvas(S, S);
  const [wb2C, wb2Ctx] = makeCanvas(S, S);
  const wdImg = wdCtx.createImageData(S, S);
  const wb2Img = wb2Ctx.createImageData(S, S);
  const woodHeights = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    const plank = Math.floor(y / 32);
    const localY = y % 32;
    const isGap = localY <= 1 || localY >= 31;
    const plankTone = hash2(plank, 3, 16, 919) * 0.22 - 0.11;
    for (let x = 0; x < S; x++) {
      const grain = fbmTile(x / S, (y * 3.5) / S, 8, 3, 953 + plank * 7);
      const fiber = Math.sin(y * 0.65 + grain * 14) * 0.5 + 0.5;
      const idx = (y * S + x) * 4;
      if (isGap) {
        wdImg.data[idx] = 32;
        wdImg.data[idx + 1] = 18;
        wdImg.data[idx + 2] = 9;
        wdImg.data[idx + 3] = 255;
        wb2Img.data[idx] = 20;
        wb2Img.data[idx + 1] = 20;
        wb2Img.data[idx + 2] = 20;
        wb2Img.data[idx + 3] = 255;
        woodHeights[y * S + x] = 0.08;
      } else {
        const shade = THREE.MathUtils.clamp(0.44 + plankTone + fiber * 0.22 + grain * 0.18, 0.15, 0.95);
        wdImg.data[idx] = Math.round(158 * shade + 22);
        wdImg.data[idx + 1] = Math.round(98 * shade + 12);
        wdImg.data[idx + 2] = Math.round(48 * shade + 8);
        wdImg.data[idx + 3] = 255;

        const h = THREE.MathUtils.clamp(0.45 + fiber * 0.3 + grain * 0.2, 0, 1);
        woodHeights[y * S + x] = h;
        const bv = Math.round(h * 255);
        wb2Img.data[idx] = bv;
        wb2Img.data[idx + 1] = bv;
        wb2Img.data[idx + 2] = bv;
        wb2Img.data[idx + 3] = 255;
      }
    }
  }
  wdCtx.putImageData(wdImg, 0, 0);
  wb2Ctx.putImageData(wb2Img, 0, 0);
  const woodPlankMap = finalizeTexture(woodC, true, maxAniso, 1, 2);
  const woodBump = finalizeTexture(wb2C, false, maxAniso, 1, 2);
  const woodNormal = finalizeTexture(heightToNormalCanvas(woodHeights, S, 3.8), false, maxAniso, 1, 2);

  // 7. Newari Terracotta Brick Masonry
  const [brickC, brCtx] = makeCanvas(S, S);
  brCtx.fillStyle = '#8b7b6e';
  brCtx.fillRect(0, 0, S, S);
  for (let row = 0; row < 12; row++) {
    const y = row * 21.3;
    const off = (row % 2) * 20;
    for (let col = -1; col < 7; col++) {
      const x = col * 42 + off;
      const t = hash2(col + 8, row + 8, 32, 1021);
      const r = Math.round(138 + t * 48);
      const g = Math.round(54 + t * 26);
      const b = Math.round(36 + t * 18);
      brCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      brCtx.fillRect(x + 2, y + 2, 38, 17);
      brCtx.fillStyle = 'rgba(255, 224, 194, 0.16)';
      brCtx.fillRect(x + 2, y + 2, 38, 3);
      brCtx.fillStyle = 'rgba(30, 14, 10, 0.22)';
      brCtx.fillRect(x + 2, y + 16, 38, 3);
    }
  }
  const brickWallMap = finalizeTexture(brickC, true, maxAniso, 2, 1);

  // 8. Granite Rock & Mountain FBM Micro-Bump & Normal Map
  const [rockC, rkCtx] = makeCanvas(S, S);
  const rkImg = rkCtx.createImageData(S, S);
  const rockHeights = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbmTile(x / S, y / S, 8, 5, 1103);
      const ridge = 1 - Math.abs(n * 2 - 1);
      const h = THREE.MathUtils.clamp(n * 0.6 + ridge * 0.4, 0, 1);
      rockHeights[y * S + x] = h;
      const v = Math.round(h * 255);
      const idx = (y * S + x) * 4;
      rkImg.data[idx] = v;
      rkImg.data[idx + 1] = v;
      rkImg.data[idx + 2] = v;
      rkImg.data[idx + 3] = 255;
    }
  }
  rkCtx.putImageData(rkImg, 0, 0);
  const rockBump = finalizeTexture(rockC, false, maxAniso, 3, 3);
  const rockNormal = finalizeTexture(heightToNormalCanvas(rockHeights, S, 5.2), false, maxAniso, 3, 3);

  // 9. Realistic Lush Himalayan Deodar Pine Needle Branch Alpha-Cutout Texture
  const [pineC, pCtx] = makeCanvas(S, S);
  pCtx.clearRect(0, 0, S, S);
  pCtx.lineCap = 'round';
  // Central woody branch spine & strong lateral boughs
  pCtx.strokeStyle = '#3d2817';
  pCtx.lineWidth = 8;
  pCtx.beginPath();
  pCtx.moveTo(128, 252);
  pCtx.lineTo(128, 18);
  pCtx.stroke();

  // Dense multi-layered conifer needle clusters radiating from 14 sub-twigs
  for (let i = 0; i < 480; i++) {
    const t = i / 480;
    const stemY = 244 - t * 222;
    const side = i % 2 === 0 ? -1 : 1;
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92) * 0.95 + 0.16;
    const span = env * 116;
    const ang = side * (0.42 + (i % 7) * 0.11);
    const nx = 128 + Math.sin(ang) * span * (0.2 + ((i * 41) % 100) / 115);
    const ny = stemY - Math.cos(ang) * span * 0.44;

    const shade = hash2(i, 7, 256, 1301);
    const r = Math.round(14 + shade * 28 + t * 18);
    const g = Math.round(56 + shade * 68 + t * 32);
    const b = Math.round(18 + shade * 22);
    pCtx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
    pCtx.lineWidth = 3.2 - t * 0.7;
    pCtx.beginPath();
    pCtx.moveTo(128 + side * 2, stemY);
    pCtx.lineTo(nx, ny);
    pCtx.stroke();

    // Rich fan of fine needles along every twig
    for (let k = -3; k <= 3; k++) {
      const na = ang + k * 0.22;
      const tipTone = k === 0 ? 1.15 : 0.92;
      pCtx.strokeStyle = `rgb(${Math.min(255, Math.round(r * tipTone))}, ${Math.min(255, Math.round(g * tipTone + 10))}, ${Math.min(255, Math.round(b * tipTone))})`;
      pCtx.lineWidth = 2.1;
      pCtx.beginPath();
      pCtx.moveTo(nx * 0.65 + 128 * 0.35, ny * 0.65 + stemY * 0.35);
      pCtx.lineTo(nx + Math.sin(na) * 24, ny - Math.cos(na) * 20);
      pCtx.stroke();
    }
  }
  const pineBranchMap = finalizeTexture(pineC, true, maxAniso, 1, 1, true);

  // Helper to paint a rich, dense multi-tone broadleaf cluster with branching twigs
  const makeLeafClusterTexture = (
    paletteFn: (tone: number, depth: number) => [number, number, number],
    seedOffset: number
  ): THREE.CanvasTexture => {
    const [lc, ctx] = makeCanvas(S, S);
    ctx.clearRect(0, 0, S, S);
    ctx.strokeStyle = '#472f1d';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 250);
    ctx.lineTo(128, 72);
    ctx.stroke();
    [
      [128, 170, 74, 118],
      [128, 158, 182, 108],
      [128, 122, 92, 66],
      [128, 118, 166, 62],
    ].forEach(([x0, y0, x1, y1]) => {
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    });

    // Paint back-shadow leaves first, then midtone & sunlit leaves densely packed
    for (let i = 0; i < 420; i++) {
      const h1 = hash2(i, 3, 256, 1409 + seedOffset);
      const h2 = hash2(i, 11, 256, 1451 + seedOffset);
      const ang = h1 * Math.PI * 2;
      const dist = Math.pow(h2, 0.72) * 102;
      const lx = 128 + Math.cos(ang) * dist;
      const ly = 124 + Math.sin(ang) * dist * 0.9;
      const tone = hash2(i, 19, 256, 1499 + seedOffset);
      const depth = i / 420;
      const [r, g, b] = paletteFn(tone, depth);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 13 + tone * 9, 8.5 + tone * 6, ang + tone * 0.6, 0, Math.PI * 2);
      ctx.fill();

      // Crisp tiny leaf rib highlight on sunlit outer leaves
      if (depth > 0.58 && i % 3 === 0) {
        ctx.strokeStyle = 'rgba(255, 255, 235, 0.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx - Math.cos(ang) * 7, ly - Math.sin(ang) * 7);
        ctx.lineTo(lx + Math.cos(ang) * 8, ly + Math.sin(ang) * 8);
        ctx.stroke();
      }
    }
    return finalizeTexture(lc, true, maxAniso, 1, 1, true);
  };

  // 10. Realistic Autumn Maple / Rhododendron Foliage Cluster Cutout Texture
  const autumnLeafMap = makeLeafClusterTexture((tone, depth) => {
    const light = 0.55 + depth * 0.55;
    const r = THREE.MathUtils.clamp(Math.round((152 + tone * 96) * light), 0, 255);
    const g = THREE.MathUtils.clamp(Math.round((36 + tone * 112) * light), 0, 255);
    const b = THREE.MathUtils.clamp(Math.round((10 + tone * 26) * light), 0, 255);
    return [r, g, b];
  }, 0);

  // 10b. Lush Himalayan Emerald Broadleaf Canopy Texture
  const greenLeafMap = makeLeafClusterTexture((tone, depth) => {
    const light = 0.56 + depth * 0.54;
    const r = THREE.MathUtils.clamp(Math.round((24 + tone * 48) * light), 0, 255);
    const g = THREE.MathUtils.clamp(Math.round((92 + tone * 78) * light), 0, 255);
    const b = THREE.MathUtils.clamp(Math.round((24 + tone * 34) * light), 0, 255);
    return [r, g, b];
  }, 701);

  // 10c. Serrated Tropical Chitwan Palm Frond Alpha-Cutout Texture
  const [palmC, pmCtx] = makeCanvas(S, S);
  pmCtx.clearRect(0, 0, S, S);
  pmCtx.strokeStyle = '#5c7c28';
  pmCtx.lineWidth = 6;
  pmCtx.lineCap = 'round';
  pmCtx.beginPath();
  pmCtx.moveTo(128, 252);
  pmCtx.lineTo(128, 12);
  pmCtx.stroke();
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const y = 240 - t * 222;
    const span = Math.sin(Math.pow(t, 0.7) * Math.PI) * 112 + 10;
    [-1, 1].forEach((side) => {
      const tipX = 128 + side * span;
      const tipY = y - 22 - (1 - t) * 14;
      const tone = hash2(i, side + 2, 64, 1553);
      pmCtx.fillStyle = `rgb(${Math.round(22 + tone * 36 + t * 24)}, ${Math.round(118 + tone * 52 + t * 28)}, ${Math.round(26 + tone * 18)})`;
      pmCtx.beginPath();
      pmCtx.moveTo(128, y + 3);
      pmCtx.quadraticCurveTo(128 + side * span * 0.55, y - 10, tipX, tipY);
      pmCtx.quadraticCurveTo(128 + side * span * 0.48, y + 4, 128, y - 3);
      pmCtx.closePath();
      pmCtx.fill();
    });
  }
  const palmFrondMap = finalizeTexture(palmC, true, maxAniso, 1, 1, true);

  // 11. Glowing Amber-Gold Boost Chevron Pad
  const [boostC, bCtx] = makeCanvas(S, S);
  bCtx.fillStyle = '#1f1b18';
  bCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#3f352c';
  bCtx.fillRect(0, 0, 18, S);
  bCtx.fillRect(238, 0, 18, S);
  for (let y = 20; y < 240; y += 64) {
    bCtx.fillStyle = '#f59e0b';
    bCtx.beginPath();
    bCtx.moveTo(32, y + 36);
    bCtx.lineTo(128, y);
    bCtx.lineTo(224, y + 36);
    bCtx.lineTo(224, y + 54);
    bCtx.lineTo(128, y + 18);
    bCtx.lineTo(32, y + 54);
    bCtx.closePath();
    bCtx.fill();

    bCtx.fillStyle = '#fef08a';
    bCtx.beginPath();
    bCtx.moveTo(64, y + 32);
    bCtx.lineTo(128, y + 8);
    bCtx.lineTo(192, y + 32);
    bCtx.lineTo(192, y + 40);
    bCtx.lineTo(128, y + 16);
    bCtx.lineTo(64, y + 40);
    bCtx.closePath();
    bCtx.fill();
  }
  const boostChevronMap = finalizeTexture(boostC, true, maxAniso, 1, 1);

  // 12. Woven Nepali Dhaka Cloth Texture + Thread Normal Map (Rabbit's Scarf)
  const [dhakaC, dCtx] = makeCanvas(S, S);
  dCtx.fillStyle = '#b91c1c';
  dCtx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 32) {
    for (let x = 0; x < S; x += 32) {
      dCtx.fillStyle = '#f59e0b';
      dCtx.beginPath();
      dCtx.moveTo(x + 16, y + 2);
      dCtx.lineTo(x + 30, y + 16);
      dCtx.lineTo(x + 16, y + 30);
      dCtx.lineTo(x + 2, y + 16);
      dCtx.closePath();
      dCtx.fill();
      dCtx.fillStyle = '#1e293b';
      dCtx.fillRect(x + 11, y + 11, 10, 10);
      dCtx.fillStyle = '#fef3c7';
      dCtx.fillRect(x + 14, y + 14, 4, 4);
    }
  }
  const dImg = dCtx.getImageData(0, 0, S, S);
  const dhakaHeights = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const warp = Math.sin(x * 1.45) * 0.5 + 0.5;
      const weft = Math.sin(y * 1.45) * 0.5 + 0.5;
      const weave = ((x + y) % 4 < 2 ? warp : weft) * 0.7 + 0.3;
      dhakaHeights[y * S + x] = weave;
      const idx = (y * S + x) * 4;
      const factor = 0.86 + weave * 0.2;
      dImg.data[idx] = THREE.MathUtils.clamp(Math.round(dImg.data[idx] * factor), 0, 255);
      dImg.data[idx + 1] = THREE.MathUtils.clamp(Math.round(dImg.data[idx + 1] * factor), 0, 255);
      dImg.data[idx + 2] = THREE.MathUtils.clamp(Math.round(dImg.data[idx + 2] * factor), 0, 255);
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  const dhakaScarfMap = finalizeTexture(dhakaC, true, maxAniso, 2, 1);
  const dhakaNormal = finalizeTexture(heightToNormalCanvas(dhakaHeights, S, 2.4), false, maxAniso, 2, 1);

  // 12b. Heavy-Duty PVC Expedition Inflatable Tub Shell (Ripstop Weave, Racing Stripes & Panel Weld Seams)
  const [tubC, tCtx] = makeCanvas(S, S);
  // u wraps around circumference (6x along tube), v wraps around cross-section (0..1)
  const tGrad = tCtx.createLinearGradient(0, 0, 0, S);
  tGrad.addColorStop(0.0, '#075985'); // underside
  tGrad.addColorStop(0.24, '#0284c7'); // lower side
  tGrad.addColorStop(0.46, '#0ea5e9'); // outer shoulder
  tGrad.addColorStop(0.54, '#38bdf8'); // sunlit top highlight
  tGrad.addColorStop(0.76, '#0284c7'); // inner shoulder
  tGrad.addColorStop(1.0, '#075985');
  tCtx.fillStyle = tGrad;
  tCtx.fillRect(0, 0, S, S);

  // Sporty Nepali crimson + alpine white + saffron gold expedition stripes along circumference
  tCtx.fillStyle = '#dc2626';
  tCtx.fillRect(0, 102, S, 12);
  tCtx.fillStyle = '#f8fafc';
  tCtx.fillRect(0, 114, S, 6);
  tCtx.fillStyle = '#f59e0b';
  tCtx.fillRect(0, 136, S, 6);

  // Ripstop woven PVC texture + radial heat-welded seam channels
  const tImg = tCtx.getImageData(0, 0, S, S);
  const tubHeights = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = (y * S + x) * 4;
      const ripX = Math.sin(x * 0.9) * 0.5 + 0.5;
      const ripY = Math.sin(y * 0.9) * 0.5 + 0.5;
      const weave = ripX * 0.5 + ripY * 0.5;
      // 2 radial seam trenches per tile (with repeatX = 6 -> 12 realistic air-chamber panels!)
      const seamDist = Math.min(x % 128, 128 - (x % 128));
      const seamDip = seamDist < 4 ? (4 - seamDist) / 4 : 0;
      const eqDist = Math.abs(y - 128);
      const eqBead = eqDist < 4 ? (4 - eqDist) / 4 : 0;
      const grain = hash2(x, y, S, 1601) * 0.14;
      const shade = 0.92 + weave * 0.08 - seamDip * 0.28 + eqBead * 0.08 - grain * 0.2;
      tImg.data[idx] = THREE.MathUtils.clamp(Math.round(tImg.data[idx] * shade), 0, 255);
      tImg.data[idx + 1] = THREE.MathUtils.clamp(Math.round(tImg.data[idx + 1] * shade), 0, 255);
      tImg.data[idx + 2] = THREE.MathUtils.clamp(Math.round(tImg.data[idx + 2] * shade), 0, 255);
      tubHeights[y * S + x] = THREE.MathUtils.clamp(0.5 + weave * 0.18 - seamDip * 0.45 + eqBead * 0.35, 0, 1);
    }
  }
  tCtx.putImageData(tImg, 0, 0);
  const tubMap = finalizeTexture(tubC, true, maxAniso, 6, 1);
  const tubNormal = finalizeTexture(heightToNormalCanvas(tubHeights, S, 3.5), false, maxAniso, 6, 1);

  // 12c. Braided Nylon Grab-Rope Texture + Normal Map
  const RS = 128;
  const [rpC, rpCtx] = makeCanvas(RS, RS);
  const rpImg = rpCtx.createImageData(RS, RS);
  const ropeHeights = new Float32Array(RS * RS);
  for (let y = 0; y < RS; y++) {
    for (let x = 0; x < RS; x++) {
      const braid = Math.sin((x * 0.25 + y * 0.35)) * 0.5 + 0.5;
      const braid2 = Math.cos((x * 0.25 - y * 0.35)) * 0.5 + 0.5;
      const h = THREE.MathUtils.clamp(braid * 0.55 + braid2 * 0.45, 0, 1);
      ropeHeights[y * RS + x] = h;
      const idx = (y * RS + x) * 4;
      rpImg.data[idx] = Math.round(188 + h * 58);
      rpImg.data[idx + 1] = Math.round(174 + h * 58);
      rpImg.data[idx + 2] = Math.round(142 + h * 52);
      rpImg.data[idx + 3] = 255;
    }
  }
  rpCtx.putImageData(rpImg, 0, 0);
  const ropeMap = finalizeTexture(rpC, true, maxAniso, 16, 1);
  const ropeNormal = finalizeTexture(heightToNormalCanvas(ropeHeights, RS, 3.6), false, maxAniso, 16, 1);

  // 13. Swayambhunath / Boudhanath Wisdom Eyes Texture for Stupa Harmika
  const [eyeC, stCtx] = makeCanvas(128, 128);
  stCtx.fillStyle = '#f59e0b';
  stCtx.fillRect(0, 0, 128, 128);
  stCtx.fillStyle = '#b45309';
  stCtx.fillRect(0, 0, 128, 10);
  stCtx.fillRect(0, 118, 128, 10);
  [36, 92].forEach((ex) => {
    stCtx.fillStyle = '#ffffff';
    stCtx.beginPath();
    stCtx.ellipse(ex, 50, 16, 8, 0, 0, Math.PI * 2);
    stCtx.fill();
    stCtx.strokeStyle = '#1e293b';
    stCtx.lineWidth = 2.5;
    stCtx.stroke();
    stCtx.fillStyle = '#1e3a8a';
    stCtx.beginPath();
    stCtx.arc(ex, 50, 6, 0, Math.PI * 2);
    stCtx.fill();
    stCtx.strokeStyle = '#1e293b';
    stCtx.lineWidth = 3;
    stCtx.beginPath();
    stCtx.arc(ex, 46, 18, Math.PI * 1.15, Math.PI * 1.85);
    stCtx.stroke();
  });
  stCtx.fillStyle = '#dc2626';
  stCtx.beginPath();
  stCtx.arc(64, 34, 5, 0, Math.PI * 2);
  stCtx.fill();
  stCtx.strokeStyle = '#1e293b';
  stCtx.lineWidth = 4;
  stCtx.beginPath();
  stCtx.arc(64, 72, 7, Math.PI, Math.PI * 2.2);
  stCtx.quadraticCurveTo(71, 86, 60, 96);
  stCtx.stroke();
  const stupaEyesMap = finalizeTexture(eyeC, true, maxAniso, 1, 1);

  // 14. Prayer Flag Woodblock Print Overlay
  const [pfC, pfCtx] = makeCanvas(64, 64);
  pfCtx.fillStyle = '#ffffff';
  pfCtx.fillRect(0, 0, 64, 64);
  pfCtx.strokeStyle = 'rgba(15, 23, 42, 0.42)';
  pfCtx.lineWidth = 2;
  pfCtx.strokeRect(5, 5, 54, 54);
  for (let l = 14; l <= 50; l += 9) {
    pfCtx.beginPath();
    pfCtx.moveTo(11, l);
    pfCtx.lineTo(53, l);
    pfCtx.stroke();
  }
  const prayerFlagMap = finalizeTexture(pfC, true, 1, 1, 1);

  // 15. Feathered Bubbly V-Wake Water/Snow Trail Alpha Map (opaque RGB for Three.js alphaMap green channel!)
  const [trC, trCtx] = makeCanvas(128, 128);
  trCtx.fillStyle = '#000000';
  trCtx.fillRect(0, 0, 128, 128);
  const trGrad = trCtx.createLinearGradient(0, 0, 128, 0);
  trGrad.addColorStop(0, 'rgba(255,255,255,0)');
  trGrad.addColorStop(0.14, 'rgba(255,255,255,0.72)');
  trGrad.addColorStop(0.28, 'rgba(255,255,255,0.28)');
  trGrad.addColorStop(0.5, 'rgba(255,255,255,0.10)');
  trGrad.addColorStop(0.72, 'rgba(255,255,255,0.28)');
  trGrad.addColorStop(0.86, 'rgba(255,255,255,0.72)');
  trGrad.addColorStop(1, 'rgba(255,255,255,0)');
  trCtx.fillStyle = trGrad;
  trCtx.fillRect(0, 0, 128, 128);

  // Subtle frothy sea-foam speckles breaking up the wake rails
  for (let i = 0; i < 160; i++) {
    const r1 = (Math.sin(i * 127.1 + 3.1) * 43758.5453) % 1;
    const r2 = (Math.sin(i * 311.7 + 7.4) * 43758.5453) % 1;
    const fx = Math.abs(r1) * 108 + 10;
    const fy = Math.abs(r2) * 120;
    const sideDist = Math.abs(fx - 64) / 56;
    const rad = 1.6 + (i % 4) * 1.4;
    trCtx.fillStyle = `rgba(255,255,255,${(0.18 + sideDist * 0.44).toFixed(2)})`;
    trCtx.beginPath();
    trCtx.arc(fx, fy, rad, 0, Math.PI * 2);
    trCtx.fill();
  }

  // Smooth RGB fade to black at front & tail ends so the wake dissolves seamlessly into the river
  const tailFade = trCtx.createLinearGradient(0, 0, 0, 128);
  tailFade.addColorStop(0.0, 'rgba(0,0,0,0.92)');
  tailFade.addColorStop(0.16, 'rgba(0,0,0,0.0)');
  tailFade.addColorStop(0.72, 'rgba(0,0,0,0.0)');
  tailFade.addColorStop(1.0, 'rgba(0,0,0,0.96)');
  trCtx.fillStyle = tailFade;
  trCtx.fillRect(0, 0, 128, 128);
  const trailAlphaMap = finalizeTexture(trC, false, 1, 1, 1, true);

  // 16. Soft Radial Contact Shadow
  const [shadC, sCtx] = makeCanvas(128, 128);
  const sGrad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(10, 15, 24, 0.62)');
  sGrad.addColorStop(0.6, 'rgba(10, 15, 24, 0.25)');
  sGrad.addColorStop(1, 'rgba(10, 15, 24, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = finalizeTexture(shadC, true, 1, 1, 1);

  // 17. Warm Luminous Honey-Chestnut Bunny Iris Texture (256x256, big soulful pupil + warm amber glow)
  const [irisC, iCtx] = makeCanvas(S, S);
  const iGrad = iCtx.createRadialGradient(128, 128, 28, 128, 128, 124);
  iGrad.addColorStop(0, '#120b08');
  iGrad.addColorStop(0.49, '#120b08');
  iGrad.addColorStop(0.53, '#d99642');
  iGrad.addColorStop(0.74, '#a66224');
  iGrad.addColorStop(0.91, '#633410');
  iGrad.addColorStop(1, '#361906');
  iCtx.fillStyle = iGrad;
  iCtx.fillRect(0, 0, S, S);
  // Delicate sunlit amber & warm honey radial iris shimmer
  for (let a = 0; a < 72; a++) {
    const rad = (a / 72) * Math.PI * 2;
    iCtx.strokeStyle = a % 2 === 0 ? 'rgba(255, 234, 185, 0.28)' : 'rgba(92, 44, 12, 0.2)';
    iCtx.lineWidth = a % 3 === 0 ? 1.8 : 1.0;
    iCtx.beginPath();
    iCtx.moveTo(128 + Math.cos(rad) * 64, 128 + Math.sin(rad) * 64);
    iCtx.lineTo(128 + Math.cos(rad) * 116, 128 + Math.sin(rad) * 116);
    iCtx.stroke();
  }
  // Soft warm lower-crescent bounce light inside the iris (signature cute animated movie eye glow!)
  const bounceGrad = iCtx.createRadialGradient(128, 184, 8, 128, 176, 68);
  bounceGrad.addColorStop(0, 'rgba(255, 232, 176, 0.42)');
  bounceGrad.addColorStop(1, 'rgba(255, 232, 176, 0)');
  iCtx.fillStyle = bounceGrad;
  iCtx.fillRect(0, 0, S, S);
  const bunnyIrisMap = finalizeTexture(irisC, true, maxAniso, 1, 1);

  // 17b. Soft Velvet Peach-Pink Inner Ear Gradient Texture
  const [earC, earCtx] = makeCanvas(128, 256);
  const earGrad = earCtx.createRadialGradient(64, 148, 8, 64, 148, 118);
  earGrad.addColorStop(0, '#f39ba6');
  earGrad.addColorStop(0.55, '#f9bcc4');
  earGrad.addColorStop(1, '#fdebec');
  earCtx.fillStyle = earGrad;
  earCtx.fillRect(0, 0, 128, 256);
  const bunnyInnerEarMap = finalizeTexture(earC, true, maxAniso, 1, 1, true);

  // 18. Soft Rosy Airbrushed Coral-Pink Cheek Blush
  const [blushC, blCtx] = makeCanvas(128, 128);
  const blGrad = blCtx.createRadialGradient(64, 64, 10, 64, 64, 58);
  blGrad.addColorStop(0, 'rgba(249, 138, 168, 0.72)');
  blGrad.addColorStop(0.55, 'rgba(249, 138, 168, 0.28)');
  blGrad.addColorStop(1, 'rgba(249, 138, 168, 0)');
  blCtx.fillStyle = blGrad;
  blCtx.fillRect(0, 0, 128, 128);
  const bunnyBlushMap = finalizeTexture(blushC, true, 1, 1, 1);

  // 19. High-Res Directional Plush Bunny Fur Albedo, Bump & Tangent Normal Map (256x256)
  const [furColC, fcCtx] = makeCanvas(S, S);
  const [furC, fCtx] = makeCanvas(S, S);
  const fcImg = fcCtx.createImageData(S, S);
  const fImg = fCtx.createImageData(S, S);
  const furHeights = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const clump = fbmTile(u, v, 8, 3, 1801);
      const strand = fbmTile(u * 4.5, v * 0.75, 24, 3, 1861);
      const micro = hash2(x, y, S, 1901);
      const h = THREE.MathUtils.clamp(clump * 0.35 + strand * 0.45 + micro * 0.2, 0, 1);
      furHeights[y * S + x] = h;

      // Soft warm ivory-snow fur color with subtle micro-strand depth (never harsh gray)
      const lum = 236 + h * 19;
      const idx = (y * S + x) * 4;
      fcImg.data[idx] = THREE.MathUtils.clamp(Math.round(lum), 0, 255);
      fcImg.data[idx + 1] = THREE.MathUtils.clamp(Math.round(lum - 2 + clump * 2), 0, 255);
      fcImg.data[idx + 2] = THREE.MathUtils.clamp(Math.round(lum - 5 + clump * 3), 0, 255);
      fcImg.data[idx + 3] = 255;

      const bv = Math.round(h * 255);
      fImg.data[idx] = bv;
      fImg.data[idx + 1] = bv;
      fImg.data[idx + 2] = bv;
      fImg.data[idx + 3] = 255;
    }
  }
  fcCtx.putImageData(fcImg, 0, 0);
  fCtx.putImageData(fImg, 0, 0);
  const bunnyFurMap = finalizeTexture(furColC, true, maxAniso, 3, 3);
  const bunnyFurBump = finalizeTexture(furC, false, maxAniso, 3, 3);
  const bunnyFurNormal = finalizeTexture(heightToNormalCanvas(furHeights, S, 2.1), false, maxAniso, 3, 3);

  // 19b. Chunky Ribbed Knit Yarn Texture + Normal Map (Momo Mouse scarf, Pema Penguin beanie & scarf)
  const [knitC, knitCtx] = makeCanvas(S, S);
  const knitImg = knitCtx.createImageData(S, S);
  const knitHeights = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const colPhase = (x / 16) * Math.PI * 2;
      const rib = Math.cos(colPhase) * 0.5 + 0.5;
      const stitchRow = (y + Math.abs(Math.sin(colPhase * 0.5)) * 6) % 12;
      const stitch = Math.sin((stitchRow / 12) * Math.PI);
      const fiber = hash2(x, y, S, 2027) * 0.14;
      const h = THREE.MathUtils.clamp(rib * 0.58 + stitch * 0.28 + fiber, 0, 1);
      knitHeights[y * S + x] = h;
      const lum = Math.round(178 + h * 76);
      const idx = (y * S + x) * 4;
      knitImg.data[idx] = lum;
      knitImg.data[idx + 1] = lum;
      knitImg.data[idx + 2] = lum;
      knitImg.data[idx + 3] = 255;
    }
  }
  knitCtx.putImageData(knitImg, 0, 0);
  const knitRibMap = finalizeTexture(knitC, true, maxAniso, 3, 2);
  const knitRibNormal = finalizeTexture(heightToNormalCanvas(knitHeights, S, 3.0), false, maxAniso, 3, 2);

  // 19c. Vivid Emerald Cat Iris Texture (Mitho Cat)
  const [catIrisC, ciCtx] = makeCanvas(S, S);
  const ciGrad = ciCtx.createRadialGradient(128, 128, 22, 128, 128, 124);
  ciGrad.addColorStop(0, '#07140d');
  ciGrad.addColorStop(0.36, '#07140d');
  ciGrad.addColorStop(0.45, '#d9f99d');
  ciGrad.addColorStop(0.62, '#22c55e');
  ciGrad.addColorStop(0.84, '#059669');
  ciGrad.addColorStop(1, '#064e3b');
  ciCtx.fillStyle = ciGrad;
  ciCtx.fillRect(0, 0, S, S);
  for (let a = 0; a < 72; a++) {
    const rad = (a / 72) * Math.PI * 2;
    ciCtx.strokeStyle = a % 2 === 0 ? 'rgba(217, 249, 157, 0.36)' : 'rgba(6, 78, 59, 0.28)';
    ciCtx.lineWidth = a % 3 === 0 ? 1.9 : 1.0;
    ciCtx.beginPath();
    ciCtx.moveTo(128 + Math.cos(rad) * 52, 128 + Math.sin(rad) * 52);
    ciCtx.lineTo(128 + Math.cos(rad) * 118, 128 + Math.sin(rad) * 118);
    ciCtx.stroke();
  }
  const ciBounce = ciCtx.createRadialGradient(128, 186, 6, 128, 180, 62);
  ciBounce.addColorStop(0, 'rgba(236, 252, 203, 0.55)');
  ciBounce.addColorStop(1, 'rgba(236, 252, 203, 0)');
  ciCtx.fillStyle = ciBounce;
  ciCtx.fillRect(0, 0, S, S);
  const emeraldIrisMap = finalizeTexture(catIrisC, true, maxAniso, 1, 1);

  // 19d. Glossy Glacier-Sapphire Penguin Iris Texture (Pema Penguin)
  const [penIrisC, piCtx] = makeCanvas(S, S);
  const piGrad = piCtx.createRadialGradient(128, 128, 22, 128, 128, 124);
  piGrad.addColorStop(0, '#070b14');
  piGrad.addColorStop(0.54, '#070b14');
  piGrad.addColorStop(0.62, '#3b82f6');
  piGrad.addColorStop(0.84, '#1e3a8a');
  piGrad.addColorStop(1, '#0c1428');
  piCtx.fillStyle = piGrad;
  piCtx.fillRect(0, 0, S, S);
  const piBounce = piCtx.createRadialGradient(128, 188, 6, 128, 180, 56);
  piBounce.addColorStop(0, 'rgba(186, 230, 253, 0.52)');
  piBounce.addColorStop(1, 'rgba(186, 230, 253, 0)');
  piCtx.fillStyle = piBounce;
  piCtx.fillRect(0, 0, S, S);
  const glacierIrisMap = finalizeTexture(penIrisC, true, maxAniso, 1, 1);

  // 19e. Traditional Golden-Amber & Crimson Nepali Woven Scarf Texture (rich saturated hues for bright sun)
  const [ambScarfC, asCtx] = makeCanvas(S, S);
  asCtx.fillStyle = '#c85a08';
  asCtx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 64) {
    asCtx.fillStyle = '#7f1d1d';
    asCtx.fillRect(0, y + 6, S, 12);
    asCtx.fillStyle = '#f59e0b';
    asCtx.fillRect(0, y + 20, S, 4);
    asCtx.fillStyle = '#92400e';
    asCtx.fillRect(0, y + 48, S, 7);
    for (let x = 0; x < S; x += 32) {
      asCtx.fillStyle = '#7f1d1d';
      asCtx.beginPath();
      asCtx.moveTo(x + 16, y + 24);
      asCtx.lineTo(x + 29, y + 35);
      asCtx.lineTo(x + 16, y + 46);
      asCtx.lineTo(x + 3, y + 35);
      asCtx.closePath();
      asCtx.fill();
      asCtx.fillStyle = '#f59e0b';
      asCtx.beginPath();
      asCtx.moveTo(x + 16, y + 29);
      asCtx.lineTo(x + 23, y + 35);
      asCtx.lineTo(x + 16, y + 41);
      asCtx.lineTo(x + 9, y + 35);
      asCtx.closePath();
      asCtx.fill();
      asCtx.fillStyle = '#0f172a';
      asCtx.fillRect(x + 14, y + 33, 4, 4);
    }
  }
  const amberScarfMap = finalizeTexture(ambScarfC, true, maxAniso, 2, 1);

  // 19f. Himalayan Teal & Gold Woven Scarf Texture (Kanchen Panda)
  const [tealScarfC, tsCtx] = makeCanvas(S, S);
  tsCtx.fillStyle = '#0d4a46';
  tsCtx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 64) {
    tsCtx.fillStyle = '#0f625c';
    tsCtx.fillRect(0, y, S, 24);
    tsCtx.fillStyle = '#d97706';
    tsCtx.fillRect(0, y + 8, S, 5);
    tsCtx.fillRect(0, y + 50, S, 5);
    for (let x = 0; x < S; x += 32) {
      tsCtx.fillStyle = '#f59e0b';
      tsCtx.beginPath();
      tsCtx.moveTo(x + 16, y + 20);
      tsCtx.lineTo(x + 28, y + 34);
      tsCtx.lineTo(x + 16, y + 48);
      tsCtx.lineTo(x + 4, y + 34);
      tsCtx.closePath();
      tsCtx.fill();
      tsCtx.fillStyle = '#082f2c';
      tsCtx.beginPath();
      tsCtx.moveTo(x + 16, y + 26);
      tsCtx.lineTo(x + 22, y + 34);
      tsCtx.lineTo(x + 16, y + 42);
      tsCtx.lineTo(x + 10, y + 34);
      tsCtx.closePath();
      tsCtx.fill();
    }
  }
  const tealScarfMap = finalizeTexture(tealScarfC, true, maxAniso, 2, 1);

  // 20. Everest Glacial Ice & Packed Alpine Snow Texture
  const [iceC, iceCtx] = makeCanvas(S, S);
  const iceImg = iceCtx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const drift = fbmTile(u, v, 5, 4, 2003);
      const crack = 1 - Math.abs(fbmTile(u * 1.4, v * 0.8, 9, 3, 2069) * 2 - 1);
      const sparkle = hash2(x, y, S, 2111) > 0.96 ? 18 : 0;
      const idx = (y * S + x) * 4;
      iceImg.data[idx] = THREE.MathUtils.clamp(Math.round(186 + drift * 58 - crack * 26 + sparkle), 0, 255);
      iceImg.data[idx + 1] = THREE.MathUtils.clamp(Math.round(218 + drift * 34 - crack * 8 + sparkle), 0, 255);
      iceImg.data[idx + 2] = THREE.MathUtils.clamp(Math.round(240 + drift * 15 + sparkle), 0, 255);
      iceImg.data[idx + 3] = 255;
    }
  }
  iceCtx.putImageData(iceImg, 0, 0);
  const everestIceMap = finalizeTexture(iceC, true, maxAniso, 3, 6);

  // 21. Chitwan Golden Jungle Sand & Emerald Moss Loam Texture
  const [sandC, snCtx] = makeCanvas(S, S);
  const snImg = snCtx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const macro = fbmTile(u, v, 5, 3, 2207);
      const grain = hash2(x, y, S, 2251) * 0.16;
      const t = macro * 0.84 + grain;
      const idx = (y * S + x) * 4;
      snImg.data[idx] = THREE.MathUtils.clamp(Math.round(145 + t * 68), 0, 255);
      snImg.data[idx + 1] = THREE.MathUtils.clamp(Math.round(128 + t * 64), 0, 255);
      snImg.data[idx + 2] = THREE.MathUtils.clamp(Math.round(78 + t * 44), 0, 255);
      snImg.data[idx + 3] = 255;
    }
  }
  snCtx.putImageData(snImg, 0, 0);
  const chitwanSandMap = finalizeTexture(sandC, true, maxAniso, 3, 6);

  // 22. China Imperial Red Palace Slate Courtyard Road (red/gold border + chiseled slate tiles)
  const [chinaC, chCtx] = makeCanvas(S, S);
  chCtx.fillStyle = '#2d3138';
  chCtx.fillRect(0, 0, S, S);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + off;
      const t = hash2(col + 12, row + 12, 32, 2311);
      const shade = Math.round(52 + t * 24);
      chCtx.fillStyle = `rgb(${shade + 4}, ${shade + 2}, ${shade + 8})`;
      chCtx.fillRect(x + 2, y + 2, 60, 28);
      chCtx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
      chCtx.lineWidth = 1;
      chCtx.strokeRect(x + 4, y + 4, 56, 24);
    }
  }
  // Crimson & gold imperial corridor borders + central lotus seam
  chCtx.fillStyle = '#991b1b';
  chCtx.fillRect(0, 0, 22, S);
  chCtx.fillRect(S - 22, 0, 22, S);
  chCtx.fillStyle = '#f59e0b';
  chCtx.fillRect(20, 0, 4, S);
  chCtx.fillRect(S - 24, 0, 4, S);
  chCtx.fillStyle = 'rgba(245, 158, 11, 0.35)';
  for (let y = 16; y < S; y += 64) {
    chCtx.fillRect(125, y, 6, 32);
  }
  const chinaCourtyardMap = finalizeTexture(chinaC, true, maxAniso, 1, 3);

  // 23. America Route 66 Dark Asphalt Highway (white shoulder lines + twin dashed golden center stripes)
  const [usC, usCtx] = makeCanvas(S, S);
  const usImg = usCtx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbmTile(x / S, y / S, 10, 3, 2417);
      const grit = hash2(x, y, S, 2441);
      const v = Math.round(34 + n * 18 + grit * 14);
      const idx = (y * S + x) * 4;
      usImg.data[idx] = v;
      usImg.data[idx + 1] = v + 2;
      usImg.data[idx + 2] = v + 6;
      usImg.data[idx + 3] = 255;
    }
  }
  usCtx.putImageData(usImg, 0, 0);
  // Crisp white shoulder lines
  usCtx.fillStyle = '#f1f5f9';
  usCtx.fillRect(14, 0, 6, S);
  usCtx.fillRect(S - 20, 0, 6, S);
  // Classic American twin yellow dashed highway divider stripes
  usCtx.fillStyle = '#facc15';
  for (let y = 8; y < S; y += 64) {
    usCtx.fillRect(121, y, 5, 38);
    usCtx.fillRect(130, y, 5, 38);
  }
  const americaHighwayMap = finalizeTexture(usC, true, maxAniso, 1, 3);

  // 24. India Jaipur Rose-Sandstone & Cream Marble Inlay Courtyard
  const [inC, inCtx] = makeCanvas(S, S);
  inCtx.fillStyle = '#9a4636';
  inCtx.fillRect(0, 0, S, S);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const off = (row % 2) * 24;
    for (let col = -1; col < 7; col++) {
      const x = col * 48 + off;
      const t = hash2(col + 5, row + 5, 32, 2503);
      const r = Math.round(176 + t * 34);
      const g = Math.round(92 + t * 24);
      const b = Math.round(76 + t * 20);
      inCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      inCtx.fillRect(x + 2, y + 2, 44, 28);
    }
  }
  // Ornate Mughal cream-marble center runner + marigold saffron trim
  inCtx.fillStyle = '#f5efe6';
  inCtx.fillRect(108, 0, 40, S);
  inCtx.fillStyle = '#f97316';
  inCtx.fillRect(16, 0, 6, S);
  inCtx.fillRect(S - 22, 0, 6, S);
  inCtx.fillStyle = '#b91c1c';
  for (let y = 16; y < S; y += 48) {
    inCtx.beginPath();
    inCtx.moveTo(128, y - 10);
    inCtx.lineTo(138, y);
    inCtx.lineTo(128, y + 10);
    inCtx.lineTo(118, y);
    inCtx.closePath();
    inCtx.fill();
  }
  const indiaPalaceMap = finalizeTexture(inC, true, maxAniso, 1, 3);

  // 25. Ultra-Detailed Minted 24K Gold Coin Face Albedo & Relief Bump Map
  const [coinC, cCtx] = makeCanvas(S, S);
  const [coinBC, cbCtx] = makeCanvas(S, S);
  const coinGrad = cCtx.createRadialGradient(112, 108, 12, 128, 128, 124);
  coinGrad.addColorStop(0, '#fef08a');
  coinGrad.addColorStop(0.35, '#fbbf24');
  coinGrad.addColorStop(0.78, '#d97706');
  coinGrad.addColorStop(1, '#92400e');
  cCtx.fillStyle = coinGrad;
  cCtx.fillRect(0, 0, S, S);

  cbCtx.fillStyle = '#505050';
  cbCtx.fillRect(0, 0, S, S);
  cbCtx.fillStyle = '#8a8a8a';
  cbCtx.beginPath();
  cbCtx.arc(128, 128, 118, 0, Math.PI * 2);
  cbCtx.fill();

  // Concentric brushed lathe grooves & chapter border rings
  for (let r = 34; r <= 116; r += 5) {
    cCtx.strokeStyle = r % 10 === 0 ? 'rgba(255,251,235,0.22)' : 'rgba(120,53,15,0.18)';
    cCtx.lineWidth = 1.2;
    cCtx.beginPath();
    cCtx.arc(128, 128, r, 0, Math.PI * 2);
    cCtx.stroke();
  }
  // Radial guilloché sunburst pattern
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    cCtx.strokeStyle = i % 2 === 0 ? 'rgba(254,240,138,0.28)' : 'rgba(146,64,14,0.2)';
    cCtx.lineWidth = 1.4;
    cCtx.beginPath();
    cCtx.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
    cCtx.lineTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94);
    cCtx.stroke();

    cbCtx.strokeStyle = i % 2 === 0 ? '#a8a8a8' : '#707070';
    cbCtx.lineWidth = 1.4;
    cbCtx.beginPath();
    cbCtx.moveTo(128 + Math.cos(a) * 36, 128 + Math.sin(a) * 36);
    cbCtx.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    cbCtx.stroke();
  }
  // Outer milled denticle pearls (36 embossed beads)
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const px = 128 + Math.cos(a) * 108;
    const py = 128 + Math.sin(a) * 108;
    cCtx.fillStyle = '#fef3c7';
    cCtx.beginPath();
    cCtx.arc(px, py, 3.2, 0, Math.PI * 2);
    cCtx.fill();
    cbCtx.fillStyle = '#f2f2f2';
    cbCtx.beginPath();
    cbCtx.arc(px, py, 3.4, 0, Math.PI * 2);
    cbCtx.fill();
  }
  // Outer & inner embossed chapter rings + micro-engraved tick marks
  [96, 76].forEach((rad, idx) => {
    cCtx.strokeStyle = idx === 0 ? '#78350f' : '#fef08a';
    cCtx.lineWidth = idx === 0 ? 3.5 : 2.5;
    cCtx.beginPath();
    cCtx.arc(128, 128, rad, 0, Math.PI * 2);
    cCtx.stroke();

    cbCtx.strokeStyle = '#ffffff';
    cbCtx.lineWidth = 3.5;
    cbCtx.beginPath();
    cbCtx.arc(128, 128, rad, 0, Math.PI * 2);
    cbCtx.stroke();
  });
  // Engraved mint lettering dots between outer and inner ring ("KHARAYO GOLD")
  cCtx.fillStyle = '#78350f';
  cCtx.font = 'bold 14px sans-serif';
  cCtx.textAlign = 'center';
  cCtx.textBaseline = 'middle';
  const mintChars = '★ KHARAYO ★ WORLD TOUR ★ ';
  for (let i = 0; i < mintChars.length; i++) {
    const a = (i / mintChars.length) * Math.PI * 2 - Math.PI / 2;
    cCtx.save();
    cCtx.translate(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    cCtx.rotate(a + Math.PI / 2);
    cCtx.fillText(mintChars[i], 0, 0);
    cCtx.restore();
  }
  const coinFaceMap = finalizeTexture(coinC, true, maxAniso, 1, 1, true);
  const coinFaceBump = finalizeTexture(coinBC, false, maxAniso, 1, 1, true);

  // 26. Multi-Lane Urban Downtown Boulevard Asphalt + Zebra Crosswalks & Sidewalk Curbs
  const [cityRdC, crCtx] = makeCanvas(S, S);
  const crImg = crCtx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbmTile(x / S, y / S, 12, 3, 2609);
      const grit = hash2(x, y, S, 2657);
      const isSidewalk = x < 24 || x >= S - 24;
      const v = isSidewalk ? Math.round(118 + n * 24 + grit * 14) : Math.round(28 + n * 16 + grit * 14);
      const idx = (y * S + x) * 4;
      crImg.data[idx] = v;
      crImg.data[idx + 1] = v + (isSidewalk ? 2 : 3);
      crImg.data[idx + 2] = v + (isSidewalk ? 6 : 10);
      crImg.data[idx + 3] = 255;
    }
  }
  crCtx.putImageData(crImg, 0, 0);
  // Sidewalk curb lines, concrete joint seams & storm drains
  crCtx.fillStyle = '#e2e8f0';
  crCtx.fillRect(22, 0, 4, S);
  crCtx.fillRect(S - 26, 0, 4, S);
  crCtx.fillStyle = '#0f172a';
  [52, 180].forEach((dy) => {
    crCtx.fillRect(26, dy, 5, 16);
    crCtx.fillRect(S - 31, dy, 5, 16);
  });
  crCtx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  for (let y = 0; y < S; y += 64) {
    crCtx.fillRect(0, y, 22, 2);
    crCtx.fillRect(S - 22, y, 22, 2);
  }
  // Subtle roadside bike-lane tint & lane line
  crCtx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  crCtx.fillRect(27, 0, 14, S);
  crCtx.fillRect(S - 41, 0, 14, S);
  crCtx.fillStyle = 'rgba(248, 250, 252, 0.65)';
  crCtx.fillRect(41, 0, 2, S);
  crCtx.fillRect(S - 43, 0, 2, S);
  // Twin amber center divider lines
  crCtx.fillStyle = '#facc15';
  crCtx.fillRect(123, 0, 3, S);
  crCtx.fillRect(130, 0, 3, S);
  // Crisp dashed white multi-lane markers
  crCtx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  for (let y = 12; y < S; y += 64) {
    crCtx.fillRect(80, y, 4, 34);
    crCtx.fillRect(172, y, 4, 34);
  }
  // Directional forward road arrow markings & iron manhole cover
  [60, 196].forEach((ax) => {
    crCtx.fillStyle = 'rgba(248, 250, 252, 0.55)';
    crCtx.fillRect(ax - 2, 92, 4, 24);
    crCtx.beginPath();
    crCtx.moveTo(ax, 78);
    crCtx.lineTo(ax - 8, 94);
    crCtx.lineTo(ax + 8, 94);
    crCtx.closePath();
    crCtx.fill();
  });
  crCtx.fillStyle = '#1e293b';
  crCtx.beginPath();
  crCtx.arc(102, 148, 6, 0, Math.PI * 2);
  crCtx.fill();
  crCtx.strokeStyle = '#475569';
  crCtx.lineWidth = 1.5;
  crCtx.stroke();
  // Pedestrian zebra crosswalk strip & stop bar
  crCtx.fillStyle = 'rgba(248, 250, 252, 0.82)';
  crCtx.fillRect(44, 198, S - 88, 3);
  for (let x = 44; x <= S - 54; x += 20) {
    crCtx.fillRect(x, 208, 11, 34);
  }
  const cityRoadMap = finalizeTexture(cityRdC, true, maxAniso, 1, 2);

  // 26b. Urban Concrete Paver Sidewalk + Tactile Yellow Safety Strip
  const [swC, swalkCtx] = makeCanvas(S, S);
  swalkCtx.fillStyle = '#64748b';
  swalkCtx.fillRect(0, 0, S, S);
  const tileSize = 32;
  for (let ty = 0; ty < S; ty += tileSize) {
    for (let tx = 0; tx < S; tx += tileSize) {
      const shade = 92 + Math.floor(hash2(tx / tileSize, ty / tileSize, 16, 2681) * 24);
      swalkCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      swalkCtx.fillRect(tx + 1, ty + 1, tileSize - 2, tileSize - 2);
    }
  }
  // Tactile yellow pedestrian strip near curb edge
  swalkCtx.fillStyle = '#eab308';
  swalkCtx.fillRect(10, 0, 12, S);
  swalkCtx.fillStyle = '#ca8a04';
  for (let y = 4; y < S; y += 8) {
    swalkCtx.fillRect(12, y, 8, 4);
  }
  const sidewalkMap = finalizeTexture(swC, true, maxAniso, 3, 6);

  // 26c. Ground-Floor City Storefront & Café Shop Windows (Albedo + Emissive)
  const [sfC, sfCtx] = makeCanvas(S, S);
  const [sfE, sfeCtx] = makeCanvas(S, S);
  sfCtx.fillStyle = '#1e293b';
  sfCtx.fillRect(0, 0, S, S);
  sfeCtx.fillStyle = '#000000';
  sfeCtx.fillRect(0, 0, S, S);
  const bayCount = 3;
  const bayW = S / bayCount;
  const shopLabels = ['CAFE', 'MART', 'TECH'];
  const shopSigns = ['#f97316', '#0ea5e9', '#ec4899'];
  for (let b = 0; b < bayCount; b++) {
    const bx = b * bayW;
    // Masonry piers + illuminated shop sign header
    sfCtx.fillStyle = '#334155';
    sfCtx.fillRect(bx, 0, 8, S);
    sfCtx.fillRect(bx + bayW - 8, 0, 8, S);
    sfCtx.fillStyle = shopSigns[b];
    sfCtx.fillRect(bx + 10, 18, bayW - 20, 32);
    sfeCtx.fillStyle = shopSigns[b];
    sfeCtx.fillRect(bx + 10, 18, bayW - 20, 32);
    sfCtx.fillStyle = '#ffffff';
    sfCtx.font = 'bold 16px sans-serif';
    sfCtx.textAlign = 'center';
    sfCtx.textBaseline = 'middle';
    sfCtx.fillText(shopLabels[b], bx + bayW * 0.5, 34);
    // Warm lit plate-glass display window & interior shelves
    sfCtx.fillStyle = b === 1 ? '#bae6fd' : '#fde68a';
    sfCtx.fillRect(bx + 12, 62, bayW - 24, S - 76);
    sfeCtx.fillStyle = b === 1 ? '#38bdf8' : '#f59e0b';
    sfeCtx.fillRect(bx + 12, 62, bayW - 24, S - 76);
    // Storefront glass door + interior furniture silhouettes
    sfCtx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    sfCtx.fillRect(bx + 16, 128, bayW - 32, 10);
    sfCtx.fillRect(bx + 16, 174, bayW - 32, 12);
    sfCtx.fillRect(bx + bayW * 0.56, 86, 22, S - 100);
    sfeCtx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    sfeCtx.fillRect(bx + 16, 128, bayW - 32, 10);
    sfeCtx.fillRect(bx + 16, 174, bayW - 32, 12);
  }
  const shopfrontMap = finalizeTexture(sfC, true, maxAniso, 2, 1, true);
  const shopfrontEmissiveMap = finalizeTexture(sfE, true, maxAniso, 2, 1, true);

  // 26d. Vertical Neon Blade Sign Texture ("METRO PLAZA 24H")
  const [vsC, vsCtx] = makeCanvas(128, 512);
  const vsGrad = vsCtx.createLinearGradient(0, 0, 0, 512);
  vsGrad.addColorStop(0, '#0f172a');
  vsGrad.addColorStop(0.5, '#1e1b4b');
  vsGrad.addColorStop(1, '#312e81');
  vsCtx.fillStyle = vsGrad;
  vsCtx.fillRect(0, 0, 128, 512);
  vsCtx.strokeStyle = '#38bdf8';
  vsCtx.lineWidth = 8;
  vsCtx.strokeRect(8, 8, 112, 496);
  vsCtx.fillStyle = '#facc15';
  vsCtx.fillRect(20, 24, 88, 36);
  vsCtx.fillStyle = '#0f172a';
  vsCtx.font = '900 22px sans-serif';
  vsCtx.textAlign = 'center';
  vsCtx.textBaseline = 'middle';
  vsCtx.fillText('24H', 64, 42);
  const vLetters = ['M', 'E', 'T', 'R', 'O', '★', 'C', 'I', 'T', 'Y'];
  vsCtx.fillStyle = '#f8fafc';
  vsCtx.font = '900 32px sans-serif';
  vLetters.forEach((ch, idx) => {
    vsCtx.fillStyle = ch === '★' ? '#facc15' : idx % 2 === 0 ? '#ffffff' : '#7dd3fc';
    vsCtx.fillText(ch, 64, 100 + idx * 40);
  });
  const verticalSignMap = finalizeTexture(vsC, true, maxAniso, 1, 1, true);

  // 27. Skyscraper Illuminated Window Grid (Albedo + Emissive Light Map)
  const [skyW, swCtx] = makeCanvas(S, S);
  const [skyE, seCtx] = makeCanvas(S, S);
  swCtx.fillStyle = '#1e293b';
  swCtx.fillRect(0, 0, S, S);
  seCtx.fillStyle = '#000000';
  seCtx.fillRect(0, 0, S, S);

  const cols = 8;
  const rows = 12;
  const cw = S / cols;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    // Concrete floor spandrel slab
    swCtx.fillStyle = '#334155';
    swCtx.fillRect(0, r * rh, S, 4);
    for (let c = 0; c < cols; c++) {
      const h = hash2(c, r, 32, 2801);
      const wx = c * cw + 4;
      const wy = r * rh + 6;
      const ww = cw - 8;
      const wh = rh - 9;

      if (h > 0.34) {
        const isWarm = h > 0.64;
        const isCyan = h > 0.44 && h <= 0.64;
        const albedoCol = isWarm ? '#fde68a' : isCyan ? '#bae6fd' : '#e0f2fe';
        const emitCol = isWarm ? '#f59e0b' : isCyan ? '#38bdf8' : '#fef08a';
        swCtx.fillStyle = albedoCol;
        swCtx.fillRect(wx, wy, ww, wh);
        seCtx.fillStyle = emitCol;
        seCtx.fillRect(wx, wy, ww, wh);
        // Window blind / interior desk silhouette for realism
        swCtx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        swCtx.fillRect(wx, wy + wh * 0.62, ww, wh * 0.38);
        seCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        seCtx.fillRect(wx, wy + wh * 0.62, ww, wh * 0.38);
      } else {
        // Dark reflective glass pane
        swCtx.fillStyle = '#0f172a';
        swCtx.fillRect(wx, wy, ww, wh);
        swCtx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        swCtx.fillRect(wx + 1, wy + 1, ww * 0.35, wh - 2);
      }
    }
  }
  const skyscraperMap = finalizeTexture(skyW, true, maxAniso, 2, 3);
  const skyscraperEmissiveMap = finalizeTexture(skyE, true, maxAniso, 2, 3);

  // 27b. Pitched Roof Shingle / Terracotta Slate Tile Texture
  const [rfC, rfCtx] = makeCanvas(S, S);
  rfCtx.fillStyle = '#475569';
  rfCtx.fillRect(0, 0, S, S);
  const rfRows = 10;
  const rfCols = 8;
  const rfH = S / rfRows;
  const rfW = S / rfCols;
  for (let r = 0; r < rfRows; r++) {
    const off = (r % 2) * (rfW * 0.5);
    for (let c = -1; c <= rfCols; c++) {
      const tx = c * rfW + off;
      const ty = r * rfH;
      const shade = 148 + Math.round(hash2(c + 10, r + 10, 32, 2903) * 48);
      rfCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 8})`;
      rfCtx.fillRect(tx + 1, ty + 1, rfW - 2, rfH - 3);
      rfCtx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      rfCtx.fillRect(tx, ty + rfH - 4, rfW, 4);
      rfCtx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      rfCtx.fillRect(tx + 2, ty + 2, rfW - 4, 3);
    }
  }
  const roofTileMap = finalizeTexture(rfC, true, maxAniso, 3, 2);

  // 27c. Residential Townhouse & Apartment Shuttered Window Facade (Albedo + Emissive)
  const [resC, resCtx] = makeCanvas(S, S);
  const [resE, reseCtx] = makeCanvas(S, S);
  resCtx.fillStyle = '#e7dfd5';
  resCtx.fillRect(0, 0, S, S);
  reseCtx.fillStyle = '#000000';
  reseCtx.fillRect(0, 0, S, S);
  const rCols = 4;
  const rRows = 4;
  const rcW = S / rCols;
  const rrH = S / rRows;
  for (let r = 0; r < rRows; r++) {
    // Concrete floor slab belt course + drip shadow
    resCtx.fillStyle = '#cbd5e1';
    resCtx.fillRect(0, r * rrH, S, 6);
    resCtx.fillStyle = 'rgba(30, 41, 59, 0.16)';
    resCtx.fillRect(0, r * rrH + 6, S, 4);
    for (let c = 0; c < rCols; c++) {
      const wx = c * rcW + 12;
      const wy = r * rrH + 14;
      const ww = rcW - 24;
      const wh = rrH - 22;
      // Wood/dark frame + shutters
      resCtx.fillStyle = '#475569';
      resCtx.fillRect(wx - 4, wy - 3, ww + 8, wh + 6);
      resCtx.fillStyle = '#334155';
      resCtx.fillRect(wx - 7, wy, 5, wh);
      resCtx.fillRect(wx + ww + 2, wy, 5, wh);

      const lit = hash2(c, r, 16, 2957) > 0.36;
      if (lit) {
        const warm = hash2(c + 3, r + 5, 16, 2971) > 0.4;
        resCtx.fillStyle = warm ? '#fde68a' : '#e0f2fe';
        resCtx.fillRect(wx, wy, ww, wh);
        reseCtx.fillStyle = warm ? '#f59e0b' : '#38bdf8';
        reseCtx.fillRect(wx, wy, ww, wh);
        // Window muntin crossbars + curtain drape
        resCtx.fillStyle = '#334155';
        resCtx.fillRect(wx + ww * 0.48, wy, 3, wh);
        resCtx.fillRect(wx, wy + wh * 0.48, ww, 3);
        reseCtx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        reseCtx.fillRect(wx + ww * 0.48, wy, 3, wh);
        reseCtx.fillRect(wx, wy + wh * 0.48, ww, 3);
        reseCtx.fillRect(wx, wy, ww * 0.25, wh * 0.72);
      } else {
        resCtx.fillStyle = '#1e293b';
        resCtx.fillRect(wx, wy, ww, wh);
        resCtx.fillStyle = 'rgba(186, 230, 253, 0.22)';
        resCtx.fillRect(wx + 2, wy + 2, ww * 0.36, wh - 4);
      }
      // Stone sill ledge
      resCtx.fillStyle = '#94a3b8';
      resCtx.fillRect(wx - 6, wy + wh + 2, ww + 12, 4);
    }
  }
  const residentialFacadeMap = finalizeTexture(resC, true, maxAniso, 2, 2);
  const residentialEmissiveMap = finalizeTexture(resE, true, maxAniso, 2, 2);

  // 28. Giant Country & Main City Glowing Light Boards (Billboards)
  const makeBillboard = (
    bgA: string,
    bgB: string,
    border: string,
    badge: string,
    headline: string,
    sub: string,
    accent: string
  ): THREE.CanvasTexture => {
    const [bc, ctx] = makeCanvas(512, 256);
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, bgA);
    grad.addColorStop(1, bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle LED pixel scanlines + diagonal light sweep
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(310, 0);
    ctx.lineTo(440, 0);
    ctx.lineTo(290, 256);
    ctx.lineTo(160, 256);
    ctx.closePath();
    ctx.fill();

    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, y, 512, 2);
    }

    // Glowing perimeter neon border
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 472, 216);

    // Top-left glowing badge pill
    ctx.fillStyle = accent;
    ctx.fillRect(36, 36, 175, 36);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, 123, 55);

    // Stylized mini metro skyline / signal bars on right
    ctx.fillStyle = border;
    [390, 412, 434, 456].forEach((bx, i) => {
      const h = 42 + ((i * 29) % 58);
      ctx.globalAlpha = 0.38;
      ctx.fillRect(bx, 180 - h, 16, h);
    });
    ctx.globalAlpha = 1;

    // Bold billboard headline & subtitle
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(headline, 36, 132);

    ctx.fillStyle = border;
    ctx.font = 'bold 25px sans-serif';
    ctx.fillText(sub, 36, 188);

    return finalizeTexture(bc, true, maxAniso, 1, 1, true);
  };

  const billboardMaps = {
    city: makeBillboard('#0f172a', '#1e1b4b', '#38bdf8', 'METRO EXPRESS', 'MAIN CITY', '24/7 SKYLINE & RAIL', '#facc15'),
    lake: makeBillboard('#1e293b', '#7f1d1d', '#fbbf24', 'VISIT NEPAL', 'KATHMANDU', 'POKHARA · HIMALAYA', '#38bdf8'),
    china: makeBillboard('#450a0a', '#7f1d1d', '#facc15', 'SHANGHAI METRO', 'NEON PALACE', 'HIGH-SPEED RAIL HUB', '#ef4444'),
    india: makeBillboard('#0c4a6e', '#312e81', '#fb923c', 'VANDE METRO', 'MUMBAI · TAJ', 'ROYAL CITY EXPRESS', '#facc15'),
    america: makeBillboard('#172554', '#3b0764', '#f43f5e', 'TIMES SQUARE', 'DOWNTOWN USA', 'ROUTE 66 GRAND RAIL', '#38bdf8'),
  };

  return {
    waterMap,
    waterBump,
    waterNormal,
    alpineGrassMap,
    alpineGrassBump,
    alpineGrassNormal,
    mustardGrassMap,
    mustangEarthMap,
    everestIceMap,
    chitwanSandMap,
    stoneRoadMap,
    stoneBump,
    stoneNormal,
    chinaCourtyardMap,
    americaHighwayMap,
    indiaPalaceMap,
    woodPlankMap,
    woodBump,
    woodNormal,
    brickWallMap,
    rockBump,
    rockNormal,
    pineBranchMap,
    autumnLeafMap,
    greenLeafMap,
    palmFrondMap,
    boostChevronMap,
    dhakaScarfMap,
    dhakaNormal,
    tubMap,
    tubNormal,
    ropeMap,
    ropeNormal,
    stupaEyesMap,
    prayerFlagMap,
    trailAlphaMap,
    contactShadowMap,
    bunnyIrisMap,
    bunnyInnerEarMap,
    bunnyBlushMap,
    bunnyFurMap,
    bunnyFurBump,
    bunnyFurNormal,
    knitRibMap,
    knitRibNormal,
    emeraldIrisMap,
    glacierIrisMap,
    amberScarfMap,
    tealScarfMap,
    coinFaceMap,
    coinFaceBump,
    cityRoadMap,
    sidewalkMap,
    shopfrontMap,
    shopfrontEmissiveMap,
    verticalSignMap,
    skyscraperMap,
    skyscraperEmissiveMap,
    roofTileMap,
    residentialFacadeMap,
    residentialEmissiveMap,
    billboardMaps,
    dispose: () => {
      waterMap.dispose();
      waterBump.dispose();
      waterNormal.dispose();
      alpineGrassMap.dispose();
      alpineGrassBump.dispose();
      alpineGrassNormal.dispose();
      mustardGrassMap.dispose();
      mustangEarthMap.dispose();
      everestIceMap.dispose();
      chitwanSandMap.dispose();
      stoneRoadMap.dispose();
      stoneBump.dispose();
      stoneNormal.dispose();
      chinaCourtyardMap.dispose();
      americaHighwayMap.dispose();
      indiaPalaceMap.dispose();
      woodPlankMap.dispose();
      woodBump.dispose();
      woodNormal.dispose();
      brickWallMap.dispose();
      rockBump.dispose();
      rockNormal.dispose();
      pineBranchMap.dispose();
      autumnLeafMap.dispose();
      greenLeafMap.dispose();
      palmFrondMap.dispose();
      boostChevronMap.dispose();
      dhakaScarfMap.dispose();
      dhakaNormal.dispose();
      tubMap.dispose();
      tubNormal.dispose();
      ropeMap.dispose();
      ropeNormal.dispose();
      stupaEyesMap.dispose();
      prayerFlagMap.dispose();
      trailAlphaMap.dispose();
      contactShadowMap.dispose();
      bunnyIrisMap.dispose();
      bunnyInnerEarMap.dispose();
      bunnyBlushMap.dispose();
      bunnyFurMap.dispose();
      bunnyFurBump.dispose();
      bunnyFurNormal.dispose();
      knitRibMap.dispose();
      knitRibNormal.dispose();
      emeraldIrisMap.dispose();
      glacierIrisMap.dispose();
      amberScarfMap.dispose();
      tealScarfMap.dispose();
      coinFaceMap.dispose();
      coinFaceBump.dispose();
      cityRoadMap.dispose();
      sidewalkMap.dispose();
      shopfrontMap.dispose();
      shopfrontEmissiveMap.dispose();
      verticalSignMap.dispose();
      skyscraperMap.dispose();
      skyscraperEmissiveMap.dispose();
      roofTileMap.dispose();
      residentialFacadeMap.dispose();
      residentialEmissiveMap.dispose();
      billboardMaps.city.dispose();
      billboardMaps.lake.dispose();
      billboardMaps.china.dispose();
      billboardMaps.india.dispose();
      billboardMaps.america.dispose();
    },
  };
}
