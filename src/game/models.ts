import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { CharacterId } from './types';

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
      sheen: 0xfff5eb,
      belly: 0xfff9f2,
      accent: 0xffd6da,
      nose: 0xf47292,
      pad: 0xf4a2ab,
      brow: 0x7b5234,
    },
    mouse: {
      main: 0x7b8089,
      sheen: 0xbac0ca,
      belly: 0xe8e4df,
      accent: 0x5c6068,
      nose: 0xf43f7a,
      pad: 0xf472b6,
      brow: 0x2f3238,
    },
    cat: {
      main: 0xf49338,
      sheen: 0xfef3c7,
      belly: 0xfff4e0,
      accent: 0x9a3412,
      nose: 0xf43f7a,
      pad: 0xf9a8d4,
      brow: 0x7c2d12,
    },
    penguin: {
      main: 0x162235,
      sheen: 0x64748b,
      belly: 0xfafcff,
      accent: 0xdc2626,
      nose: 0xf97316,
      pad: 0xea580c,
      brow: 0xfacc15,
    },
    dog: {
      main: 0xd4833b,
      sheen: 0xfde68a,
      belly: 0xfff3db,
      accent: 0x5c3012,
      nose: 0x1c120c,
      pad: 0x452411,
      brow: 0xfff3db,
    },
    cow: {
      main: 0xfffdf8,
      sheen: 0xffffff,
      belly: 0xfff7f8,
      accent: 0x1f2937,
      nose: 0xf9a8d4,
      pad: 0x27272a,
      brow: 0x1f2937,
    },
    red_panda: {
      main: 0xc94212,
      sheen: 0xfdba74,
      belly: 0x231611,
      accent: 0xfff8ef,
      nose: 0x18110e,
      pad: 0x231611,
      brow: 0xfff8ef,
    },
  };
  const pal = paletteMap[characterId];

  const furMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyFurMap,
    normalMap: textures.bunnyFurNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    bumpMap: textures.bunnyFurBump,
    bumpScale: 0.008,
    color: pal.main,
    roughness: characterId === 'penguin' ? 0.56 : 0.84,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(pal.sheen),
  });
  const softCreamMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyFurMap,
    normalMap: textures.bunnyFurNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
    color: pal.belly,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.85,
    sheenRoughness: 0.64,
    sheenColor: new THREE.Color(0xffffff),
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyFurMap,
    color: pal.accent,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.7,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(pal.sheen),
  });
  const innerEarMat = new THREE.MeshPhysicalMaterial({
    map: textures.bunnyInnerEarMap,
    color: characterId === 'mouse' || characterId === 'cow' ? 0xffc8dc : 0xffffff,
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffd6da),
  });
  const pawPadMat = new THREE.MeshStandardMaterial({
    color: pal.pad,
    roughness: 0.56,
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
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.45,
    clearcoatRoughness: 0.16,
  });
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xfefefe,
    roughness: 0.1,
    metalness: 0.0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.03,
  });
  const irisMat = new THREE.MeshPhysicalMaterial({
    map: characterId === 'cat' || characterId === 'penguin' ? null : textures.bunnyIrisMap,
    color: characterId === 'cat' ? 0x10b981 : characterId === 'penguin' ? 0x38bdf8 : 0xffffff,
    emissive: new THREE.Color(characterId === 'cat' ? 0x047857 : characterId === 'penguin' ? 0x0284c7 : 0x000000),
    emissiveIntensity: characterId === 'cat' || characterId === 'penguin' ? 0.22 : 0,
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    color: 0x161210,
    roughness: 0.32,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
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
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.2,
  });
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: characterId === 'mouse' ? 0xf8fafc : 0xffffff,
    roughness: 0.35,
  });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    map: textures.dhakaScarfMap,
    normalMap: textures.dhakaNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.02,
    sheen: 0.55,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xfef3c7),
    side: THREE.DoubleSide,
  });
  const tasselMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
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
    // Cute cow patches on torso
    const spot1 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), accentMat);
    spot1.scale.set(0.65, 1.15, 0.95);
    spot1.position.set(-0.27, 0.56, 0.08);
    rabbitGroup.add(spot1);
    const spot2 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), accentMat);
    spot2.scale.set(0.75, 0.95, 0.7);
    spot2.position.set(0.24, 0.44, 0.21);
    rabbitGroup.add(spot2);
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
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.14, 0.2),
      new THREE.Vector3(0.08, 0.38, 0.34),
      new THREE.Vector3(0.16, 0.56, 0.26),
    ]);
    const radius = characterId === 'red_panda' ? 0.098 : 0.058;
    const lushTail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, radius, 8, false), furMat);
    lushTail.castShadow = true;
    tailMesh.add(lushTail);
    const tailTip = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.08, 10, 10),
      characterId === 'red_panda' ? pawPadMat : softCreamMat
    );
    tailTip.position.set(0.16, 0.56, 0.26);
    tailMesh.add(tailTip);
    const ringTs = characterId === 'red_panda' ? [0.22, 0.44, 0.66, 0.84] : [0.32, 0.58, 0.82];
    ringTs.forEach((t) => {
      const pt = tailCurve.getPoint(t);
      const stripe = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.06, 10, 10),
        characterId === 'red_panda' ? softCreamMat : accentMat
      );
      stripe.position.copy(pt);
      stripe.scale.set(1, 0.66, 1);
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

  // Signature Neckwear: Dog Collar + Tag, Cow Brass Bell, or Woven Nepali Dhaka Scarf
  const collarRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  if (characterId === 'dog' || characterId === 'cow') {
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.055, 12, 24), collarRedMat);
    collarRing.rotation.x = Math.PI / 2 - 0.1;
    collarRing.position.set(0, 0.76, -0.04);
    rabbitGroup.add(collarRing);

    const pendant = new THREE.Mesh(
      characterId === 'cow' ? new THREE.ConeGeometry(0.075, 0.13, 12) : new THREE.CylinderGeometry(0.062, 0.062, 0.02, 16),
      goldBellMat
    );
    if (characterId === 'dog') pendant.rotation.x = Math.PI / 2;
    pendant.position.set(0, 0.67, -0.265);
    rabbitGroup.add(pendant);
  }

  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.06, 12, 24), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2 - 0.1;
  scarfCollar.position.set(0, 0.77, -0.04);
  if (characterId !== 'dog') {
    rabbitGroup.add(scarfCollar);
  }

  const scarfFold = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.03, 8, 22), scarfMat);
  scarfFold.rotation.x = Math.PI / 2 - 0.14;
  scarfFold.position.set(0, 0.74, -0.05);
  if (characterId !== 'dog') {
    rabbitGroup.add(scarfFold);
  }

  const scarfKnot = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), scarfMat);
  scarfKnot.scale.set(1.15, 0.85, 0.95);
  scarfKnot.position.set(0.14, 0.76, 0.13);
  if (characterId !== 'dog') {
    rabbitGroup.add(scarfKnot);
  }

  const scarfGeo = new THREE.PlaneGeometry(0.21, 0.62, 3, 8);
  scarfGeo.translate(0, -0.31, 0);
  const scarfTail = new THREE.Mesh(scarfGeo, characterId === 'dog' ? collarRedMat : scarfMat);
  scarfTail.position.set(0.14, 0.77, 0.16);
  scarfTail.rotation.x = Math.PI / 2 - 0.12;
  [-0.08, -0.04, 0, 0.04, 0.08].forEach((tx) => {
    const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.07, 5), tasselMat);
    tassel.position.set(tx, -0.65, 0);
    scarfTail.add(tassel);
  });
  rabbitGroup.add(scarfTail);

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

    // Knitted winter beanie + snow-white brim + fluffy pom-pom
    const beanieMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
    const brimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      beanieMat
    );
    cap.position.set(0, 0.16, 0.02);
    cap.rotation.x = -0.18;
    headGroup.add(cap);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.045, 10, 24), brimMat);
    brim.rotation.x = Math.PI / 2 - 0.18;
    brim.position.set(0, 0.21, -0.01);
    headGroup.add(brim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), brimMat);
    pom.position.set(0, 0.45, 0.05);
    headGroup.add(pom);
  } else if (characterId === 'cow') {
    // Bold asymmetric black cow spots on eye + crown + cheek
    const eyePatch = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), accentMat);
    eyePatch.scale.set(1.08, 1.15, 0.46);
    eyePatch.position.set(0.135, 0.06, -0.25);
    headGroup.add(eyePatch);

    const sideSpot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), accentMat);
    sideSpot.scale.set(0.7, 1.0, 0.9);
    sideSpot.position.set(-0.24, 0.14, -0.05);
    headGroup.add(sideSpot);
  } else if (characterId === 'cat') {
    // Distinct dark ginger tabby forehead "M" stripes + cheek tiger whiskers marks
    [-0.055, 0, 0.055].forEach((sx, idx) => {
      const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.09, 4, 6), browMat);
      stripe.position.set(sx, 0.25 - Math.abs(idx - 1) * 0.015, -0.212);
      stripe.rotation.x = 0.72;
      headGroup.add(stripe);
    });
    [-1, 1].forEach((side) => {
      [-0.03, -0.085].forEach((cy) => {
        const cheekStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.085, 4, 6), browMat);
        cheekStripe.position.set(side * 0.275, cy, -0.175);
        cheekStripe.rotation.z = Math.PI / 2 - side * 0.18;
        cheekStripe.rotation.y = -side * 0.45;
        headGroup.add(cheekStripe);
      });
    });
  } else if (characterId === 'red_panda') {
    // Classic red panda snowy cheek mask + soft warm russet outer cheek markings + bamboo sprig
    const cheekMarkMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 });
    [-1, 1].forEach((side) => {
      const whiteCheek = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), accentMat);
      whiteCheek.scale.set(1.15, 0.88, 0.72);
      whiteCheek.position.set(side * 0.135, -0.065, -0.22);
      headGroup.add(whiteCheek);

      const pandaMark = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.052, 6, 8), cheekMarkMat);
      pandaMark.position.set(side * 0.155, -0.032, -0.282);
      pandaMark.rotation.z = -side * 0.42;
      headGroup.add(pandaMark);
    });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), leafMat);
    leaf.scale.set(1.7, 0.35, 0.8);
    leaf.position.set(-0.22, 0.33, -0.1);
    leaf.rotation.z = 0.55;
    headGroup.add(leaf);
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
    smileMesh.position.set(0, -0.102, characterId === 'cow' || characterId === 'dog' ? -0.415 : -0.355);
    smileMesh.rotation.x = 0.14;
    headGroup.add(smileMesh);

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
      const browDot = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), browMat);
      browDot.scale.set(1.25, 0.78, 0.55);
      browDot.position.set(side * 0.004, 0.105, -0.028);
      eyeSocket.add(browDot);
    } else if (characterId !== 'penguin') {
      const brow = new THREE.Mesh(
        new THREE.TorusGeometry(0.122, 0.0055, 6, 16, Math.PI * 0.42),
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
      // Fluffy dark-brown floppy mountain puppy ears hanging down by the cheeks
      earPivot.position.set(side * 0.25, 0.18, -0.02);
      const earDrop = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.26, 8, 12), accentMat);
      earDrop.scale.set(0.95, 1.0, 0.55);
      earDrop.position.set(side * 0.06, -0.15, 0.02);
      earDrop.rotation.z = side * 0.28;
      earDrop.castShadow = true;
      earPivot.add(earDrop);
      return earPivot;
    }

    if (characterId === 'cow') {
      // Floppy spotted cow ears + yellow farm ear-tag + curved cream cow horns
      earPivot.position.set(side * 0.27, 0.16, 0);
      const cowEar = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), accentMat);
      cowEar.scale.set(1.5, 0.64, 0.45);
      cowEar.position.set(side * 0.095, -0.03, 0);
      cowEar.rotation.z = side * 0.25;
      earPivot.add(cowEar);

      if (side === -1) {
        const tag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.018), goldBellMat);
        tag.position.set(side * 0.11, -0.095, -0.025);
        earPivot.add(tag);
      }

      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.19, 10), tasselMat);
      horn.position.set(-side * 0.08, 0.16, -0.02);
      horn.rotation.z = side * 0.34;
      horn.rotation.x = -0.14;
      earPivot.add(horn);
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
  root.add(rabbitGroup);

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
  roofY = 3.2
): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf1e4d1, roughness: 0.88 });
  const brickBaseMat = new THREE.MeshStandardMaterial({
    map: textures.brickWallMap,
    normalMap: textures.rockNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: 0xffffff,
    roughness: 0.86,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0xffffff,
    roughness: 0.72,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x452212, roughness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.35 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.62,
  });

  const baseH = roofY * 0.42;
  const upperH = roofY - baseH - 0.26;

  // Stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width - 0.15, 0.28, length - 0.15), roofMat);
  plinth.position.y = 0.14;
  group.add(plinth);

  const base = new THREE.Mesh(new THREE.BoxGeometry(width - 0.4, baseH, length - 0.4), brickBaseMat);
  base.position.y = baseH * 0.5 + 0.14;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.58, upperH, length - 0.58), wallMat);
  upper.position.y = baseH + upperH * 0.5 + 0.12;
  upper.castShadow = true;
  upper.receiveShadow = true;
  group.add(upper);

  // Timber balcony/cornice beams + wide rideable slate roof
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.28, length + 0.1), timberMat);
  deck.position.y = roofY - 0.15;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const slateTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.38, 0.14, length + 0.28), roofMat);
  slateTop.position.y = roofY - 0.04;
  slateTop.receiveShadow = true;
  group.add(slateTop);

  // Carved Newari Lattice Windows (Ankhijhyal) + Wooden Porch Columns
  [-1, 1].forEach((side) => {
    for (let zOff = -length * 0.28; zOff <= length * 0.28; zOff += length * 0.28) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.92, 0.92), darkWoodMat);
      frame.position.set(side * (width * 0.5 - 0.28), baseH + upperH * 0.5 + 0.1, zOff);
      group.add(frame);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.66), glassMat);
      pane.position.set(side * (width * 0.5 - 0.27), baseH + upperH * 0.5 + 0.1, zOff);
      group.add(pane);

      // Lattice crossbars
      const barH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.68), timberMat);
      barH.position.copy(pane.position);
      group.add(barH);
    }

    // Timber corner veranda pillars
    [-length * 0.44, length * 0.44].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, roofY - 0.2, 8), darkWoodMat);
      col.position.set(side * (width * 0.5 - 0.08), (roofY - 0.2) * 0.5, pz);
      group.add(col);
    });
  });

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

