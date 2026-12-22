import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ProceduralTextureSet } from './textures';
import type { CharacterId } from './types';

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

export function createRabbitSledRig(textures: ProceduralTextureSet): RabbitSledRig {
  return createCuteHeroRig(textures, 'rabbit');
}

export function createCuteHeroRig(
  textures: ProceduralTextureSet,
  characterId: CharacterId = 'rabbit'
): RabbitSledRig {
  const root = new THREE.Group();
  const sledGroup = new THREE.Group();
  const rabbitGroup = new THREE.Group();
  const bodyMaterials: THREE.MeshStandardMaterial[] = [];

  // 1. Heavy-Duty Expedition Inflatable Tub Sled (12 Air-Chamber Lobes, Welds, Patches, Grommets, Draped Rope & Water Droplets)
  const sledThemeMap: Record<CharacterId, { rim: number; seat: number; pad: number; stripe: number }> = {
    rabbit: { rim: 0xffffff, seat: 0x0b3957, pad: 0x0e4769, stripe: 0xef4444 },
    mouse: { rim: 0xf59e0b, seat: 0x78350f, pad: 0xb45309, stripe: 0xfef08a },
    cat: { rim: 0x14b8a6, seat: 0x115e59, pad: 0x0f766e, stripe: 0xfde047 },
    penguin: { rim: 0xef4444, seat: 0x1e293b, pad: 0x991b1b, stripe: 0xe0f2fe },
    dog: { rim: 0x2563eb, seat: 0x1e3a8a, pad: 0x1d4ed8, stripe: 0xfacc15 },
    cow: { rim: 0xec4899, seat: 0x831843, pad: 0x9d174d, stripe: 0xfff1f2 },
    red_panda: { rim: 0x16a34a, seat: 0x14532d, pad: 0x15803d, stripe: 0xfbbf24 },
  };
  const sledTheme = sledThemeMap[characterId];

  const sledRimMat = new THREE.MeshPhysicalMaterial({
    map: characterId === 'rabbit' ? textures.tubMap : null,
    normalMap: textures.tubNormal,
    normalScale: new THREE.Vector2(0.88, 0.88),
    color: sledTheme.rim,
    roughness: 0.2,
    metalness: 0.05,
    clearcoat: 0.84,
    clearcoatRoughness: 0.12,
  });
  const sledSeatMat = new THREE.MeshStandardMaterial({
    color: sledTheme.seat,
    normalMap: textures.tubNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.78,
    metalness: 0.04,
  });
  const rubberTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    normalMap: textures.tubNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.64,
    metalness: 0.06,
  });
  const patchMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.82,
  });
  const steelRingMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.86,
  });
  const handleMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.34,
    metalness: 0.1,
    clearcoat: 0.25,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    map: textures.ropeMap,
    normalMap: textures.ropeNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: 0xffffff,
    roughness: 0.88,
  });
  const dropletMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });

  // Deform TorusGeometry slightly along 12 radial panel weld seams so chambers puff organically
  const rimGeo = new THREE.TorusGeometry(0.72, 0.216, 22, 48);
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
    const puff = -0.011 + chamberWave * 0.015;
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

  // Sport racing stripe band on non-rabbit custom sleds so every tub has vivid multi-tone detail
  if (characterId !== 'rabbit') {
    const stripeMat = new THREE.MeshPhysicalMaterial({
      color: sledTheme.stripe,
      roughness: 0.25,
      clearcoat: 0.75,
    });
    const topStripe = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.038, 8, 48), stripeMat);
    topStripe.rotation.x = Math.PI / 2;
    topStripe.scale.set(1, 1, 0.22);
    topStripe.position.y = 0.432;
    sledGroup.add(topStripe);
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

  const packPlateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
  const tubeCrimsonMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    roughness: 0.22,
    metalness: 0.4,
    clearcoat: 0.85,
  });
  const coneGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.82 });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.9 });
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

  // Horizontal copper cross-manifold pipes connecting twin tanks
  [-0.14, 0.14].forEach((py) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), copperThroatMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, py, 0.09);
    rocketPack.add(pipe);
  });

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

    // Swept aerodynamic delta winglet + glowing navigation tip light
    const winglet = new THREE.Mesh(wingletGeo, tubeCrimsonMat);
    winglet.scale.x = side;
    winglet.position.set(side * 0.08, -0.02, -0.016);
    winglet.rotation.y = side * 0.12;
    thr.add(winglet);

    const navTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 10, 8),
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
    emissiveIntensity: 0.44,
    roughness: 0.2,
    metalness: 0.74,
    clearcoat: 0.92,
  });
  const wingFeatherMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.3,
    roughness: 0.28,
    metalness: 0.24,
  });
  const wingTipGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const wingGemMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const wingTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.32, metalness: 0.65 });

  // Central sculpted royal-gold & cobalt flight harness crest with glowing sky crystal
  const crestBack = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 1), wingGoldMat);
  crestBack.scale.set(0.95, 1.35, 0.48);
  gliderWings.add(crestBack);

  const crestTrim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 20), wingTrimMat);
  crestTrim.scale.set(0.9, 1.25, 0.8);
  crestTrim.position.z = 0.06;
  gliderWings.add(crestTrim);

  const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), wingGemMat);
  crestGem.scale.set(0.85, 1.25, 0.55);
  crestGem.position.z = 0.095;
  gliderWings.add(crestGem);

  const crestHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.015, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.72 })
  );
  crestHalo.position.z = 0.02;
  gliderWings.add(crestHalo);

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

    // Tier 1: 6 long sweeping sculpted primary flight feathers with glowing golden tips
    for (let f = 0; f < 6; f++) {
      const len = 1.24 - f * 0.135;
      const feather = new THREE.Mesh(makeFeatherGeo(len, 0.22 - f * 0.012), f % 2 === 0 ? wingFeatherMat : wingGoldMat);
      feather.scale.x = side;
      feather.position.set(side * (0.14 + f * 0.055), 0.12 - f * 0.088, -0.01 + f * 0.008);
      feather.rotation.z = side * (0.28 - f * 0.165);
      wing.add(feather);

      if (f < 3) {
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), wingTipGlowMat);
        const angle = side * (0.28 - f * 0.165);
        tip.position.set(
          feather.position.x + Math.cos(angle) * side * (len * 0.96),
          feather.position.y + Math.sin(angle) * len * 0.96,
          feather.position.z + 0.018
        );
        wing.add(tip);
      }
    }

    // Tier 2: 4 shorter overlapping cream-gold secondary covert feathers for rich depth
    for (let c = 0; c < 4; c++) {
      const clen = 0.68 - c * 0.07;
      const covert = new THREE.Mesh(makeFeatherGeo(clen, 0.18), c % 2 === 0 ? wingGoldMat : wingFeatherMat);
      covert.scale.x = side;
      covert.position.set(side * (0.1 + c * 0.08), 0.08 - c * 0.06, 0.036 + c * 0.004);
      covert.rotation.z = side * (0.24 - c * 0.15);
      wing.add(covert);
    }

    // Sparkling cyan wind-crystal accent along wingtip
    const tipCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), wingGemMat);
    tipCrystal.scale.set(1.5, 0.55, 0.55);
    tipCrystal.position.set(side * 1.32, 0.25, 0.02);
    tipCrystal.rotation.z = side * 0.22;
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