export function createHaystack(textures?: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const strawMat = new THREE.MeshStandardMaterial({
    color: 0xdca02a,
    bumpMap: textures?.rockBump,
    bumpScale: 0.08,
    roughness: 0.94,
  });
  const darkStrawMat = new THREE.MeshStandardMaterial({ color: 0xa66a14, roughness: 0.96 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const poleMat = new THREE.MeshStandardMaterial({
    map: textures?.woodPlankMap,
    color: 0x8b5a2b,
    roughness: 0.85,
  });

  // Layered stacked hay tiers with twine rings
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.24, 0.65, 16), darkStrawMat);
  base.position.y = 0.325;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 1.06, 0.6, 16), strawMat);
  mid.position.y = 0.88;
  mid.castShadow = true;
  group.add(mid);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.72, 14), strawMat);
  cap.position.y = 1.48;
  cap.castShadow = true;
  group.add(cap);

  [0.58, 1.08].forEach((ry, idx) => {
    const twine = new THREE.Mesh(new THREE.TorusGeometry(1.02 - idx * 0.16, 0.035, 6, 16), ropeMat);
    twine.rotation.x = Math.PI / 2;
    twine.position.y = ry;
    group.add(twine);
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 2.35, 8), poleMat);
  pole.position.y = 1.18;
  group.add(pole);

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

export function createBoulder(textures?: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    normalMap: textures?.rockNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.86,
    metalness: 0.04,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    normalMap: textures?.rockNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.9,
    metalness: 0.03,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x3f6a18,
    normalMap: textures?.alpineGrassNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.94,
  });

  const main = new THREE.Mesh(createRiverStoneGeometry(1.02, 1.3), rockMat);
  main.scale.set(1.16, 0.92, 1.06);
  main.position.y = 0.62;
  main.rotation.set(0.15, 0.4, 0.08);
  main.castShadow = true;
  main.receiveShadow = true;
  group.add(main);

  const side = new THREE.Mesh(createRiverStoneGeometry(0.6, 3.8), darkRockMat);
  side.position.set(0.68, 0.36, 0.28);
  side.rotation.set(-0.2, 0.8, 0.15);
  side.castShadow = true;
  group.add(side);

  const pebble = new THREE.Mesh(createRiverStoneGeometry(0.35, 5.1), darkRockMat);
  pebble.position.set(-0.74, 0.18, -0.28);
  group.add(pebble);

  const moss = new THREE.Mesh(createRiverStoneGeometry(0.46, 2.2), mossMat);
  moss.scale.set(1.22, 0.32, 1.1);
  moss.position.set(-0.12, 1.18, 0.04);
  group.add(moss);

  return group;
}