export function createNepaliGate(textures: ProceduralTextureSet, width = 8.4): THREE.Group {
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

    // Angled carved Tundal roof strut
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.22), carvedWoodMat);
    strut.position.set(px - Math.sign(px) * 0.45, 5.75, 0);
    strut.rotation.z = Math.sign(px) * 0.65;
    group.add(strut);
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

  // Sloped Nepali Pagoda Tile Roof + Golden Gajur Finial
  const roofLower = new THREE.Mesh(new THREE.BoxGeometry(width + 3.0, 0.24, 1.55), roofMat);
  roofLower.position.set(0, 6.66, 0);
  roofLower.castShadow = true;
  group.add(roofLower);

  const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(width + 2.2, 0.24, 0.85), roofMat);
  roofRidge.position.set(0, 6.88, 0);
  group.add(roofRidge);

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

  return group;
}

export function createNepaliHouse(
  textures: ProceduralTextureSet,
  width = 5.4,
  length = 10,
  roofY = 3.2,
  roadsideDecor = false
): THREE.Group {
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

  return group;
}

export function createStupa(textures?: ProceduralTextureSet): THREE.Group {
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

  return group;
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

  // Sweeping multi-feather iridescent rooster tail plumes
  [-0.24, 0, 0.24].forEach((yaw, i) => {
    const plume = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.052, 0.32 + (i === 1 ? 0.08 : 0), 5, 8),
      i === 1 ? tailTealMat : wingMat
    );
    plume.position.set(yaw * 0.35, 0.68 + (i === 1 ? 0.06 : 0), 0.42);
    plume.rotation.x = -0.82;
    plume.rotation.z = -yaw;
    group.add(plume);
  });

  // Expressive head + scalloped 3-lobe comb + twin wattles + curved beak + gleaming eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), featherMat);
  head.position.set(0, 0.77, -0.22);
  group.add(head);

  [-0.05, 0, 0.05].forEach((cz, idx) => {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.048 + (idx === 1 ? 0.014 : 0), 8, 8), combMat);
    lobe.scale.set(0.65, 1.25, 0.9);
    lobe.position.set(0, 0.94 + (idx === 1 ? 0.03 : 0), -0.21 + cz);
    group.add(lobe);
  });

  [-0.035, 0.035].forEach((wx) => {
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), combMat);
    wattle.scale.set(0.7, 1.3, 0.8);
    wattle.position.set(wx, 0.64, -0.34);
    group.add(wattle);
  });

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.16, 7), beakMat);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.75, -0.41);
  group.add(beak);

  [-0.125, 0.125].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(ex, 0.81, -0.32);
    group.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), glintMat);
    glint.position.set(ex + Math.sign(ex) * 0.01, 0.822, -0.344);
    group.add(glint);
  });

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

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 8), bellMat);
  bell.position.set(0, 0.69, -0.58);
  group.add(bell);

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

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.19, 10), bellMat);
  bell.position.set(0, 0.62, -0.8);
  group.add(bell);

  return group;
}