export function createFenceBarrier(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    bumpMap: textures.woodBump,
    bumpScale: 0.05,
    color: 0xffffff,
    roughness: 0.84,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 });
  const warnMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });

  [-1.22, 1.22].forEach((px) => {
    const stoneFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.28, 8), stoneMat);
    stoneFoot.position.set(px, 0.14, 0);
    group.add(stoneFoot);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.38, 10), woodMat);
    post.position.set(px, 0.69, 0);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 8), warnMat);
    cap.position.set(px, 1.44, 0);
    group.add(cap);
  });

  [0.48, 0.98].forEach((ry) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.15, 0.11), woodMat);
    rail.position.set(0, ry, 0);
    rail.castShadow = true;
    group.add(rail);
  });

  // Diagonal bracing crossbeam
  const brace = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.08), woodMat);
  brace.position.set(0, 0.74, 0.05);
  brace.rotation.z = 0.22;
  group.add(brace);

  return group;
}

export function createChicken(): THREE.Group {
  const group = new THREE.Group();
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.84 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.86 });
  const combMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.52 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.46 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });

  // Legs & feet
  [-0.1, 0.1].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.26, 6), beakMat);
    leg.position.set(lx, 0.13, 0);
    group.add(leg);
  });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), featherMat);
  body.scale.set(0.86, 0.9, 1.28);
  body.position.y = 0.44;
  body.castShadow = true;
  group.add(body);

  // Folded side wings
  [-0.25, 0.25].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), wingMat);
    wing.scale.set(0.42, 0.85, 1.45);
    wing.position.set(wx, 0.46, 0.04);
    group.add(wing);
  });

  // Fanned tail feathers
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 7), wingMat);
  tail.position.set(0, 0.62, 0.36);
  tail.rotation.x = -0.65;
  group.add(tail);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), featherMat);
  head.position.set(0, 0.74, -0.22);
  group.add(head);

  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.16), combMat);
  comb.position.set(0, 0.92, -0.2);
  group.add(comb);

  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), combMat);
  wattle.position.set(0, 0.62, -0.34);
  group.add(wattle);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 6), beakMat);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.72, -0.41);
  group.add(beak);

  [-0.12, 0.12].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eyeMat);
    eye.position.set(ex, 0.78, -0.32);
    group.add(eye);
  });

  return group;
}