export function createCar(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const palette = [
    { body: 0xf8fafc, roof: 0xfacc15, taxi: true, suv: false }, // Kathmandu / World Taxi
    { body: 0xdc2626, roof: 0xdc2626, taxi: false, suv: true }, // Crimson Mountain SUV
    { body: 0x0284c7, roof: 0x0369a1, taxi: false, suv: false }, // Cobalt Sport Sedan
  ][variant % 3];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: palette.body,
    roughness: 0.18,
    metalness: 0.38,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  const roofMat = new THREE.MeshPhysicalMaterial({
    color: palette.roof,
    roughness: 0.22,
    metalness: 0.26,
    clearcoat: 0.85,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    roughness: 0.06,
    metalness: 0.35,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32, metalness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  const plateMat = new THREE.MeshStandardMaterial({ color: palette.taxi ? 0xfacc15 : 0xf8fafc, roughness: 0.45 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.0,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.48,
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

  // Dark inner chassis floor & wheel-well liners so wheel arches have authentic depth
  const underChassis = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.16, 1.36), trimMat);
  underChassis.position.set(0, 0.32, 0);
  group.add(underChassis);

  // 2. Sculpted Greenhouse Cabin + Interior Seats, Dashboard & Steering Wheel visible through Tinted Glass
  const cabinLen = palette.suv ? 2.02 : 1.56;
  const cabinX = palette.suv ? -0.44 : -0.22;

  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 1.18), trimMat);
  dash.position.set(cabinX + cabinLen * 0.28, 1.0, 0);
  group.add(dash);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 6, 14), trimMat);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = -0.35;
  steeringWheel.position.set(cabinX + cabinLen * 0.18, 1.1, 0.32);
  group.add(steeringWheel);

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

  // Twin Windshield Wipers + Black A/B/C Pillars & Solid Roof Cap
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

    // Chrome door handles & recessed door seam strip
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), chromeMat);
    handle.position.set(cabinX + 0.16, 0.82, Math.sign(pz) * 0.81);
    group.add(handle);

    const sideMirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.18), bodyMat);
    sideMirror.position.set(cabinX + cabinLen * 0.44, 0.98, Math.sign(pz) * 0.82);
    group.add(sideMirror);
  });

  // 3. Detailed Front Grille Slats, Air Dam, Bumpers, License Plates & Twin Exhausts
  const grilleHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.78), trimMat);
  grilleHousing.position.set(1.78, 0.61, 0);
  group.add(grilleHousing);

  [-0.07, 0, 0.07].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.74), chromeMat);
    slat.position.set(1.79, 0.61 + gy, 0);
    group.add(slat);
  });

  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), chromeMat);
  emblem.rotation.z = Math.PI / 2;
  emblem.position.set(1.83, 0.63, 0);
  group.add(emblem);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.17, 1.62), trimMat);
  frontBumper.position.set(1.76, 0.34, 0);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 1.62), trimMat);
  rearBumper.position.set(-1.76, 0.34, 0);
  group.add(rearBumper);

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.44), plateMat);
  frontPlate.position.set(1.84, 0.36, 0);
  group.add(frontPlate);

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.44), plateMat);
  rearPlate.position.set(-1.84, 0.56, 0);
  group.add(rearPlate);

  // Twin chrome exhaust tailpipes
  [-0.46, -0.34].forEach((ez) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 10), chromeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-1.82, 0.25, ez);
    group.add(pipe);
  });

  // Multi-element Headlights + Fog Lamps + Rear Brake Clusters
  [-0.56, 0.56].forEach((lz) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.28), headlightMat);
    hl.position.set(1.76, 0.66, lz);
    group.add(hl);

    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.11), amberMat);
    blinker.position.set(1.74, 0.66, lz + Math.sign(lz) * 0.16);
    group.add(blinker);

    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), headlightMat);
    fog.rotation.z = Math.PI / 2;
    fog.position.set(1.81, 0.38, lz * 0.96);
    group.add(fog);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.32), tailLightMat);
    tl.position.set(-1.76, 0.69, lz);
    group.add(tl);
  });

  // Variant Toppers (Taxi Sign / SUV Roof Rails & Spare Tire / Sport Trunk Lip & Shark Fin)
  const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), trimMat);
  antenna.position.set(cabinX - cabinLen * 0.35, 1.49, 0);
  group.add(antenna);

  if (palette.taxi) {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.52), headlightMat);
    sign.position.set(-0.1, 1.52, 0);
    group.add(sign);
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.6), amberMat);
    sideAccent.position.set(0, 0.72, 0);
    group.add(sideAccent);
  } else if (palette.suv) {
    [-0.52, 0.52].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.07), chromeMat);
      rail.position.set(-0.44, 1.47, rz);
      group.add(rail);
    });
    const rearSpare = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16), tireMat);
    rearSpare.rotation.z = Math.PI / 2;
    rearSpare.position.set(-1.84, 0.76, 0);
    group.add(rearSpare);
  } else {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 1.42), roofMat);
    spoiler.position.set(-1.62, 1.04, 0);
    group.add(spoiler);
  }

  // 4. Realistic 5-Spoke Alloy Wheels + Brake Disc Rotors + Red Brake Calipers + Flared Fender Arches
  [-1.02, 1.04].forEach((wx) => {
    [-0.74, 0.74].forEach((wz) => {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, 0.33, wz);

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20), tireMat);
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
      }

      const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.275, 10), trimMat);
      centerCap.rotation.x = Math.PI / 2;
      wheelGroup.add(centerCap);

      // Matte dark fender flare arch framing each wheel
      const flare = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.04, 6, 16, Math.PI), trimMat);
      flare.position.set(0, 0, Math.sign(wz) * 0.08);
      wheelGroup.add(flare);

      group.add(wheelGroup);
    });
  });

  return group;
}

export function createMotorbike(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const tankColors = [0xdc2626, 0x15803d, 0x2563eb];
  const tankMat = new THREE.MeshPhysicalMaterial({
    color: tankColors[variant % 3],
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.9,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.72 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.95,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.8,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: variant % 2 === 0 ? 0xf8fafc : 0xf59e0b,
    roughness: 0.16,
    clearcoat: 0.9,
  });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.65 });

  // Front & rear spoked wheels + disc brakes + fenders (faces +X)
  [-0.76, 0.78].forEach((wx, idx) => {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 10, 18), tireMat);
    tire.position.set(wx, 0.35, 0);
    group.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), chromeMat);
    rim.position.set(wx, 0.35, 0);
    group.add(rim);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12), chromeMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(wx, 0.35, 0);
    group.add(disc);

    // Curved mudguard fender
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.045, 6, 12, Math.PI * 0.55), tankMat);
    fender.position.set(wx, 0.36, 0);
    fender.rotation.z = idx === 1 ? 0.35 : 0.7;
    group.add(fender);
  });

  // Twin-tube chassis + engine cooling block + curved chrome exhaust muffler
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.34), chromeMat);
  engine.position.set(-0.04, 0.48, 0);
  engine.castShadow = true;
  group.add(engine);

  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.24), frameMat);
  swingarm.position.set(-0.36, 0.38, 0);
  group.add(swingarm);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.95, 10), chromeMat);
  exhaust.rotation.z = Math.PI / 2 - 0.1;
  exhaust.position.set(-0.42, 0.36, 0.2);
  group.add(exhaust);

  // Telescopic front forks + sculpted teardrop tank + leather saddle
  [-0.09, 0.09].forEach((fz) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.88, 8), chromeMat);
    fork.position.set(0.58, 0.72, fz);
    fork.rotation.z = 0.42;
    group.add(fork);
  });

  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), tankMat);
  tank.scale.set(1.55, 0.88, 0.92);
  tank.position.set(0.18, 0.88, 0);
  tank.castShadow = true;
  group.add(tank);

  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.46, 6, 10), seatMat);
  seat.rotation.z = Math.PI / 2 + 0.06;
  seat.scale.set(0.75, 1, 1.12);
  seat.position.set(-0.38, 0.78, 0);
  group.add(seat);

  // Handlebars + mirrors + classic round headlamp + taillight
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8), chromeMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0.42, 1.06, 0);
  group.add(bar);

  [-0.28, 0.28].forEach((mz) => {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), chromeMat);
    stalk.position.set(0.43, 1.14, mz);
    group.add(stalk);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), chromeMat);
    mirror.scale.set(0.45, 1, 1);
    mirror.position.set(0.42, 1.22, mz);
    group.add(mirror);
  });

  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), chromeMat);
  headlamp.position.set(0.64, 0.92, 0);
  group.add(headlamp);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10), lampMat);
  bulb.rotation.z = Math.PI / 2;
  bulb.position.set(0.73, 0.92, 0);
  group.add(bulb);

  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.12), tailMat);
  tailLight.position.set(-0.92, 0.72, 0);
  group.add(tailLight);

  // Stylized helmeted cruiser rider leaning forward gripping bars
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 6, 10), jacketMat);
  torso.position.set(-0.22, 1.14, 0);
  torso.rotation.z = -0.34;
  torso.castShadow = true;
  group.add(torso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), helmetMat);
  helmet.position.set(-0.08, 1.48, 0);
  helmet.castShadow = true;
  group.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), frameMat);
  visor.position.set(0.05, 1.48, 0);
  group.add(visor);

  [-0.22, 0.22].forEach((az) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.36, 4, 6), jacketMat);
    arm.position.set(0.14, 1.14, az * 0.85);
    arm.rotation.z = -1.25;
    group.add(arm);
  });

  return group;
}