export function createYak(): THREE.Group {
  const group = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.92 });
  const shaggyMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.96, flatShading: true });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.42 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.78 });
  const tasselMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 });
  const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.65 });

  // 4 sturdy legs
  [-0.32, 0.32].forEach((lx) => {
    [-0.56, 0.56].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.65, 8), shaggyMat);
      leg.position.set(lx, 0.32, lz);
      leg.castShadow = true;
      group.add(leg);
    });
  });

  // Muscular torso + shaggy wool skirt + shoulder hump
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.92, 8, 12), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.92, 0);
  torso.castShadow = true;
  group.add(torso);

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.46, 1.56), shaggyMat);
  skirt.position.set(0, 0.66, 0);
  group.add(skirt);

  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), furMat);
  hump.scale.set(0.92, 1.05, 1.0);
  hump.position.set(0, 1.24, -0.35);
  group.add(hump);

  // Head + wet muzzle + sweeping curved horns
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), furMat);
  head.scale.set(0.95, 0.92, 1.15);
  head.position.set(0, 0.98, -0.96);
  head.castShadow = true;
  group.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), muzzleMat);
  muzzle.scale.set(1.05, 0.78, 0.9);
  muzzle.position.set(0, 0.84, -1.24);
  group.add(muzzle);

  [-0.28, 0.28].forEach((hx) => {
    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 8, 12, Math.PI * 0.75), hornMat);
    horn.position.set(hx, 1.24, -0.96);
    horn.rotation.y = hx > 0 ? -0.35 : Math.PI + 0.35;
    horn.rotation.z = 0.25;
    group.add(horn);
  });

  // Red woolen collar + brass mountain bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 6, 14), tasselMat);
  collar.position.set(0, 0.94, -0.68);
  group.add(collar);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 10), bellMat);
  bell.position.set(0, 0.6, -0.78);
  group.add(bell);

  return group;
}