export function createNepaliBus(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xea580c,
    roughness: 0.24,
    metalness: 0.28,
    clearcoat: 0.7,
    clearcoatRoughness: 0.14,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.34 });
  const accentBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    roughness: 0.08,
    metalness: 0.4,
    clearcoat: 0.95,
    transparent: true,
    opacity: 0.7,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.74 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.8 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  const flagRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68 });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.0,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.8,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.5,
  });
  const luggageMats = [
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 }),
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

  // Interior Cabin Seats & Driver Steering Wheel visible behind semi-transparent panoramic windows
  for (let sx = -1.65; sx <= 1.15; sx += 0.56) {
    [-0.56, 0.56].forEach((sz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.46), seatMat);
      seat.position.set(sx, 1.56, sz);
      group.add(seat);
    });
  }
  const busWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 6, 14), trimMat);
  busWheel.rotation.y = Math.PI / 2;
  busWheel.rotation.x = -0.55;
  busWheel.position.set(1.88, 1.46, 0.52);
  group.add(busWheel);

  // Steel Front & Rear Bumpers + Multi-Slat Chrome Grille + Center Emblem + License Plates
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.16), chromeMat);
  frontBumper.position.set(2.5, 0.46, 0);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 2.14), chromeMat);
  rearBumper.position.set(-2.42, 0.46, 0);
  group.add(rearBumper);

  const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 1.12), trimMat);
  grilleBacking.position.set(2.47, 0.86, 0);
  group.add(grilleBacking);
  [-0.14, -0.05, 0.04, 0.13].forEach((gy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 1.06), chromeMat);
    slat.position.set(2.49, 0.86 + gy, 0);
    group.add(slat);
  });

  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.5), plateMat);
  frontPlate.position.set(2.61, 0.47, 0);
  group.add(frontPlate);

  // Corner Guide Flags + Heavy Truck Wing Mirrors on Twin Chromed Brackets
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

  // Dual Glowing Projector Headlights + Amber Corner Signals + Fog Lights + Rear Tail Cluster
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

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.2), tailLightMat);
    tl.position.set(-2.4, 0.9, lz);
    group.add(tl);
    const tlTurn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.2), amberMat);
    tlTurn.position.set(-2.4, 1.09, lz);
    group.add(tlTurn);
  });

  // Rear Spare Tire + Rear Engine Louver Grille + Rear Roof Ladder
  const spareWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16), tireMat);
  spareWheel.rotation.z = Math.PI / 2;
  spareWheel.position.set(-2.44, 0.95, 0);
  group.add(spareWheel);

  for (let r = 0; r < 4; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 6), chromeMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(-2.42, 1.2 + r * 0.32, 0.58);
    group.add(rung);
  }

  // Iconic Nepali Yellow + Sky-Blue Painted Belt Stripes & Side Marker Clearance Lights
  const band = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.24, 2.1), stripeMat);
  band.position.set(-0.1, 1.08, 0);
  group.add(band);

  const blueBand = new THREE.Mesh(new THREE.BoxGeometry(4.42, 0.13, 2.1), accentBlueMat);
  blueBand.position.set(-0.1, 0.88, 0);
  group.add(blueBand);

  [-1.7, -0.5, 0.6, 1.7].forEach((mx) => {
    [-1.06, 1.06].forEach((mz) => {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.04), amberMat);
      marker.position.set(mx, 0.56, mz);
      group.add(marker);
    });
  });

  // Folding Front Passenger Boarding Door + Chromed Window Frames + Mullions + Split Front Windshield & Wipers
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.56, 0.06), trimMat);
  doorFrame.position.set(1.52, 1.25, -1.04);
  group.add(doorFrame);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.84, 0.075), glassMat);
  doorGlass.position.set(1.52, 1.5, -1.04);
  group.add(doorGlass);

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

  const destBoard = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.17, 1.18), headlightMat);
  destBoard.position.set(2.04, 2.15, 0);
  group.add(destBoard);

  // White Roof Crown + AC Ventilation Pod + Steel Luggage Rack + Cargo Sacks
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.06, 0.14, 1.92), roofMat);
  roof.position.set(-0.22, 2.34, 0);
  group.add(roof);

  const acPod = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 1.12), roofMat);
  acPod.position.set(1.1, 2.48, 0);
  group.add(acPod);

  const rack = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.14, 1.72), chromeMat);
  rack.position.set(-0.7, 2.46, 0);
  group.add(rack);

  [
    { x: -1.45, z: -0.25, w: 0.85, h: 0.36, d: 0.72 },
    { x: -0.45, z: 0.22, w: 0.78, h: 0.32, d: 0.68 },
    { x: 0.38, z: -0.18, w: 0.56, h: 0.28, d: 0.62 },
  ].forEach((bag, i) => {
    const sack = new THREE.Mesh(new THREE.BoxGeometry(bag.w, bag.h, bag.d), luggageMats[i % 3]);
    sack.position.set(bag.x, 2.64, bag.z);
    group.add(sack);
  });

  // 4 Heavy Truck Wheels with 8-Lug Chrome Hubs, Mudflaps & Flared Arch Fenders
  [-1.38, 1.36].forEach((wx) => {
    [-0.96, 0.96].forEach((wz) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.3, 18), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.43, wz);
      group.add(wheel);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 14), chromeMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, 0.43, wz);
      group.add(rim);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 10), trimMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.43, wz);
      group.add(hub);

      const mudflap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.3), trimMat);
      mudflap.position.set(wx - 0.46, 0.22, wz);
      group.add(mudflap);
    });
  });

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
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    roughness: 0.2,
    metalness: 0.35,
    clearcoat: 0.9,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.85,
    emissive: 0xb45309,
    emissiveIntensity: 0.32,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 });
  const flameHaloMat = new THREE.MeshBasicMaterial({
    color: 0xb91c1c,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
  });
  const coreFlameMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.92,
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const rocketBody = new THREE.Group();
  rocketBody.rotation.z = -0.25;

  [-0.17, 0.17].forEach((tx) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 14), hullMat);
    tank.position.x = tx;
    rocketBody.add(tank);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 14), goldMat);
    nose.position.set(tx, 0.51, 0);
    rocketBody.add(nose);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.1, 14), steelMat);
    belt.position.set(tx, 0.08, 0);
    rocketBody.add(belt);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.22), goldMat);
    fin.position.set(tx + Math.sign(tx) * 0.14, -0.24, 0);
    rocketBody.add(fin);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.145, 0.16, 12), steelMat);
    nozzle.position.set(tx, -0.44, 0);
    rocketBody.add(nozzle);

    const throat = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), coreFlameMat);
    throat.scale.set(1, 0.5, 1);
    throat.position.set(tx, -0.5, 0);
    rocketBody.add(throat);

    const flameHalo = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.74, 12), flameHaloMat);
    flameHalo.rotation.x = Math.PI;
    flameHalo.position.set(tx, -0.84, 0);
    rocketBody.add(flameHalo);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.56, 10), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.set(tx, -0.76, 0);
    rocketBody.add(flame);

    const innerCore = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), coreFlameMat);
    innerCore.rotation.x = Math.PI;
    innerCore.position.set(tx, -0.63, 0);
    rocketBody.add(innerCore);

    const machRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 14), shockMat);
    machRing.rotation.x = Math.PI / 2;
    machRing.position.set(tx, -0.68, 0);
    rocketBody.add(machRing);
  });

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.14), steelMat);
  rocketBody.add(bridge);
  group.add(rocketBody);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 24), ringMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.36;
  group.add(halo);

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
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.72,
    clearcoat: 0.9,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
  });
  const featherMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    roughness: 0.32,
    metalness: 0.22,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.3,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.85,
  });

  // Glowing royal-gold & cyan sky-crystal crest
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), goldMat);
  gem.scale.set(0.85, 1.28, 0.65);
  group.add(gem);
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  core.scale.set(0.85, 1.25, 0.72);
  core.position.z = 0.12;
  group.add(core);

  // Twin sculpted tapered feathered wings
  const fShape = new THREE.Shape();
  fShape.moveTo(0, 0.055);
  fShape.quadraticCurveTo(0.32, 0.09, 0.62, 0);
  fShape.quadraticCurveTo(0.34, -0.075, 0, -0.055);
  fShape.closePath();
  const fGeo = new THREE.ExtrudeGeometry(fShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });

  [-1, 1].forEach((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.12, 0.04, 0);

    for (let f = 0; f < 5; f++) {
      const blade = new THREE.Mesh(fGeo, f % 2 === 0 ? featherMat : goldMat);
      const sLen = 1.0 - f * 0.14;
      blade.scale.set(side * sLen, 1.0 - f * 0.05, 1);
      blade.position.set(side * 0.04, 0.18 - f * 0.1, 0.012 * f);
      blade.rotation.z = side * (0.34 - f * 0.19);
      wing.add(blade);
    }
    group.add(wing);
  });

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.036, 8, 28), haloMat);
  halo.rotation.x = Math.PI * 0.44;
  group.add(halo);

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
  const highGeo = new THREE.PlaneGeometry(highW, highD, 132, 44);
  highGeo.rotateX(-Math.PI / 2);
  const hPos = highGeo.attributes.position;

  const peakCenters = [
    { x: -245, z: 10, w: 105, h: 108 },
    { x: -115, z: -8, w: 120, h: 136 }, // Annapurna massif
    { x: 16, z: 4, w: 92, h: 124 }, // Machhapuchhre main spire
    { x: 52, z: 14, w: 68, h: 104 }, // Fishtail twin spire
    { x: 165, z: -4, w: 118, h: 122 },
    { x: 285, z: 15, w: 105, h: 98 },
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
      peakMassif = Math.max(peakMassif, Math.pow(tent, 1.35) * pk.h);
    }

    const crag = mountainNoise2(x, z);
    const saddle = ridgeBase * 34 * (0.45 + crag * 0.55);
    const y = Math.max(peakMassif * (0.64 + crag * 0.52), saddle) - 10;
    hPos.setY(i, y);
  }
  highGeo.computeVertexNormals();

  const hNorm = highGeo.attributes.normal;
  const hColors = new Float32Array(hPos.count * 3);
  const snowBright = new THREE.Color(0xf8fbff);
  const snowShadow = new THREE.Color(0xaec8e6);
  const graniteDark = new THREE.Color(0x27313d);
  const graniteLight = new THREE.Color(0x526174);
  const screeTint = new THREE.Color(0x3f4c59);
  const hazeCol = new THREE.Color(0xb8dcf2);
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
          normalScale: new THREE.Vector2(1.35, 1.35),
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
  const forestDeep = new THREE.Color(0x1b3a29);
  const forestSun = new THREE.Color(0x3b693c);
  const ridgeStone = new THREE.Color(0x4b5752);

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
          normalScale: new THREE.Vector2(0.95, 0.95),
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
    color: 0xe6f2fb,
    transparent: true,
    opacity: 0.2,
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