export function createNepaliBus(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xea580c,
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const accentBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.5,
    clearcoat: 0.85,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.88 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.86 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.9,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.6,
  });
  const luggageMats = [
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 }),
  ];

  // Main chassis + front engine nose
  const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.82, 2.04), bodyMat);
  hull.position.set(-0.15, 1.24, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.15, 1.98), bodyMat);
  nose.position.set(2.15, 0.92, 0);
  nose.castShadow = true;
  group.add(nose);

  // Steel front bumper & chrome Tata grille
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 2.12), chromeMat);
  bumper.position.set(2.48, 0.46, 0);
  group.add(bumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.05), chromeMat);
  grille.position.set(2.47, 0.88, 0);
  group.add(grille);

  // Dual glowing headlights & rear taillights
  [-0.72, 0.72].forEach((lz) => {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), headlightMat);
    hl.rotation.z = Math.PI / 2;
    hl.position.set(2.47, 0.84, lz);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.18), tailLightMat);
    tl.position.set(-2.27, 0.86, lz);
    group.add(tl);
  });

  // Iconic Nepali yellow + sky-blue painted belt stripes
  const band = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.28, 2.08), stripeMat);
  band.position.set(-0.15, 1.08, 0);
  group.add(band);

  const blueBand = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.14, 2.08), accentBlueMat);
  blueBand.position.set(-0.15, 0.86, 0);
  group.add(blueBand);

  // Glossy panoramic windows + split front windshield
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.62, 2.07), glassMat);
  sideWin.position.set(-0.18, 1.72, 0);
  group.add(sideWin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.66, 1.78), glassMat);
  windshield.position.set(1.94, 1.72, 0);
  windshield.rotation.z = -0.14;
  group.add(windshield);

  // White roof + steel luggage rack + strapped rooftop cargo sacks
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 1.92), roofMat);
  roof.position.set(-0.15, 2.2, 0);
  group.add(roof);

  const rack = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 1.7), chromeMat);
  rack.position.set(-0.35, 2.34, 0);
  group.add(rack);

  [
    { x: -1.1, z: -0.25, w: 0.85, h: 0.36, d: 0.72 },
    { x: -0.1, z: 0.22, w: 0.78, h: 0.32, d: 0.68 },
    { x: 0.75, z: -0.18, w: 0.62, h: 0.28, d: 0.62 },
  ].forEach((bag, i) => {
    const sack = new THREE.Mesh(new THREE.BoxGeometry(bag.w, bag.h, bag.d), luggageMats[i % 3]);
    sack.position.set(bag.x, 2.52, bag.z);
    group.add(sack);
  });

  // 4 Heavy Wheels with Silver Rim Hubs
  [-1.35, 1.35].forEach((wx) => {
    [-0.96, 0.96].forEach((wz) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 16), tireMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.42, wz);
      group.add(wheel);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12), chromeMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, 0.42, wz);
      group.add(rim);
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

export function createCoin(): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.85,
    emissive: 0x78350f,
    emissiveIntensity: 0.22,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.28,
    metalness: 0.78,
  });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.07, 8, 20), goldMat);
  group.add(rim);

  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 20), innerMat);
  face.rotation.x = Math.PI / 2;
  group.add(face);

  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), goldMat);
  emblem.scale.set(1, 1, 0.45);
  group.add(emblem);
  return group;
}

export function createCrystalPickup(): THREE.Group {
  const group = new THREE.Group();
  const gemMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    emissive: 0x0284c7,
    emissiveIntensity: 0.5,
  });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), gemMat);
  gem.scale.set(0.82, 1.38, 0.82);
  group.add(gem);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 6, 16), gemMat);
  ring.rotation.x = Math.PI * 0.38;
  group.add(ring);
  return group;
}

export function createHeartPickup(): THREE.Group {
  const group = new THREE.Group();
  const heartMat = new THREE.MeshPhysicalMaterial({
    color: 0xf43f5e,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.8,
    emissive: 0x9f1239,
    emissiveIntensity: 0.42,
  });
  const left = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), heartMat);
  left.position.set(-0.14, 0.1, 0);
  const right = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), heartMat);
  right.position.set(0.14, 0.1, 0);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.46, 12), heartMat);
  tip.rotation.x = Math.PI;
  tip.position.set(0, -0.14, 0);
  group.add(left, right, tip);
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