export function createPhewaBoat(textures: ProceduralTextureSet, hullColor = 0x0284c7): THREE.Group {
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

  return group;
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

export function createDetailedTree(
  biome: string,
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  variant = 0,
  frondCardMat?: THREE.Material,
  useBroadleaf = false
): THREE.Group {
  const group = new THREE.Group();

  // Tapered root flare + textured bark trunk + gnarled lower & upper limbs
  const roots = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 0.65, 8), barkMat);
  roots.position.y = 0.32;
  group.add(roots);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.28, 4.2, 9), barkMat);
  trunk.position.y = 2.2;
  trunk.castShadow = true;
  group.add(trunk);

  [-1, 1].forEach((side, bIdx) => {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.11, 1.35, 6), barkMat);
    branch.position.set(side * 0.44, 2.1 + bIdx * 0.55, (bIdx === 0 ? 1 : -1) * 0.18);
    branch.rotation.z = -side * 0.78;
    group.add(branch);
  });

  const isConifer =
    !useBroadleaf && (biome === 'lake' || biome === 'kathmandu' || biome === 'everest' || biome === 'lumbini');
  const cardMat = frondCardMat ?? foliageMat;

  if (isConifer) {
    // Rich double-cone dark evergreen core for lush inner leaf volume
    const lowerCore = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.8, 8), foliageMat);
    lowerCore.position.y = 2.85;
    group.add(lowerCore);

    const upperCore = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.15, 8), foliageMat);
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
        frond.castShadow = true;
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
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 7), snowMat);
      snowCap.position.y = 4.65;
      group.add(snowCap);
    }
  } else {
    // Extra upper forked branches reaching deep into broadleaf crown
    [-1, 1].forEach((side, uIdx) => {
      const upperBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.085, 1.3, 6), barkMat);
      upperBranch.position.set(uIdx === 0 ? 0.16 : -0.16, 3.1, side * 0.36);
      upperBranch.rotation.x = side * 0.72;
      group.add(upperBranch);
    });

    // Subtle dark inner branch-heart shadow core (small enough to stay completely hidden behind leaves)
    const innerHeart = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), foliageMat);
    innerHeart.position.set(0, 3.55, 0);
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
        card.castShadow = true;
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

export function createLotusCluster(pinkTone = true): THREE.Group {
  const group = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: pinkTone ? 0xf9a8d4 : 0xfff1f2,
    roughness: 0.35,
    sheen: 0.7,
    sheenColor: new THREE.Color(0xfce7f3),
  });
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });

  // 2 lily pads
  const pad1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.04, 16, 1, false, 0.3, Math.PI * 1.82),
    padMat
  );
  pad1.position.y = 0.03;
  group.add(pad1);

  const pad2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 0.035, 14, 1, false, 1.4, Math.PI * 1.8),
    padMat
  );
  pad2.position.set(0.62, 0.025, 0.32);
  group.add(pad2);

  // Layered lotus blossom petals
  const blossom = new THREE.Group();
  blossom.position.set(0.04, 0.14, 0.02);
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), centerMat);
  blossom.add(center);

  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 6 : 8;
    const tilt = ring === 0 ? 0.55 : 0.98;
    const rad = ring === 0 ? 0.14 : 0.22;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + ring * 0.3;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), petalMat);
      petal.scale.set(1.0, 1.0, 0.45);
      petal.position.set(Math.cos(ang) * rad, 0.04, Math.sin(ang) * rad);
      petal.rotation.y = -ang + Math.PI / 2;
      petal.rotation.x = tilt;
      blossom.add(petal);
    }
  }
  group.add(blossom);

  return group;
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