const _pineFrondLarge = makeCurvedFrondGeo(2.35, 2.05, 0.48);
const _pineFrondMid = makeCurvedFrondGeo(1.85, 1.65, 0.36);
const _pineFrondTop = makeCurvedFrondGeo(1.25, 1.15, 0.25);
const _leafCardGeo = makeCurvedFrondGeo(2.05, 1.95, 0.32);

export function createDetailedTree(
  biome: string,
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  variant = 0,
  frondCardMat?: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  // Tapered root flare + bark trunk + gnarled lower limbs
  const roots = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.45, 0.6, 8), barkMat);
  roots.position.y = 0.3;
  group.add(roots);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.27, 4.1, 9), barkMat);
  trunk.position.y = 2.15;
  trunk.castShadow = true;
  group.add(trunk);

  [-1, 1].forEach((side, bIdx) => {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 1.1, 6), barkMat);
    branch.position.set(side * 0.38, 1.9 + bIdx * 0.45, (bIdx === 0 ? 1 : -1) * 0.16);
    branch.rotation.z = -side * 0.78;
    group.add(branch);
  });

  if (biome === 'lake' || biome === 'kathmandu' || biome === 'everest' || biome === 'lumbini') {
    const cardMat = frondCardMat ?? foliageMat;
    // Inner dark pine core for shadow volume
    const innerCore = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.8, 7), foliageMat);
    innerCore.position.y = 3.2;
    group.add(innerCore);

    // 3 whorls of drooping Himalayan Deodar cedar needle-branch fronds
    const whorls = [
      { y: 2.35, count: 6, pitch: 1.05, geo: _pineFrondLarge },
      { y: 3.15, count: 5, pitch: 0.95, geo: _pineFrondMid },
      { y: 3.92, count: 4, pitch: 0.78, geo: _pineFrondTop },
    ];
    whorls.forEach((w, wIdx) => {
      for (let i = 0; i < w.count; i++) {
        const yaw = (i / w.count) * Math.PI * 2 + wIdx * 0.55 + variant * 0.8;
        const pivot = new THREE.Group();
        pivot.position.set(0, w.y + (i % 2) * 0.12, 0);
        pivot.rotation.y = yaw;

        const frond = new THREE.Mesh(w.geo, cardMat);
        frond.rotation.x = -w.pitch;
        frond.castShadow = true;
        pivot.add(frond);
        group.add(pivot);
      }
    });
  } else {
    const cardMat = frondCardMat ?? foliageMat;
    // Gnarled spreading maple / rhododendron foliage cards in 3D crossed clusters
    const clusters = [
      { x: 0, y: 3.65, z: 0, s: 1.08 },
      { x: -0.78, y: 2.95, z: 0.42, s: 0.88 },
      { x: 0.75, y: 3.0, z: -0.38, s: 0.92 },
      { x: -0.25, y: 3.35, z: -0.68, s: 0.84 },
      { x: 0.3, y: 3.3, z: 0.66, s: 0.86 },
    ];
    clusters.forEach((c, idx) => {
      for (let cross = 0; cross < 2; cross++) {
        const card = new THREE.Mesh(_leafCardGeo, cardMat);
        card.position.set(c.x, c.y + 0.65, c.z);
        card.rotation.y = variant + idx * 0.9 + cross * (Math.PI / 2);
        card.rotation.x = cross === 0 ? 0.32 : -0.28;
        card.scale.setScalar(c.s);
        card.castShadow = true;
        group.add(card);
      }
    });
  }

  return group;
}

export function createPalmTree(textures: ProceduralTextureSet, variant = 0): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0x8a6440,
    roughness: 0.9,
  });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.72,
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
  for (let c = 0; c < 3; c++) {
    const ang = (c / 3) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), nutMat);
    nut.position.set(
      crownPos.x + Math.cos(ang) * 0.2,
      crownPos.y - 0.12,
      crownPos.z + Math.sin(ang) * 0.2
    );
    group.add(nut);
  }

  // 7 arching emerald palm fronds
  const frondGeo = makeCurvedFrondGeo(0.95, 2.5, 0.72);
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + variant * 0.5;
    const pivot = new THREE.Group();
    pivot.position.copy(crownPos);
    pivot.rotation.y = yaw;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.x = -1.25 - (i % 2) * 0.16;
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