export function createMarigoldBush(variant = 0): THREE.Group {
  const group = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.76 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });

  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), leafMat);
  base.scale.set(1.2, 0.85, 1.15);
  base.position.y = 0.55;
  base.castShadow = true;
  group.add(base);

  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + variant;
    const rad = 0.35 + (i % 3) * 0.18;
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), i % 2 === 0 ? orangeMat : yellowMat);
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
    roughness: 0.22,
    metalness: 0.38,
    clearcoat: 0.8,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: palette.trainStripe,
    roughness: 0.32,
    metalness: 0.3,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.72 });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.78,
    roughness: 0.14,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 1.5,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.15,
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

    // Underframe chassis + dual bogie trucks & steel wheels
    const underframe = new THREE.Mesh(new THREE.BoxGeometry(carLength - 0.08, 0.26, 1.38), darkSteelMat);
    underframe.position.y = 0.38;
    car.add(underframe);

    [-carLength * 0.3, carLength * 0.3].forEach((bx) => {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 1.24), darkSteelMat);
      bogie.position.set(bx, 0.22, 0);
      car.add(bogie);

      [-0.3, 0.3].forEach((wx) => {
        [-0.64, 0.64].forEach((wz) => {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12), roofMat);
          wheel.rotation.x = Math.PI / 2;
          wheel.position.set(bx + wx, 0.2, wz);
          car.add(wheel);
        });
      });
    });

    // Sleek passenger coach body + colored metro livery stripe
    const body = new THREE.Mesh(new THREE.BoxGeometry(carLength, 1.48, 1.48), shellMat);
    body.position.y = 1.24;
    body.castShadow = true;
    car.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(carLength + 0.02, 0.34, 1.51), stripeMat);
    stripe.position.y = 0.82;
    car.add(stripe);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(carLength - 0.14, 0.62, 1.49), darkSteelMat);
    winBand.position.y = 1.44;
    car.add(winBand);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(carLength - 0.16, 0.18, 1.32), roofMat);
    roof.position.y = 2.06;
    car.add(roof);

    // Rooftop HVAC pods + electric overhead pantograph on lead coach
    [-carLength * 0.22, carLength * 0.22].forEach((ax) => {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.78), shellMat);
      ac.position.set(ax, 2.22, 0);
      car.add(ac);
    });
    if (isLead || c === Math.floor(totalCars / 2)) {
      const pantoL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), darkSteelMat);
      pantoL.position.set(0, 2.34, 0);
      pantoL.rotation.z = 0.55;
      car.add(pantoL);
      const pantoR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), darkSteelMat);
      pantoR.position.set(0.18, 2.52, 0);
      pantoR.rotation.z = -0.55;
      car.add(pantoR);
      const collector = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.92), roofMat);
      collector.position.set(0.08, 2.66, 0);
      car.add(collector);
    }

    // Illuminated passenger window bays along both flanks + sliding doors
    const winCount = isElevated ? 5 : 4;
    for (let w = 0; w < winCount; w++) {
      const wx = ((w / (winCount - 1)) - 0.5) * (carLength - 0.9);
      [-0.755, 0.755].forEach((wz) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.04), winGlowMat);
        win.position.set(wx, 1.44, wz);
        car.add(win);
      });
    }

    // Aerodynamic sloped front cab nose (+X) with windshield & glowing headlights
    if (isLead) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.32, 1.42), shellMat);
      nose.position.set(carLength * 0.5 + 0.24, 1.16, 0);
      nose.rotation.z = -0.18;
      car.add(nose);

      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 1.2), darkSteelMat);
      frontGlass.position.set(carLength * 0.5 + 0.56, 1.42, 0);
      frontGlass.rotation.z = -0.18;
      car.add(frontGlass);

      [-0.44, 0.44].forEach((hz) => {
        const hLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), headlightMat);
        hLamp.position.set(carLength * 0.5 + 0.62, 0.76, hz);
        car.add(hLamp);
      });
    }

    // Rear observation end + red tail beacons (-X)
    if (isTail) {
      [-0.46, 0.46].forEach((tz) => {
        const tLamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), tailMat);
        tLamp.position.set(-carLength * 0.5 - 0.03, 0.78, tz);
        car.add(tLamp);
      });
    }

    // Inter-car rubber gangway accordion connector
    if (c < totalCars - 1) {
      const bellow = new THREE.Mesh(new THREE.BoxGeometry(carGap + 0.14, 1.25, 1.16), darkSteelMat);
      bellow.position.set(carLength * 0.5 + carGap * 0.5, 1.2, 0);
      car.add(bellow);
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





