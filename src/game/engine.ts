import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SledAudioEngine } from './audio';
import {
  createBoulder,
  createBoostRamp,
  createChicken,
  createCoin,
  createCrystalPickup,
  createCuteHeroRig,
  createDetailedTree,
  createFenceBarrier,
  createGrassClumpGeometry,
  createHaystack,
  createHeartPickup,
  createHimalayanMountainRange,
  createLotusCluster,
  createNepaliBus,
  createNepaliGate,
  createNepaliHouse,
  createPalmTree,
  createPhewaBoat,
  createRiverStoneGeometry,
  createStupa,
  createYak,
  type RabbitSledRig,
} from './models';
import {
  BIOME_LABELS,
  BOOST_SPEED_BONUS,
  checkCollectiblePickup,
  computeScore,
  COYOTE_TIME_SEC,
  evaluateJump,
  evaluateObstacleCollisions,
  getBiomeForSegmentIndex,
  getDifficultyAtDistance,
  GRAVITY,
  INVULNERABILITY_SEC,
  JUMP_BUFFER_SEC,
  loadBestStats,
  MAX_HEARTS,
  PLAYER_RADIUS,
  RAMP_LAUNCH_MIN_VY,
  resolveSupportHeight,
  saveBestStats,
  TRACK_HALF_WIDTH,
} from './rules';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  BiomeType,
  CharacterId,
  CollectibleSpec,
  GameState,
  HudSnapshot,
  ObstacleKind,
  ObstacleSpec,
  RampSpec,
  RoofPlatformSpec,
  RunSummary,
  SurfaceType,
  TrackSegmentSpec,
} from './types';

interface BuiltSegment {
  spec: TrackSegmentSpec;
  group: THREE.Group;
  ramps: RampSpec[];
  roofs: RoofPlatformSpec[];
  obstacles: Array<{ spec: ObstacleSpec; mesh: THREE.Group; warningMesh?: THREE.Mesh }>;
  collectibles: Array<{ spec: CollectibleSpec; mesh: THREE.Group }>;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const SEGMENT_LENGTH = 48;
const TRAIL_POINTS = 56;
const PARTICLE_POOL_SIZE = 160;

// Module-scope scratch math objects (Zero GC in render loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleV = new THREE.Vector3();
const _colorTmp = new THREE.Color();

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onStateChange: (state: GameState, summary?: RunSummary) => void;
  onCoinsEarned?: (coins: number) => void;
}

export interface EngineOptions {
  initialCharacter?: CharacterId;
  initialLocation?: BiomeType;
}

export class KharayoGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dirLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private audio = new SledAudioEngine();
  private isSoftwareGl: boolean;

  private rabbitRig: RabbitSledRig;
  private contactShadow: THREE.Mesh;
  private mountainRange: THREE.Group;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;

  // Dynamic carved trail ribbon
  private trailGeo: THREE.BufferGeometry;
  private trailMat: THREE.MeshBasicMaterial;
  private trailMesh: THREE.Mesh;
  private trailPositions: Float32Array;
  private trailUvs: Float32Array;
  private trailHistoryX = new Float32Array(TRAIL_POINTS);
  private trailHistoryY = new Float32Array(TRAIL_POINTS);
  private trailHistoryZ = new Float32Array(TRAIL_POINTS);
  private trailHistoryColor = new THREE.Color(0xe0f2fe);

  // Pooled particle InstancedMesh
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Endless world streaming
  private builtSegments: BuiltSegment[] = [];
  private nextSegmentIndex = 0;
  private nextEntityId = 1;

  // Shared segment materials & instanced shoreline geometries
  private waterGroundMat: THREE.MeshPhysicalMaterial;
  private waterShaderRef: { uniforms: { uTime: { value: number } } } | null = null;
  private pokharaGroundMat: THREE.MeshStandardMaterial;
  private mustangGroundMat: THREE.MeshStandardMaterial;
  private kathmanduGroundMat: THREE.MeshStandardMaterial;
  private everestGroundMat: THREE.MeshPhysicalMaterial;
  private chitwanWaterMat: THREE.MeshPhysicalMaterial;
  private lumbiniWaterMat: THREE.MeshPhysicalMaterial;
  private bankMats: Record<BiomeType, THREE.MeshStandardMaterial>;
  private stoneEdgeMat: THREE.MeshStandardMaterial;
  private foliageMat: THREE.MeshStandardMaterial;
  private reedMat: THREE.MeshStandardMaterial;
  private mustangGrassMat: THREE.MeshStandardMaterial;
  private treeTrunkMat: THREE.MeshStandardMaterial;
  private treeCrownMats: Record<BiomeType, THREE.MeshStandardMaterial>;
  private pineCardMat: THREE.MeshStandardMaterial;
  private autumnCardMat: THREE.MeshStandardMaterial;
  private woodMat: THREE.MeshStandardMaterial;
  private cableMat: THREE.MeshStandardMaterial;
  private shoreStoneGeo: THREE.BufferGeometry;
  private shoreReedGeo: THREE.BufferGeometry;

  // Game state
  private gameState: GameState = 'title';
  private frameId = 0;
  private lastTimeMs = 0;
  private elapsedTime = 0;
  private hudEmitAccumulator = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;

  // Player physics
  private px = 0;
  private py = 0;
  private pz = 0;
  private vx = 0;
  private vy = 0;
  private forwardSpeed = 20;
  private isGrounded = true;
  private lastSurface: SurfaceType = 'water';
  private currentBiome: BiomeType = 'lake';
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private invulnTimer = 0;
  private boostTimer = 0;
  private boostCharge = 0;
  private squashX = 1;
  private squashY = 1;
  private rollAngle = 0;
  private airFlipAngle = 0;

  // Score & run stats
  private hearts = MAX_HEARTS;
  private coins = 0;
  private bankedCoinsThisRun = 0;
  private selectedCharacter: CharacterId = 'rabbit';
  private startLocation: BiomeType = 'lake';
  private combo = 1;
  private comboDecayTimer = 0;
  private maxCombo = 1;
  private nearMissCount = 0;
  private bestDistance = 0;
  private bestScore = 0;
  private endBeatTimer = 0;
  private pendingSummary: RunSummary | null = null;

  // Unified input state (tracks active steering pointer ID independently from Jump/Boost buttons)
  private keysHeld = new Set<string>();
  private steerPointerId: number | null = null;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerLastX = 0;
  private pointerStartTime = 0;
  private pointerMovedDist = 0;
  private swipeSteerVelocity = 0;
  private swipeJumpTriggered = false;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  // Camera smooth tracking
  private camPos = new THREE.Vector3(0, 4.8, 9.5);
  private camLook = new THREE.Vector3(0, 1.4, -10);

  constructor(container: HTMLElement, callbacks: EngineCallbacks, options?: EngineOptions) {
    this.container = container;
    this.callbacks = callbacks;
    if (options?.initialCharacter) this.selectedCharacter = options.initialCharacter;
    if (options?.initialLocation) {
      this.startLocation = options.initialLocation;
      this.currentBiome = options.initialLocation;
    }

    const saved = loadBestStats();
    this.bestDistance = saved.bestDistance;
    this.bestScore = saved.bestScore;

    // 1. Software WebGL Probe
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    // 2. Renderer Setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.tabIndex = 0;
    this.container.appendChild(this.renderer.domElement);

    // 3. Atmospheric Himalayan Sky Dome (Rayleigh gradient + warm sun aureole + high cirrus wisps)
    this.scene = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(540, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1f6bb3) },
        midColor: { value: new THREE.Color(0x64b3e4) },
        horizonColor: { value: new THREE.Color(0xd2ebfa) },
        sunDir: { value: new THREE.Vector3(0.38, 0.34, -0.86).normalize() },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform float uTime;
        varying vec3 vLocalDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.72, h));

          // Warm solar scattering halo & soft sunlit disc
          float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
          col += vec3(1.0, 0.9, 0.72) * pow(sunDot, 10.0) * 0.22;
          col += vec3(1.0, 0.97, 0.9) * smoothstep(0.9965, 0.9993, sunDot) * 0.75;

          // Subtle high-altitude cirrus cloud wisps
          if (h > 0.04) {
            vec2 skyUv = dir.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.008, -uTime * 0.004);
            float c1 = vnoise(skyUv * 1.8) * 0.6 + vnoise(skyUv * 4.2 + 3.1) * 0.4;
            float cloud = smoothstep(0.56, 0.86, c1) * smoothstep(0.05, 0.22, h) * (1.0 - smoothstep(0.45, 0.85, h));
            col = mix(col, vec3(0.97, 0.98, 1.0), cloud * 0.34);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    this.scene.background = new THREE.Color(0x88c9ee);
    this.scene.fog = new THREE.Fog(0xc4e5f7, 96, 320);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 4. Camera (adjust FOV nicely for portrait mobile vs desktop widescreen)
    const aspect = width / height;
    const baseFov = aspect < 0.85 ? 68 : 58;
    this.camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.1, 900);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // 5. Warm/Cool 3-Point Outdoor Himalayan Lighting (crisp sunlight + cool alpine fill)
    const hemiLight = new THREE.HemisphereLight(0xbbe4ff, 0x4b3b2c, 0.78);
    hemiLight.position.set(0, 60, 0);
    this.scene.add(hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.dirLight.position.set(24, 36, 18);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.width = 1024;
    this.dirLight.shadow.mapSize.height = 1024;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 110;
    const d = 24;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // 6. Procedural Textures & Realistic PBR Track Materials
    this.textures = createProceduralTextures(this.renderer);

    this.waterGroundMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.waterMap,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    this.waterGroundMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uHalfWidth = { value: TRACK_HALF_WIDTH + 0.9 };
      this.waterShaderRef = shader as unknown as { uniforms: { uTime: { value: number } } };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWaterWorldPos;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uHalfWidth;
           varying vec3 vWaterWorldPos;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
           float fresnelW = pow(clamp(1.0 - abs(viewDirW.y), 0.0, 1.0), 3.4);
           float shoreDist = max(0.0, uHalfWidth - abs(vWaterWorldPos.x));
           float shallowFactor = 1.0 - smoothstep(0.0, 2.4, shoreDist);
           float ripple = sin(vWaterWorldPos.x * 1.6 + vWaterWorldPos.z * 0.9 - uTime * 2.4) * 0.5
                        + cos(vWaterWorldPos.x * 2.3 - vWaterWorldPos.z * 1.4 + uTime * 1.9) * 0.5;
           vec3 deepGlacial = vec3(0.035, 0.21, 0.31);
           vec3 shallowJade = vec3(0.08, 0.37, 0.42);
           vec3 skyReflect = vec3(0.70, 0.86, 0.97);
           vec3 baseWater = mix(deepGlacial, shallowJade, shallowFactor * 0.72);
           diffuseColor.rgb = mix(diffuseColor.rgb * 0.55 + baseWater * 0.65, skyReflect, fresnelW * 0.68);
           float glint = pow(max(0.0, ripple), 4.0) * (0.14 + fresnelW * 0.25);
           diffuseColor.rgb += vec3(0.85, 0.95, 1.0) * glint;
           float foamLine = smoothstep(0.55, 0.05, shoreDist + ripple * 0.14);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.92, 0.96), foamLine * 0.42);`
        );
    };

    this.pokharaGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.mustardGrassMap,
      normalMap: this.textures.alpineGrassNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
    });
    this.mustangGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.mustangEarthMap,
      normalMap: this.textures.rockNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.kathmanduGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneRoadMap,
      normalMap: this.textures.stoneNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.18,
    });
    this.everestGroundMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.everestIceMap,
      normalMap: this.textures.rockNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    this.chitwanWaterMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.waterMap,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      color: 0x38b2ac,
      roughness: 0.1,
      metalness: 0.14,
      clearcoat: 0.95,
      clearcoatRoughness: 0.07,
    });
    this.lumbiniWaterMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.waterMap,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0x67e8f9,
      roughness: 0.08,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    this.bankMats = {
      lake: new THREE.MeshStandardMaterial({
        map: this.textures.alpineGrassMap,
        normalMap: this.textures.alpineGrassNormal,
        normalScale: new THREE.Vector2(1.05, 1.05),
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.9,
      }),
      pokhara: new THREE.MeshStandardMaterial({
        map: this.textures.mustardGrassMap,
        normalMap: this.textures.alpineGrassNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        vertexColors: true,
        color: 0xf4c47a,
        roughness: 0.9,
      }),
      mustang: new THREE.MeshStandardMaterial({
        map: this.textures.mustangEarthMap,
        normalMap: this.textures.rockNormal,
        normalScale: new THREE.Vector2(1.1, 1.1),
        color: 0xffffff,
        roughness: 0.92,
      }),
      kathmandu: new THREE.MeshStandardMaterial({
        map: this.textures.stoneRoadMap,
        normalMap: this.textures.stoneNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        color: 0x94a3b8,
        roughness: 0.8,
      }),
      everest: new THREE.MeshStandardMaterial({
        map: this.textures.everestIceMap,
        normalMap: this.textures.rockNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.62,
      }),
      chitwan: new THREE.MeshStandardMaterial({
        map: this.textures.chitwanSandMap,
        normalMap: this.textures.alpineGrassNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.88,
      }),
      lumbini: new THREE.MeshStandardMaterial({
        map: this.textures.alpineGrassMap,
        normalMap: this.textures.alpineGrassNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        vertexColors: true,
        color: 0xa7f3d0,
        roughness: 0.86,
      }),
    };
    this.stoneEdgeMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneRoadMap,
      normalMap: this.textures.rockNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      color: 0x9ca3af,
      roughness: 0.88,
    });
    this.foliageMat = new THREE.MeshStandardMaterial({
      color: 0xea7a14,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    this.reedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });
    this.mustangGrassMat = new THREE.MeshStandardMaterial({
      color: 0xca8a04,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    this.treeTrunkMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodPlankMap,
      normalMap: this.textures.woodNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      color: 0x704a30,
      roughness: 0.9,
    });
    this.treeCrownMats = {
      lake: new THREE.MeshStandardMaterial({ color: 0x163f22, roughness: 0.9 }),
      pokhara: new THREE.MeshStandardMaterial({ color: 0xb84612, roughness: 0.88 }),
      mustang: new THREE.MeshStandardMaterial({ color: 0xa85808, roughness: 0.9 }),
      kathmandu: new THREE.MeshStandardMaterial({ color: 0x164a28, roughness: 0.9 }),
      everest: new THREE.MeshStandardMaterial({ color: 0xe2eef8, roughness: 0.72 }),
      chitwan: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 }),
      lumbini: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86 }),
    };
    this.pineCardMat = new THREE.MeshStandardMaterial({
      map: this.textures.pineBranchMap,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.86,
    });
    this.autumnCardMat = new THREE.MeshStandardMaterial({
      map: this.textures.autumnLeafMap,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.84,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodPlankMap,
      normalMap: this.textures.woodNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xffffff,
      roughness: 0.78,
    });
    this.cableMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.4,
      metalness: 0.75,
    });
    this.shoreStoneGeo = createRiverStoneGeometry(0.68, 2.1);
    this.shoreReedGeo = createGrassClumpGeometry();

    // 7. Distant Sculpted Snow-Capped Himalayan Peaks & Foothills
    this.mountainRange = createHimalayanMountainRange(this.textures);
    this.scene.add(this.mountainRange);

    // 8. Hero Character & Inflatable Sled + Contact Shadow
    this.rabbitRig = createCuteHeroRig(this.textures, this.selectedCharacter);
    this.scene.add(this.rabbitRig.root);

    this.contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 20),
      new THREE.MeshBasicMaterial({
        map: this.textures.contactShadowMap,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
      })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.02;
    this.scene.add(this.contactShadow);

    // 9. Feathered Foamy Carved Trail Ribbon (zero-GC pre-allocated vertex + UV buffer)
    this.trailPositions = new Float32Array(TRAIL_POINTS * 2 * 3);
    this.trailUvs = new Float32Array(TRAIL_POINTS * 2 * 2);
    const indices: number[] = [];
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const v = i / (TRAIL_POINTS - 1);
      const uIdx = i * 4;
      this.trailUvs[uIdx] = 0;
      this.trailUvs[uIdx + 1] = v;
      this.trailUvs[uIdx + 2] = 1;
      this.trailUvs[uIdx + 3] = v;
      if (i < TRAIL_POINTS - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = (i + 1) * 2;
        const dIdx = c + 1;
        indices.push(a, b, c, b, dIdx, c);
      }
    }
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailGeo.setAttribute('uv', new THREE.BufferAttribute(this.trailUvs, 2));
    this.trailGeo.setIndex(indices);
    this.trailMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      alphaMap: this.textures.trailAlphaMap,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.trailMesh = new THREE.Mesh(this.trailGeo, this.trailMat);
    this.trailMesh.frustumCulled = false;
    this.scene.add(this.trailMesh);

    // 10. Pooled Round Droplet / Dust Particle System
    const pGeo = new THREE.IcosahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _colorTmp);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // 11. Build initial world ahead of spawn
    this.resetWorld();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 12. ResizeObserver & Event Listeners
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindInputEvents();

    // Render initial frame immediately so Title Screen never shows blank background
    this.snapTitleCamera();
    this.updateTitleShowcase(0.016);
    this.renderer.render(this.scene, this.camera);

    // Start frame loop
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.85 ? 72 : 58;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.gameState === 'title') {
      this.snapTitleCamera();
    }
    this.renderer.render(this.scene, this.camera);
  }

  private bindInputEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private unbindInputEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.swipeSteerVelocity = 0;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.steerPointerId = null;
      this.swipeSteerVelocity = 0;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startRun();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'playing') {
        e.preventDefault();
        this.pauseGame();
      } else if (this.gameState === 'paused') {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyR' && (this.gameState === 'playing' || this.gameState === 'paused' || this.gameState === 'gameover')) {
      this.startRun();
      return;
    }

    if (this.gameState === 'gameover' && (code === 'Enter' || code === 'Space')) {
      e.preventDefault();
      this.startRun();
      return;
    }

    if (this.gameState !== 'playing') return;

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      e.preventDefault();
      if (!e.repeat) {
        this.jumpBufferTimer = JUMP_BUFFER_SEC;
      }
    }

    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.activateManualBoost();
    }

    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysHeld.delete(code);
    // Variable jump height cut when releasing jump early while ascending
    if (
      (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') &&
      this.vy > 3.5 &&
      this.gameState === 'playing'
    ) {
      this.vy *= 0.52;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.gameState !== 'playing') return;
    if (this.steerPointerId !== null) return;
    this.steerPointerId = e.pointerId;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic pointer cannot be captured
    }
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.pointerLastX = e.clientX;
    this.pointerStartTime = performance.now();
    this.pointerMovedDist = 0;
    this.swipeJumpTriggered = false;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.steerPointerId !== e.pointerId || this.gameState !== 'playing') return;
    const dx = e.clientX - this.pointerLastX;
    const totalDy = e.clientY - this.pointerStartY;
    this.pointerMovedDist += Math.abs(dx) + Math.abs(e.clientY - this.pointerStartY) * 0.15;
    this.pointerLastX = e.clientX;

    // Smooth, balanced drag steering tuned for both portrait thumbs and wide screens
    const vw = Math.max(320, this.container.clientWidth);
    const sensitivity = vw < 640 ? 18.5 : 22;
    const steerDelta = (dx / vw) * sensitivity;
    this.px = THREE.MathUtils.clamp(this.px + steerDelta, -TRACK_HALF_WIDTH, TRACK_HALF_WIDTH);
    this.swipeSteerVelocity = THREE.MathUtils.clamp(steerDelta * 36, -15, 15);

    // Swipe up anywhere to jump effortlessly on mobile
    if (!this.swipeJumpTriggered && totalDy < -28) {
      this.swipeJumpTriggered = true;
      this.jumpBufferTimer = JUMP_BUFFER_SEC;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.steerPointerId !== e.pointerId) return;
    const elapsed = performance.now() - this.pointerStartTime;
    // Quick tap jumps!
    if (this.gameState === 'playing' && !this.swipeJumpTriggered && elapsed < 240 && this.pointerMovedDist < 18) {
      this.jumpBufferTimer = JUMP_BUFFER_SEC;
    }
    this.steerPointerId = null;
  };

  // Public UI Hooks
  public triggerJump(): void {
    this.audio.unlock();
    if (this.gameState === 'playing') {
      this.jumpBufferTimer = JUMP_BUFFER_SEC;
    }
  }

  public activateManualBoost(): void {
    if (this.gameState !== 'playing') return;
    if (this.boostCharge >= 1 && this.boostTimer <= 0) {
      this.boostCharge = 0;
      this.boostTimer = 2.6;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      this.audio.playBoost();
      this.spawnBurst(this.px, this.py + 0.4, this.pz, 16, 0x38bdf8, 8);
    }
  }

  public setCharacter(characterId: CharacterId): void {
    if (this.disposed || this.selectedCharacter === characterId) return;
    this.selectedCharacter = characterId;
    const prevPos = this.rabbitRig.root.position.clone();
    const prevRot = this.rabbitRig.root.rotation.clone();
    const prevGroupRotY = this.rabbitRig.rabbitGroup.rotation.y;
    const prevVisible = this.rabbitRig.root.visible;

    this.scene.remove(this.rabbitRig.root);
    this.rabbitRig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.rabbitRig = createCuteHeroRig(this.textures, characterId);
    this.rabbitRig.root.position.copy(prevPos);
    this.rabbitRig.root.rotation.copy(prevRot);
    this.rabbitRig.rabbitGroup.rotation.y = prevGroupRotY;
    this.rabbitRig.root.visible = prevVisible;
    this.scene.add(this.rabbitRig.root);

    if (this.gameState === 'title') {
      this.updateTitleShowcase(0.016);
    }
    this.renderer.render(this.scene, this.camera);
  }

  public setStartLocation(biome: BiomeType): void {
    if (this.disposed || this.startLocation === biome) return;
    this.startLocation = biome;
    if (this.gameState === 'title') {
      this.resetWorld();
      this.snapTitleCamera();
      this.updateTitleShowcase(0.016);
      this.emitHud();
      this.renderer.render(this.scene, this.camera);
    }
  }

  private commitRunCoins(): void {
    const delta = Math.max(0, this.coins - this.bankedCoinsThisRun);
    if (delta > 0) {
      this.bankedCoinsThisRun = this.coins;
      this.callbacks.onCoinsEarned?.(delta);
    }
  }

  public startRun(): void {
    this.commitRunCoins();
    this.audio.unlock();
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.swipeSteerVelocity = 0;
    this.resetWorld();
    this.gameState = 'playing';
    document.body.dataset.state = 'playing';
    this.renderer.domElement.focus();
    this.emitHud();
    this.callbacks.onStateChange('playing');
  }

  public pauseGame(): void {
    if (this.gameState !== 'playing') return;
    this.gameState = 'paused';
    document.body.dataset.state = 'paused';
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.audio.updateSlideLoop(false, 0, 'water', true);
    this.callbacks.onStateChange('paused');
  }

  public resumeGame(): void {
    if (this.gameState !== 'paused') return;
    this.audio.unlock();
    this.gameState = 'playing';
    document.body.dataset.state = 'playing';
    this.lastTimeMs = performance.now();
    this.renderer.domElement.focus();
    this.callbacks.onStateChange('playing');
  }

  public returnToTitle(): void {
    this.commitRunCoins();
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.resetWorld();
    this.gameState = 'title';
    this.snapTitleCamera();
    document.body.dataset.state = 'title';
    this.audio.updateSlideLoop(false, 0, 'water', true);
    this.callbacks.onStateChange('title');
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    return muted;
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  private resetWorld(): void {
    // Dispose / remove old segments
    for (const seg of this.builtSegments) {
      this.scene.remove(seg.group);
    }
    this.builtSegments = [];
    this.nextSegmentIndex = 0;

    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.vx = 0;
    this.vy = 0;
    this.forwardSpeed = 20;
    this.isGrounded = true;
    this.currentBiome = this.startLocation;
    this.lastSurface =
      this.startLocation === 'lake' || this.startLocation === 'chitwan' || this.startLocation === 'lumbini'
        ? 'water'
        : this.startLocation === 'kathmandu' || this.startLocation === 'everest'
        ? 'stone'
        : 'grass';
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 0;
    this.boostTimer = 0;
    this.boostCharge = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.rollAngle = 0;
    this.airFlipAngle = 0;

    this.hearts = MAX_HEARTS;
    this.coins = 0;
    this.bankedCoinsThisRun = 0;
    this.combo = 1;
    this.comboDecayTimer = 0;
    this.maxCombo = 1;
    this.nearMissCount = 0;
    this.endBeatTimer = 0;
    this.pendingSummary = null;

    this.rabbitRig.root.position.set(0, 0, 0);
    this.rabbitRig.root.rotation.set(0, 0, 0);
    this.rabbitRig.root.scale.set(1, 1, 1);
    this.rabbitRig.rabbitGroup.rotation.set(0, 0, 0);
    this.rabbitRig.leftArm.rotation.set(0, 0, 0);
    this.rabbitRig.rightArm.rotation.set(0, 0, 0);
    this.rabbitRig.root.visible = true;

    for (let i = 0; i < TRAIL_POINTS; i++) {
      this.trailHistoryX[i] = 0;
      this.trailHistoryY[i] = 0.03;
      this.trailHistoryZ[i] = i * 0.45;
    }
    this.updateTrailGeometry();

    // Generate 6 segments ahead (~288m)
    for (let i = 0; i < 6; i++) {
      this.spawnNextSegment();
    }

    this.camPos.set(0, 4.8, 9.2);
    this.camLook.set(0, 1.4, -10);
  }

  private spawnNextSegment(): void {
    const idx = this.nextSegmentIndex++;
    const zStart = 10 - idx * SEGMENT_LENGTH;
    const zEnd = zStart - SEGMENT_LENGTH;
    const zCenter = (zStart + zEnd) * 0.5;
    const biome = getBiomeForSegmentIndex(idx, this.startLocation);
    const diff = getDifficultyAtDistance(Math.max(0, -zStart));

    // Decide if this segment has a chasm (never in opening 2 water/starter segments)
    const hasChasm = idx >= 4 && biome !== 'lake' && biome !== 'lumbini' && Math.random() < diff.chasmChance;
    const chasmLen = hasChasm ? 13 : 0;
    const chasmCenter = zCenter - 4;
    const chasmZStart = hasChasm ? chasmCenter + chasmLen * 0.5 : undefined;
    const chasmZEnd = hasChasm ? chasmCenter - chasmLen * 0.5 : undefined;
    const bridgeX = hasChasm ? ((idx % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 2.5)) : undefined;
    const bridgeWidth = 3.5;

    const spec: TrackSegmentSpec = {
      id: idx,
      zStart,
      zEnd,
      length: SEGMENT_LENGTH,
      biome,
      hasChasm,
      chasmZStart,
      chasmZEnd,
      bridgeX,
      bridgeWidth,
    };

    const group = new THREE.Group();
    const groundMat =
      biome === 'lake'
        ? this.waterGroundMat
        : biome === 'pokhara'
        ? this.pokharaGroundMat
        : biome === 'mustang'
        ? this.mustangGroundMat
        : biome === 'everest'
        ? this.everestGroundMat
        : biome === 'chitwan'
        ? this.chitwanWaterMat
        : biome === 'lumbini'
        ? this.lumbiniWaterMat
        : this.kathmanduGroundMat;

    const trackWidth = (TRACK_HALF_WIDTH + 2.5) * 2;

    if (hasChasm && chasmZStart !== undefined && chasmZEnd !== undefined) {
      // Split ground before & after chasm
      const lenBefore = zStart - chasmZStart;
      if (lenBefore > 0.5) {
        const g1 = new THREE.Mesh(new THREE.BoxGeometry(trackWidth, 2, lenBefore), groundMat);
        g1.position.set(0, -1, zStart - lenBefore * 0.5);
        g1.receiveShadow = true;
        group.add(g1);
      }
      const lenAfter = chasmZEnd - zEnd;
      if (lenAfter > 0.5) {
        const g2 = new THREE.Mesh(new THREE.BoxGeometry(trackWidth, 2, lenAfter), groundMat);
        g2.position.set(0, -1, chasmZEnd - lenAfter * 0.5);
        g2.receiveShadow = true;
        group.add(g2);
      }

      // Glacial river water far below chasm
      const river = new THREE.Mesh(
        new THREE.PlaneGeometry(trackWidth + 24, chasmLen + 6),
        this.waterGroundMat
      );
      river.rotation.x = -Math.PI / 2;
      river.position.set(0, -4.5, chasmCenter);
      group.add(river);

      // Detailed Cable-Stayed Himalayan Suspension Bridge across chasm
      if (bridgeX !== undefined) {
        const bridgeLen = chasmLen + 2.6;
        const bridgeGroup = new THREE.Group();
        bridgeGroup.position.set(bridgeX, 0, chasmCenter);

        const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeWidth, 0.34, bridgeLen), this.woodMat);
        deck.position.y = 0.1;
        deck.castShadow = true;
        deck.receiveShadow = true;
        bridgeGroup.add(deck);

        // 4 Wooden suspension pylons + longitudinal guard cables
        [-bridgeWidth * 0.48, bridgeWidth * 0.48].forEach((sideX) => {
          [-bridgeLen * 0.44, bridgeLen * 0.44].forEach((endZ) => {
            const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8), this.treeTrunkMat);
            pylon.position.set(sideX, 1.1, endZ);
            pylon.castShadow = true;
            bridgeGroup.add(pylon);
          });

          // Top handrail cable & mid safety cable
          [0.9, 1.55].forEach((cy) => {
            const cable = new THREE.Mesh(
              new THREE.CylinderGeometry(0.032, 0.032, bridgeLen * 0.9, 6),
              this.cableMat
            );
            cable.rotation.x = Math.PI / 2;
            cable.position.set(sideX, cy, 0);
            bridgeGroup.add(cable);
          });
        });

        group.add(bridgeGroup);
      }
    } else {
      const ground = new THREE.Mesh(new THREE.BoxGeometry(trackWidth, 2, SEGMENT_LENGTH), groundMat);
      ground.position.set(0, -1, zCenter);
      ground.receiveShadow = true;
      group.add(ground);
    }

    // Undulating Sculpted Himalayan Hillsides + Natural Rocky/Grassy Shorelines (city curb only in Kathmandu)
    [-1, 1].forEach((side) => {
      if (biome === 'kathmandu') {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, SEGMENT_LENGTH), this.stoneEdgeMat);
        curb.position.set(side * (TRACK_HALF_WIDTH + 1.48), 0.12, zCenter);
        curb.receiveShadow = true;
        group.add(curb);
      }

      // Sculpted rolling hillside dipping naturally into damp pebble/earth bank at water edge
      const hillGeo = new THREE.PlaneGeometry(26, SEGMENT_LENGTH, 8, 10);
      hillGeo.rotateX(-Math.PI / 2);
      const pos = hillGeo.attributes.position;
      const useVertColors =
        biome === 'lake' ||
        biome === 'pokhara' ||
        biome === 'everest' ||
        biome === 'chitwan' ||
        biome === 'lumbini';
      const vCols = useVertColors ? new Float32Array(pos.count * 3) : null;
      const dampMud = new THREE.Color(0x5b5241);
      const mossTurf = new THREE.Color(0x4b6a2d);
      const sunlitHill = new THREE.Color(0xa6bd78);
      const pokharaBase = new THREE.Color(0x886b3a);
      const pokharaTop = new THREE.Color(0xf6dfba);
      const iceBlue = new THREE.Color(0xdbeafe);
      const snowWhite = new THREE.Color(0xf8fafc);
      const chitwanSand = new THREE.Color(0xd9b37c);
      const chitwanJungle = new THREE.Color(0x2f6f34);
      const lumbiniGrass = new THREE.Color(0x65a30d);

      for (let v = 0; v < pos.count; v++) {
        const vx = pos.getX(v);
        const vz = pos.getZ(v);
        const distOut = Math.max(0, side * vx + 13) / 26;
        const shoreDip = distOut < 0.06 ? -0.18 : 0;
        const undulate =
          Math.sin(vz * 0.18 + idx * 1.3 + side) * 0.95 * distOut +
          Math.cos(vx * 0.25 - vz * 0.12) * 0.42 * distOut;
        const slopeRise = shoreDip + Math.pow(distOut, 1.15) * 5.8 + undulate;
        pos.setY(v, slopeRise);

        if (vCols) {
          if (biome === 'lake') {
            _colorTmp.copy(dampMud);
            _colorTmp.lerp(mossTurf, THREE.MathUtils.clamp((distOut - 0.04) / 0.14, 0, 1));
            _colorTmp.lerp(sunlitHill, THREE.MathUtils.clamp((distOut - 0.18) / 0.55, 0, 1));
          } else if (biome === 'everest') {
            _colorTmp.copy(iceBlue).lerp(snowWhite, THREE.MathUtils.clamp(distOut / 0.45, 0, 1));
          } else if (biome === 'chitwan') {
            _colorTmp.copy(chitwanSand).lerp(chitwanJungle, THREE.MathUtils.clamp((distOut - 0.08) / 0.3, 0, 1));
          } else if (biome === 'lumbini') {
            _colorTmp.copy(dampMud).lerp(lumbiniGrass, THREE.MathUtils.clamp(distOut / 0.28, 0, 1));
          } else {
            _colorTmp.copy(pokharaBase).lerp(pokharaTop, THREE.MathUtils.clamp(distOut / 0.35, 0, 1));
          }
          vCols[v * 3] = _colorTmp.r;
          vCols[v * 3 + 1] = _colorTmp.g;
          vCols[v * 3 + 2] = _colorTmp.b;
        }
      }
      if (vCols) {
        hillGeo.setAttribute('color', new THREE.BufferAttribute(vCols, 3));
      }
      hillGeo.computeVertexNormals();

      const bank = new THREE.Mesh(hillGeo, this.bankMats[biome]);
      bank.position.set(side * (TRACK_HALF_WIDTH + 13.2), 0.02, zCenter);
      bank.receiveShadow = true;
      group.add(bank);
    });

    // Organic Instanced Weathered River Boulders & Pebbles along shoreline edges
    if (biome === 'lake' || biome === 'mustang' || biome === 'everest') {
      const rockCount = 34;
      const rocks = new THREE.InstancedMesh(this.shoreStoneGeo, this.stoneEdgeMat, rockCount);
      rocks.receiveShadow = true;
      for (let r = 0; r < rockCount; r++) {
        const side = r % 2 === 0 ? -1 : 1;
        const t = r / rockCount;
        const rz = zStart - t * SEGMENT_LENGTH - ((r * 1.37) % 1.4);
        const rx = side * (TRACK_HALF_WIDTH + 0.85 + Math.sin(r * 2.1 + idx) * 0.65);
        _v3A.set(rx, 0.02 + (r % 3) * 0.04, rz);
        _quat.setFromEuler(new THREE.Euler((r % 4) * 0.25, r * 1.4 + idx, (r % 3) * 0.2));
        const sz = r % 3 === 0 ? 0.48 : 0.72 + (r % 3) * 0.34;
        _scaleV.set(sz, sz * (0.48 + (r % 3) * 0.12), sz * (0.9 + ((r + 1) % 3) * 0.25));
        _mat4.compose(_v3A, _quat, _scaleV);
        rocks.setMatrixAt(r, _mat4);

        const tone = biome === 'everest' ? 0.92 : 0.72 + ((r * 37) % 10) * 0.032;
        _colorTmp.setRGB(tone * (biome === 'everest' ? 0.94 : 1), tone * 0.98, tone);
        rocks.setColorAt(r, _colorTmp);
      }
      rocks.instanceMatrix.needsUpdate = true;
      if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
      rocks.computeBoundingSphere();
      group.add(rocks);
    }

    // Detailed Multi-Frond Trees, Palm Trees, Lotus Blossoms, Phewa Boats & Wisdom-Eye Stupas
    const treeFrondMat =
      biome === 'lake' || biome === 'kathmandu' || biome === 'everest' || biome === 'lumbini'
        ? this.pineCardMat
        : this.autumnCardMat;
    for (let k = 0; k < 5; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const tz = zStart - 5 - k * 9.5;
      const tx = side * (TRACK_HALF_WIDTH + 3.2 + (k % 2) * 2.3);

      if ((biome === 'lake' || biome === 'chitwan') && k === 2) {
        // Moored colorful wooden boat floating near the shoreline
        const boat = createPhewaBoat(this.textures, side > 0 ? 0x0284c7 : 0xdc2626);
        boat.position.set(side * (TRACK_HALF_WIDTH + 0.1), 0.02, tz);
        boat.rotation.y = side * 0.16;
        group.add(boat);

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 8), this.treeTrunkMat);
        post.position.set(side * (TRACK_HALF_WIDTH + 1.1), 0.55, tz + 1.5);
        group.add(post);
      } else if (biome === 'lumbini') {
        // Floating pink & white Lumbini lotus clusters along canal edges + Stupa sanctuary landmarks
        const lotus = createLotusCluster(k % 2 === 0);
        lotus.position.set(side * (TRACK_HALF_WIDTH - 0.65), 0.02, tz);
        lotus.scale.setScalar(1.25);
        group.add(lotus);

        if (k === 1 || k === 3) {
          const stupa = createStupa(this.textures);
          stupa.position.set(tx + side * 1.4, 0.25, tz);
          stupa.scale.setScalar(0.85);
          group.add(stupa);
        } else {
          const tree = createDetailedTree(biome, this.treeTrunkMat, this.treeCrownMats[biome], idx + k, treeFrondMat);
          tree.position.set(tx, 0.28, tz);
          tree.scale.setScalar(0.95);
          group.add(tree);
        }
      } else if (biome === 'chitwan') {
        const palm = createPalmTree(this.textures, idx + k);
        palm.position.set(tx, 0.25, tz);
        palm.scale.setScalar(0.95 + ((idx + k) % 3) * 0.14);
        palm.rotation.y = (idx * 0.7 + k * 1.1) % (Math.PI * 2);
        group.add(palm);
      } else if (biome === 'kathmandu' || ((biome === 'mustang' || biome === 'everest') && k === 1)) {
        const stupa = createStupa(this.textures);
        stupa.position.set(tx + side * 1.4, 0.25, tz);
        stupa.scale.setScalar(0.85);
        group.add(stupa);
      } else {
        const tree = createDetailedTree(biome, this.treeTrunkMat, this.treeCrownMats[biome], idx + k, treeFrondMat);
        tree.position.set(tx, 0.28, tz);
        const s = 0.94 + ((idx + k) % 3) * 0.18;
        tree.scale.setScalar(s);
        tree.rotation.y = (idx * 0.7 + k * 1.1) % (Math.PI * 2);
        group.add(tree);
      }
    }

    // Lush Multi-Blade Lakeside Reed & Meadow Grass Clumps with per-instance tint variation
    if (biome !== 'kathmandu' && biome !== 'everest') {
      const bladeCount = biome === 'lake' || biome === 'chitwan' || biome === 'lumbini' ? 48 : 44;
      const bladeMat =
        biome === 'lake' || biome === 'chitwan' || biome === 'lumbini'
          ? this.reedMat
          : biome === 'pokhara'
          ? this.foliageMat
          : this.mustangGrassMat;
      const blades = new THREE.InstancedMesh(this.shoreReedGeo, bladeMat, bladeCount);
      for (let b = 0; b < bladeCount; b++) {
        const side = b % 2 === 0 ? -1 : 1;
        const offsetX =
          biome === 'lake' || biome === 'chitwan' || biome === 'lumbini'
            ? TRACK_HALF_WIDTH + 0.92 + (b % 5) * 0.55
            : TRACK_HALF_WIDTH - 0.35 - (b % 5) * 0.65;
        const bx = side * offsetX + (Math.random() - 0.5) * 0.9;
        const bz = zStart - (b / bladeCount) * SEGMENT_LENGTH;
        _v3A.set(bx, biome === 'lake' || biome === 'chitwan' || biome === 'lumbini' ? 0.04 : 0.0, bz);
        _quat.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.18, Math.random() * Math.PI, (Math.random() - 0.5) * 0.18));
        _scaleV.setScalar(0.75 + Math.random() * 0.5);
        _mat4.compose(_v3A, _quat, _scaleV);
        blades.setMatrixAt(b, _mat4);
        if (biome === 'lake') {
          const g = 0.42 + ((b * 17) % 10) * 0.022;
          _colorTmp.setRGB(0.24 + (b % 3) * 0.04, g, 0.13);
          blades.setColorAt(b, _colorTmp);
        }
      }
      blades.instanceMatrix.needsUpdate = true;
      if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
      blades.computeBoundingSphere();
      group.add(blades);
    }

    // Nepali Prayer-Flag Torana Gate framed visibly along the perspective corridor on Segment 0
    if (idx === 0) {
      const gate = createNepaliGate(this.textures, TRACK_HALF_WIDTH * 1.85);
      gate.position.set(0, 0, zStart - 28); // z = -18 on segment 0 for dramatic poster framing
      group.add(gate);
    } else if (idx % 2 === 0) {
      const gate = createNepaliGate(this.textures, TRACK_HALF_WIDTH * 1.85);
      gate.position.set(0, 0, zStart - 10);
      group.add(gate);
    }

    const ramps: RampSpec[] = [];
    const roofs: RoofPlatformSpec[] = [];
    const obstacles: BuiltSegment['obstacles'] = [];
    const collectibles: BuiltSegment['collectibles'] = [];

    // Segment 0 is a clean welcoming Phewa Lake runway with coins & a gentle ramp leading to Gate 1
    if (idx === 0) {
      for (let c = 0; c < 5; c++) {
        this.addCollectible(group, collectibles, 'coin', 0, 0.75, -10 - c * 4.5);
      }
      const introRamp: RampSpec = {
        id: this.nextEntityId++,
        x: 0,
        y: 0,
        z: -33,
        width: 4.2,
        length: 7.5,
        height: 1.85,
        isBoostPad: true,
      };
      ramps.push(introRamp);
      const rMesh = createBoostRamp(this.textures, introRamp.width, introRamp.length, introRamp.height, true);
      rMesh.position.set(introRamp.x, introRamp.y, introRamp.z);
      group.add(rMesh);
    } else {
      // Spawn Ramps (before chasms or leading onto rideable Nepali house roofs!)
      if (hasChasm && chasmZStart !== undefined) {
        const rampX = bridgeX !== undefined ? -bridgeX * 0.6 : 0;
        const chasmRamp: RampSpec = {
          id: this.nextEntityId++,
          x: rampX,
          y: 0,
          z: chasmZStart + 5.2,
          width: 3.8,
          length: 7.2,
          height: 2.1,
          isBoostPad: true,
        };
        ramps.push(chasmRamp);
        const rMesh = createBoostRamp(this.textures, chasmRamp.width, chasmRamp.length, chasmRamp.height, true);
        rMesh.position.set(chasmRamp.x, chasmRamp.y, chasmRamp.z);
        group.add(rMesh);

        // Arc of coins over the chasm jump
        for (let c = 0; c < 3; c++) {
          this.addCollectible(group, collectibles, c === 1 ? 'crystal' : 'coin', rampX, 3.2 + (c === 1 ? 0.9 : 0), chasmCenter + 3 - c * 3);
        }
      } else if (biome === 'pokhara' && idx % 3 === 0) {
        // Rideable Nepali farmhouse roof with boost ramp entry (just like the barn roof in the video!)
        const rx = (idx % 2 === 0 ? 1 : -1) * 2.8;
        const houseW = 5.4;
        const houseL = 12;
        const roofY = 3.1;
        const houseZ = zCenter - 5;

        const houseMesh = createNepaliHouse(this.textures, houseW, houseL, roofY);
        houseMesh.position.set(rx, 0, houseZ);
        group.add(houseMesh);

        roofs.push({
          id: this.nextEntityId++,
          x: rx,
          y: roofY,
          z: houseZ,
          width: houseW + 0.4,
          length: houseL + 0.4,
        });

        const entryRamp: RampSpec = {
          id: this.nextEntityId++,
          x: rx,
          y: 0,
          z: houseZ + houseL * 0.5 + 4.4,
          width: 4.0,
          length: 8.6,
          height: roofY,
          isBoostPad: true,
        };
        ramps.push(entryRamp);
        const rMesh = createBoostRamp(this.textures, entryRamp.width, entryRamp.length, entryRamp.height, true);
        rMesh.position.set(entryRamp.x, 0, entryRamp.z);
        group.add(rMesh);

        // Roof bonus coins
        for (let c = 0; c < 4; c++) {
          this.addCollectible(group, collectibles, c === 2 ? 'crystal' : 'coin', rx, roofY + 0.85, houseZ + 4 - c * 2.8);
        }
      } else if (Math.random() < 0.55) {
        const rx = (Math.random() - 0.5) * (TRACK_HALF_WIDTH * 1.1);
        const rSpec: RampSpec = {
          id: this.nextEntityId++,
          x: rx,
          y: 0,
          z: zCenter + 4,
          width: 3.6,
          length: 7,
          height: 1.9,
          isBoostPad: Math.random() < 0.75,
        };
        ramps.push(rSpec);
        const rMesh = createBoostRamp(this.textures, rSpec.width, rSpec.length, rSpec.height, rSpec.isBoostPad);
        rMesh.position.set(rSpec.x, 0, rSpec.z);
        group.add(rMesh);

        for (let c = 0; c < 3; c++) {
          this.addCollectible(group, collectibles, 'coin', rx, 2.7 + (c === 1 ? 0.7 : 0), rSpec.z - 6 - c * 2.8);
        }
      }

      // Obstacles (always leaving clear lanes!)
      const slotCount = Math.round(2 + diff.obstacleDensity * 2.5);
      for (let s = 0; s < slotCount; s++) {
        const oz = zStart - 10 - (s / slotCount) * (SEGMENT_LENGTH - 15);
        if (hasChasm && chasmZStart !== undefined && chasmZEnd !== undefined && oz < chasmZStart + 4 && oz > chasmZEnd - 4) {
          continue;
        }

        // Avoid blocking ramp entries
        const blockedByRamp = ramps.some((r) => Math.abs(oz - r.z) < r.length * 0.7 + 2.5);
        if (blockedByRamp) continue;

        let kind: ObstacleKind;
        let ox = (Math.random() - 0.5) * (TRACK_HALF_WIDTH * 1.55);
        let vx = 0;
        let radius = 0.95;
        let height = 1.4;

        if (biome === 'lake' || biome === 'lumbini') {
          kind = Math.random() < 0.78 ? 'boulder' : 'fence';
          radius = kind === 'fence' ? 1.2 : 1.02;
          height = 1.3;
        } else if (biome === 'kathmandu' && Math.random() < diff.movingHazardChance + 0.15) {
          kind = 'bus';
          vx = (Math.random() < 0.5 ? 1 : -1) * (4.8 + Math.random() * 2.4);
          ox = vx > 0 ? -TRACK_HALF_WIDTH + 1.5 : TRACK_HALF_WIDTH - 1.5;
          radius = 1.45;
          height = 2.15;
        } else if ((biome === 'pokhara' || biome === 'chitwan') && Math.random() < diff.movingHazardChance) {
          kind = Math.random() < 0.7 ? 'chicken' : 'haystack';
          if (kind === 'chicken') {
            vx = (Math.random() < 0.5 ? 1 : -1) * 2.4;
            radius = 0.55;
            height = 0.9;
          } else {
            radius = 1.15;
            height = 1.55;
          }
        } else if ((biome === 'mustang' || biome === 'everest') && Math.random() < diff.movingHazardChance) {
          kind = 'yak';
          vx = (Math.random() < 0.5 ? 1 : -1) * 2.8;
          radius = 0.95;
          height = 1.45;
        } else {
          const roll = Math.random();
          if (biome === 'pokhara' && roll < 0.5) {
            kind = 'haystack';
            radius = 1.12;
            height = 1.55;
          } else if (roll < 0.75) {
            kind = 'fence';
            radius = 1.25;
            height = 1.3;
          } else {
            kind = 'boulder';
            radius = 1.0;
            height = 1.35;
          }
        }

        const obsSpec: ObstacleSpec = {
          id: this.nextEntityId++,
          kind,
          x: ox,
          y: 0,
          z: oz,
          radius,
          height,
          vx,
          minX: -TRACK_HALF_WIDTH + 0.6,
          maxX: TRACK_HALF_WIDTH - 0.6,
          hit: false,
          nearMissed: false,
          telegraphTriggered: false,
        };

        let obsMesh: THREE.Group;
        if (kind === 'haystack') obsMesh = createHaystack(this.textures);
        else if (kind === 'boulder') obsMesh = createBoulder(this.textures);
        else if (kind === 'fence') obsMesh = createFenceBarrier(this.textures);
        else if (kind === 'chicken') obsMesh = createChicken();
        else if (kind === 'yak') obsMesh = createYak();
        else obsMesh = createNepaliBus();

        obsMesh.position.set(ox, 0, oz);
        if (vx !== 0) {
          obsMesh.rotation.y = kind === 'bus' ? (vx > 0 ? 0 : Math.PI) : vx > 0 ? -Math.PI / 2 : Math.PI / 2;
        }
        group.add(obsMesh);

        // Telegraphed crossing lane stripe for Nepali buses
        let warningMesh: THREE.Mesh | undefined;
        if (kind === 'bus') {
          warningMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 2, 1.8),
            new THREE.MeshBasicMaterial({
              color: 0xf59e0b,
              transparent: true,
              opacity: 0.28,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -1,
            })
          );
          warningMesh.rotation.x = -Math.PI / 2;
          warningMesh.position.set(0, 0.03, oz);
          group.add(warningMesh);
        }

        obstacles.push({ spec: obsSpec, mesh: obsMesh, warningMesh });
      }

      // Coin trails along safe weaving lanes
      const coinLaneX = (Math.random() - 0.5) * (TRACK_HALF_WIDTH * 1.2);
      const coinCount = 4;
      for (let c = 0; c < coinCount; c++) {
        const cz = zStart - 12 - c * 4.2;
        if (hasChasm && chasmZStart !== undefined && chasmZEnd !== undefined && cz < chasmZStart && cz > chasmZEnd) {
          continue;
        }
        const kind = c === coinCount - 1 && idx % 4 === 0 ? 'heart' : 'coin';
        this.addCollectible(group, collectibles, kind, coinLaneX, 0.78, cz);
      }
    }

    this.scene.add(group);
    this.builtSegments.push({ spec, group, ramps, roofs, obstacles, collectibles });
  }

  private addCollectible(
    group: THREE.Group,
    list: BuiltSegment['collectibles'],
    kind: CollectibleSpec['kind'],
    x: number,
    y: number,
    z: number
  ): void {
    const spec: CollectibleSpec = {
      id: this.nextEntityId++,
      kind,
      x,
      y,
      z,
      radius: 0.55,
      collected: false,
    };
    const mesh =
      kind === 'coin' ? createCoin() : kind === 'heart' ? createHeartPickup() : createCrystalPickup();
    mesh.position.set(x, y, z);
    group.add(mesh);
    list.push({ spec, mesh });
  }

  private spawnBurst(x: number, y: number, z: number, count: number, hexColor: number, speed = 5.5): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.4;
      slot.y = y + Math.random() * 0.35;
      slot.z = z + (Math.random() - 0.5) * 0.4;
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 2.2 + Math.random() * speed * 0.75;
      slot.vz = Math.sin(angle) * spd * 0.5 + 2.5;
      slot.life = 0;
      slot.maxLife = 0.35 + Math.random() * 0.3;
      slot.scale = 0.7 + Math.random() * 0.8;
      slot.color.setHex(hexColor);
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) {
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      anyActive = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = 1 - p.life / p.maxLife;
      const s = p.scale * fade;
      _v3A.set(p.x, p.y, p.z);
      _quat.identity();
      _scaleV.set(s, s, s);
      _mat4.compose(_v3A, _quat, _scaleV);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyActive || this.particleCursor > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateTrailGeometry(): void {
    const halfWidth = this.lastSurface === 'water' ? 0.52 : 0.42;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const x = this.trailHistoryX[i];
      const y = this.trailHistoryY[i];
      const z = this.trailHistoryZ[i];
      const taper = 1 - i / (TRAIL_POINTS - 1);
      const w = halfWidth * (0.25 + 0.75 * taper);
      const idx = i * 6;
      this.trailPositions[idx] = x - w;
      this.trailPositions[idx + 1] = y;
      this.trailPositions[idx + 2] = z;

      this.trailPositions[idx + 3] = x + w;
      this.trailPositions[idx + 4] = y;
      this.trailPositions[idx + 5] = z;
    }
    this.trailGeo.attributes.position.needsUpdate = true;

    if (this.lastSurface === 'water') {
      this.trailHistoryColor.setHex(0xe0f7ff);
      this.trailMat.opacity = 0.72;
    } else if (this.lastSurface === 'grass') {
      this.trailHistoryColor.setHex(0x7c4a1d);
      this.trailMat.opacity = 0.78;
    } else if (this.lastSurface === 'stone') {
      this.trailHistoryColor.setHex(0x93c5fd);
      this.trailMat.opacity = 0.58;
    } else {
      this.trailHistoryColor.setHex(0xd6d3d1);
      this.trailMat.opacity = 0.35;
    }
    this.trailMat.color.copy(this.trailHistoryColor);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastTimeMs) / 1000;
    this.lastTimeMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    if (this.gameState === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.gameState === 'playing') {
      this.updatePlaying(dt);
    } else if (this.gameState === 'gameover') {
      this.updateParticles(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateEyeBlink(): void {
    const cycle = this.elapsedTime % 3.6;
    let blinkScale = 1;
    if (cycle > 3.42) {
      const p = (cycle - 3.42) / 0.18;
      blinkScale = Math.max(0.08, 1 - Math.sin(p * Math.PI) * 0.92);
    }
    for (let i = 0; i < this.rabbitRig.eyes.length; i++) {
      this.rabbitRig.eyes[i].scale.y = blinkScale;
    }
  }

  private snapTitleCamera(): void {
    const isPortrait = (this.camera.aspect || 1) < 0.85;
    this.camPos.set(0, isPortrait ? 1.56 : 1.48, isPortrait ? 3.35 : 2.95);
    this.camLook.set(0, isPortrait ? 0.62 : 0.68, -1.6);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateTitleShowcase(dt: number): void {
    // Cover-poster hero framing: character & sled large in the upper-center corridor,
    // leaving the lower third open for the bottom-anchored World Tour Nepal lockup.
    const bob = Math.sin(this.elapsedTime * 2.4) * 0.05;
    this.rabbitRig.root.position.set(0, bob, 0);
    this.rabbitRig.root.rotation.set(0.03, 0, Math.sin(this.elapsedTime * 1.4) * 0.04);
    this.rabbitRig.rabbitGroup.rotation.y = Math.PI * 0.93 + Math.sin(this.elapsedTime * 0.75) * 0.14;
    this.rabbitRig.headGroup.position.y = 1.04 + bob * 0.3;
    this.rabbitRig.headGroup.rotation.z = Math.sin(this.elapsedTime * 1.6) * 0.05;
    this.rabbitRig.leftEar.rotation.x = 0.08 + Math.sin(this.elapsedTime * 2.2) * 0.05;
    this.rabbitRig.rightEar.rotation.x = 0.1 + Math.cos(this.elapsedTime * 2.2) * 0.05;
    this.rabbitRig.rightArm.rotation.z = 1.18 + Math.sin(this.elapsedTime * 5.2) * 0.24;
    this.rabbitRig.leftArm.rotation.z = -0.18 + Math.cos(this.elapsedTime * 2.4) * 0.06;
    this.updateEyeBlink();

    const aspect = this.camera.aspect || 1;
    const isPortrait = aspect < 0.85;
    const panX = Math.sin(this.elapsedTime * 0.45) * (isPortrait ? 0.52 : 0.82);
    const panY = (isPortrait ? 1.56 : 1.48) + Math.sin(this.elapsedTime * 0.65) * 0.08;
    const camZ = isPortrait ? 3.35 : 2.95;
    _v3A.set(panX, panY, camZ);
    this.camPos.lerp(_v3A, 1 - Math.exp(-4.5 * dt));
    _v3B.set(0, isPortrait ? 0.62 : 0.68, -1.6);
    this.camLook.lerp(_v3B, 1 - Math.exp(-4.5 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.textures.waterMap.offset.y -= dt * 0.22;
    this.textures.waterNormal.offset.y -= dt * 0.16;
    this.textures.waterNormal.offset.x += dt * 0.03;
    this.skyMat.uniforms.uTime.value = this.elapsedTime;
    if (this.waterShaderRef) this.waterShaderRef.uniforms.uTime.value = this.elapsedTime;

    if (Math.random() < dt * 4.5) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const sx = side * (0.9 + Math.random() * 1.9);
      const sy = 0.55 + Math.random() * 1.4;
      const sz = -0.6 - Math.random() * 3.5;
      const hex = Math.random() < 0.5 ? 0xfde047 : 0xf9a8d4;
      this.spawnBurst(sx, sy, sz, 1, hex, 1.4);
    }
    this.updateParticles(dt);
  }

  private updatePlaying(dt: number): void {
    // Game Over final dramatic beat before modal
    if (this.endBeatTimer > 0) {
      this.endBeatTimer -= dt;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.6);
      this.updateParticles(dt);
      this.applyCameraTransform(dt);
      if (this.endBeatTimer <= 0 && this.pendingSummary) {
        this.gameState = 'gameover';
        document.body.dataset.state = 'gameover';
        this.audio.updateSlideLoop(false, 0, this.lastSurface, this.isGrounded);
        this.callbacks.onStateChange('gameover', this.pendingSummary);
      }
      return;
    }

    // Hitstop pauses simulation physics briefly on heavy impact while camera shake & particles run
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.4);
      this.updateParticles(dt);
      this.applyCameraTransform(dt);
      return;
    }

    const distance = Math.max(0, -this.pz);
    const diff = getDifficultyAtDistance(distance);
    const boostBonus = this.boostTimer > 0 ? BOOST_SPEED_BONUS : 0;
    const targetSpeed = diff.forwardSpeed + boostBonus;
    this.forwardSpeed = THREE.MathUtils.damp(this.forwardSpeed, targetSpeed, 4.5, dt);

    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.combo = 1;
    }

    // Steering input (keyboard + swipe decay)
    let steerInput = 0;
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) steerInput -= 1;
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) steerInput += 1;

    const targetVx = steerInput * 14.5 + this.swipeSteerVelocity;
    this.swipeSteerVelocity = THREE.MathUtils.damp(this.swipeSteerVelocity, 0, 12, dt);
    this.vx = THREE.MathUtils.damp(this.vx, targetVx, 14, dt);
    this.px = THREE.MathUtils.clamp(this.px + this.vx * dt, -TRACK_HALF_WIDTH, TRACK_HALF_WIDTH);
    this.pz -= this.forwardSpeed * dt;

    // Gather active segments, ramps, roofs, obstacles
    const allSegs: TrackSegmentSpec[] = [];
    const allRamps: RampSpec[] = [];
    const allRoofs: RoofPlatformSpec[] = [];
    const allObstacles: ObstacleSpec[] = [];

    for (let i = 0; i < this.builtSegments.length; i++) {
      const bs = this.builtSegments[i];
      allSegs.push(bs.spec);
      for (let r = 0; r < bs.ramps.length; r++) allRamps.push(bs.ramps[r]);
      for (let rf = 0; rf < bs.roofs.length; rf++) allRoofs.push(bs.roofs[rf]);
      for (let o = 0; o < bs.obstacles.length; o++) allObstacles.push(bs.obstacles[o].spec);
    }

    // Update current biome
    for (let i = 0; i < allSegs.length; i++) {
      const s = allSegs[i];
      if (this.pz <= s.zStart && this.pz >= s.zEnd) {
        this.currentBiome = s.biome;
        break;
      }
    }

    // Support & Ramp Physics
    const support = resolveSupportHeight(this.px, this.py, this.pz, allSegs, allRamps, allRoofs);
    const wasGrounded = this.isGrounded;

    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // Jump evaluation (coyote + input buffer)
    const jumpEval = evaluateJump(this.vy, this.isGrounded, this.coyoteTimer, this.jumpBufferTimer);
    if (jumpEval.jumped) {
      this.vy = jumpEval.newVy;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.isGrounded = false;
      this.squashX = 0.82;
      this.squashY = 1.22;
      this.audio.playJump();
      this.spawnBurst(this.px, this.py + 0.1, this.pz, 6, this.lastSurface === 'water' ? 0xe0f2fe : 0xfbbf24, 3.8);
    }

    // Fast tuck / drop with S or ArrowDown
    const fastDrop = this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS');
    const grav = fastDrop && !this.isGrounded ? GRAVITY * 1.85 : GRAVITY;
    this.vy -= grav * dt;
    this.py += this.vy * dt;

    // Ground / Ramp / Roof landing & launch
    if (this.py <= support.groundY + 0.04 && this.vy <= 8) {
      this.py = support.groundY;
      this.lastSurface = support.surface;

      if (support.onRamp) {
        const ramp = support.onRamp;
        const t = (ramp.z + ramp.length * 0.5 - this.pz) / ramp.length;
        const slopeVy = (ramp.height / ramp.length) * this.forwardSpeed;
        this.vy = Math.max(this.vy, slopeVy);
        // Launch off ramp lip!
        if (t >= 0.86) {
          this.vy = Math.max(RAMP_LAUNCH_MIN_VY, slopeVy + 6.5);
          this.isGrounded = false;
          this.coyoteTimer = 0;
          if (ramp.isBoostPad) {
            this.boostTimer = Math.max(this.boostTimer, 1.5);
            this.boostCharge = Math.min(1, this.boostCharge + 0.3);
            this.audio.playBoost();
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
            this.spawnBurst(this.px, this.py + 0.2, this.pz, 12, 0xf59e0b, 6.5);
          } else {
            this.audio.playJump();
          }
        } else {
          this.isGrounded = true;
          this.coyoteTimer = COYOTE_TIME_SEC;
        }
      } else {
        this.vy = 0;
        this.isGrounded = true;
        this.coyoteTimer = COYOTE_TIME_SEC;
        this.airFlipAngle = 0;
        if (!wasGrounded) {
          this.squashX = 1.24;
          this.squashY = 0.78;
          this.audio.playLand(support.surface);
          this.spawnBurst(
            this.px,
            this.py + 0.1,
            this.pz,
            8,
            support.surface === 'water' ? 0xe0f2fe : support.surface === 'grass' ? 0xf59e0b : 0xd6d3d1,
            4.5
          );
        }
      }
    } else {
      if (wasGrounded) {
        this.coyoteTimer = COYOTE_TIME_SEC;
      }
      this.isGrounded = false;
      if (this.py > support.groundY + 1.8) {
        this.airFlipAngle += dt * 4.2;
      }
    }

    // Chasm fall check
    if (this.py < -4.2) {
      this.triggerGameOver('chasm');
      return;
    }

    // Update Moving Obstacles (Chickens, Yaks, Telegraphed Nepali Buses) & Collectibles
    for (let i = 0; i < this.builtSegments.length; i++) {
      const bs = this.builtSegments[i];
      for (let o = 0; o < bs.obstacles.length; o++) {
        const item = bs.obstacles[o];
        const s = item.spec;
        if (s.vx !== 0 && !s.hit) {
          s.x += s.vx * dt;
          if (s.x < s.minX) {
            s.x = s.minX;
            s.vx = Math.abs(s.vx);
          } else if (s.x > s.maxX) {
            s.x = s.maxX;
            s.vx = -Math.abs(s.vx);
          }
          item.mesh.position.x = s.x;
          item.mesh.rotation.y = s.kind === 'bus' ? (s.vx > 0 ? 0 : Math.PI) : s.vx > 0 ? -Math.PI / 2 : Math.PI / 2;

          // Horn telegraph when approaching a crossing bus
          if (s.kind === 'bus' && !s.telegraphTriggered && Math.abs(this.pz - s.z) < 42) {
            s.telegraphTriggered = true;
            this.audio.playBusHorn();
          }
        }
        if (item.warningMesh) {
          (item.warningMesh.material as THREE.MeshBasicMaterial).opacity =
            0.18 + Math.abs(Math.sin(this.elapsedTime * 7)) * 0.22;
        }
      }

      // Spin collectibles & check pickup
      for (let c = 0; c < bs.collectibles.length; c++) {
        const col = bs.collectibles[c];
        if (col.spec.collected) continue;
        col.mesh.rotation.y += dt * 2.8;
        col.mesh.position.y = col.spec.y + Math.sin(this.elapsedTime * 4 + col.spec.id) * 0.12;

        if (checkCollectiblePickup(this.px, this.py, this.pz, col.spec)) {
          col.spec.collected = true;
          col.mesh.visible = false;
          if (col.spec.kind === 'heart') {
            this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
            this.audio.playHeart();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 12, 0xf43f5e, 5.5);
          } else if (col.spec.kind === 'crystal') {
            this.coins += 3;
            this.boostCharge = Math.min(1, this.boostCharge + 0.45);
            this.combo = Math.min(5, this.combo + 1);
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboDecayTimer = 3.2;
            this.audio.playCoin(this.combo + 2);
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 12, 0x38bdf8, 5.5);
          } else {
            this.coins += 1;
            this.boostCharge = Math.min(1, this.boostCharge + 0.14);
            this.combo = Math.min(5, this.combo + (this.comboDecayTimer > 0 ? 1 : 0));
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboDecayTimer = 2.6;
            this.audio.playCoin(this.combo);
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 7, 0xfbbf24, 4.2);
          }
        }
      }
    }

    // Evaluate Obstacle Collisions & Near Misses
    const colOutcome = evaluateObstacleCollisions(
      this.px,
      this.py,
      this.pz,
      PLAYER_RADIUS,
      allObstacles,
      this.invulnTimer
    );

    if (colOutcome.hitObstacle) {
      colOutcome.hitObstacle.hit = true;
      this.hearts = Math.max(0, this.hearts - 1);
      this.combo = 1;
      this.invulnTimer = INVULNERABILITY_SEC;
      this.hitstopTimer = 0.055;
      this.cameraTrauma = 0.85;
      this.squashX = 1.32;
      this.squashY = 0.72;
      this.vy = Math.max(this.vy, 6.5);
      this.forwardSpeed = Math.max(15, this.forwardSpeed * 0.65);
      this.audio.playHit();
      this.spawnBurst(this.px, this.py + 0.5, this.pz, 20, 0xef4444, 7.5);

      if (this.hearts <= 0) {
        this.triggerGameOver('obstacles');
        return;
      }
    } else if (colOutcome.nearMissObstacle) {
      colOutcome.nearMissObstacle.nearMissed = true;
      this.nearMissCount += 1;
      this.boostCharge = Math.min(1, this.boostCharge + 0.22);
      this.combo = Math.min(5, this.combo + 1);
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.comboDecayTimer = 3.0;
      this.audio.playNearMiss();
      this.spawnBurst(this.px, this.py + 0.4, this.pz, 6, 0x38bdf8, 4.5);
    }

    // Continuous wake particles when sliding fast on ground
    if (this.isGrounded && Math.random() < (this.boostTimer > 0 ? 0.9 : 0.48)) {
      const pColor =
        this.lastSurface === 'water'
          ? 0xe0f2fe
          : this.lastSurface === 'grass'
          ? 0xf59e0b
          : 0xbae6fd;
      this.spawnBurst(this.px + (Math.random() - 0.5) * 0.5, this.py + 0.12, this.pz + 0.5, 1, pColor, 2.5);
    }

    // Update Rabbit & Sled Rig Transforms + Squash & Stretch (keep upright, joyful Y-spin on big air!)
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    const targetRoll = -this.vx * 0.032;
    this.rollAngle = THREE.MathUtils.damp(this.rollAngle, targetRoll, 12, dt);

    const airPitch = this.isGrounded
      ? support.onRamp
        ? 0.24
        : 0
      : THREE.MathUtils.clamp(this.vy * 0.025, -0.22, 0.32);

    this.rabbitRig.root.position.set(this.px, this.py, this.pz);
    this.rabbitRig.root.rotation.set(
      airPitch,
      !this.isGrounded && this.airFlipAngle > 0 ? Math.min(Math.PI * 2, this.airFlipAngle) : 0,
      this.rollAngle
    );
    this.rabbitRig.root.scale.set(this.squashX, this.squashY, 1 / Math.sqrt(this.squashX * this.squashY));
    this.rabbitRig.rabbitGroup.rotation.x = 0;

    // Invulnerability flicker
    this.rabbitRig.root.visible =
      this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;

    this.animateRabbitLimbs(dt, this.forwardSpeed, this.isGrounded);

    // Contact shadow tracks surface height beneath rabbit
    this.contactShadow.position.set(this.px, Math.max(0.02, support.groundY + 0.02), this.pz);
    const heightGap = Math.max(0, this.py - support.groundY);
    const shadowScale = Math.max(0.35, 1 - heightGap * 0.12);
    this.contactShadow.scale.setScalar(shadowScale);
    (this.contactShadow.material as THREE.MeshBasicMaterial).opacity =
      support.surface === 'void' ? 0 : Math.max(0.1, 0.45 - heightGap * 0.08);

    // Shift & update Carved Sled Trail Ribbon
    for (let i = TRAIL_POINTS - 1; i > 0; i--) {
      this.trailHistoryX[i] = this.trailHistoryX[i - 1];
      this.trailHistoryY[i] = this.trailHistoryY[i - 1];
      this.trailHistoryZ[i] = this.trailHistoryZ[i - 1];
    }
    this.trailHistoryX[0] = this.px;
    this.trailHistoryY[0] = this.isGrounded ? this.py + 0.035 : Math.max(0.035, support.groundY + 0.035);
    this.trailHistoryZ[0] = this.pz + 0.35;
    this.updateTrailGeometry();

    // Stream endless segments
    while (this.builtSegments.length > 0 && this.builtSegments[0].spec.zEnd > this.pz + 38) {
      const old = this.builtSegments.shift()!;
      this.scene.remove(old.group);
    }
    while (this.builtSegments.length < 6) {
      this.spawnNextSegment();
    }

    // Keep distant Himalayan range, sky dome & directional shadow box centered with player Z
    this.mountainRange.position.z = this.pz;
    this.skyDome.position.z = this.pz;
    this.dirLight.position.set(this.px + 24, 36, this.pz + 18);
    this.dirLight.target.position.set(this.px, 0, this.pz - 14);
    this.dirLight.target.updateMatrixWorld();

    // Animate water texture scroll & shaders
    this.textures.waterMap.offset.y -= dt * 0.32;
    this.textures.waterNormal.offset.y -= dt * 0.24;
    this.textures.waterNormal.offset.x += dt * 0.04;
    this.skyMat.uniforms.uTime.value = this.elapsedTime;
    if (this.waterShaderRef) this.waterShaderRef.uniforms.uTime.value = this.elapsedTime;

    // Camera Chase + FOV Speed Kick + Trauma Shake
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    this.applyCameraTransform(dt);

    // Particles & Audio
    this.updateParticles(dt);
    this.audio.updateSlideLoop(true, this.forwardSpeed, this.lastSurface, this.isGrounded);

    // Throttled HUD update (<= 10Hz)
    this.hudEmitAccumulator += dt;
    if (this.hudEmitAccumulator >= 0.1) {
      this.hudEmitAccumulator = 0;
      this.emitHud();
    }
  }

  private animateRabbitLimbs(dt: number, speed: number, grounded: boolean): void {
    const speedNorm = Math.min(1, speed / 36);
    const bob = grounded ? Math.sin(this.elapsedTime * 16) * 0.03 * speedNorm : 0;
    this.rabbitRig.rabbitGroup.rotation.y = THREE.MathUtils.damp(
      this.rabbitRig.rabbitGroup.rotation.y,
      0,
      12,
      dt
    );
    this.rabbitRig.headGroup.position.y = 1.04 + bob;
    this.rabbitRig.headGroup.rotation.z = THREE.MathUtils.damp(
      this.rabbitRig.headGroup.rotation.z,
      -this.vx * 0.015,
      10,
      dt
    );
    this.rabbitRig.headGroup.rotation.y = THREE.MathUtils.damp(
      this.rabbitRig.headGroup.rotation.y,
      -this.vx * 0.025,
      10,
      dt
    );
    this.updateEyeBlink();

    // Sculpted V-ears stream back gracefully with speed and bounce on jumps
    const earStream = 0.16 + speedNorm * 0.36 + Math.sin(this.elapsedTime * 18) * 0.07;
    this.rabbitRig.leftEar.rotation.x = earStream;
    this.rabbitRig.rightEar.rotation.x = earStream + 0.04;

    // Cute arms raise happily in mid-air and balance during carves
    const targetArmRaise = grounded ? 0 : 0.75;
    this.rabbitRig.leftArm.rotation.z = THREE.MathUtils.damp(
      this.rabbitRig.leftArm.rotation.z,
      -targetArmRaise - this.vx * 0.02,
      10,
      dt
    );
    this.rabbitRig.rightArm.rotation.z = THREE.MathUtils.damp(
      this.rabbitRig.rightArm.rotation.z,
      targetArmRaise - this.vx * 0.02,
      10,
      dt
    );

    // Fluttering Dhaka scarf tail
    this.rabbitRig.scarfTail.rotation.x = Math.PI / 2 - 0.12 + Math.sin(this.elapsedTime * 24) * 0.18;
    this.rabbitRig.scarfTail.rotation.z = Math.cos(this.elapsedTime * 17) * 0.22 - this.vx * 0.02;
  }

  private applyCameraTransform(dt: number): void {
    const aspect = this.camera.aspect || 1;
    const isPortrait = aspect < 0.85;
    const baseFov = isPortrait ? 72 : 58;
    const speedRatio = Math.max(0, (this.forwardSpeed - 20) / 28);
    const targetFov = baseFov + speedRatio * 10 + (this.boostTimer > 0 ? 7 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    const camY = isPortrait ? 5.15 : 4.7;
    const camZOffset = isPortrait ? 8.9 : 8.6;
    _v3A.set(this.px * 0.65, camY + Math.max(0, this.py * 0.55), this.pz + camZOffset);
    this.camPos.lerp(_v3A, 1 - Math.exp(-9 * dt));

    _v3B.set(this.px * 0.45, 1.45 + this.py * 0.45, this.pz - (isPortrait ? 15.5 : 14));
    this.camLook.lerp(_v3B, 1 - Math.exp(-12 * dt));

    this.camera.position.copy(this.camPos);
    if (this.cameraTrauma > 0) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.65;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.lookAt(this.camLook);
    this.camera.rotation.z += -this.rollAngle * 0.22;
  }

  private triggerGameOver(cause: 'obstacles' | 'chasm'): void {
    this.commitRunCoins();
    const dist = Math.max(0, Math.round(-this.pz));
    const score = computeScore(dist, this.coins, this.nearMissCount);
    const prevBestDist = this.bestDistance;
    const updated = saveBestStats(dist, score);
    this.bestDistance = updated.bestDistance;
    this.bestScore = updated.bestScore;

    this.pendingSummary = {
      distance: dist,
      bestDistance: this.bestDistance,
      coins: this.coins,
      score,
      bestScore: this.bestScore,
      maxCombo: this.maxCombo,
      nearMissCount: this.nearMissCount,
      isNewBest: dist > prevBestDist && dist > 0,
      causeOfEnd: cause,
    };

    this.endBeatTimer = 0.48;
    this.cameraTrauma = 0.9;
    this.audio.playGameOver();
    this.emitHud();
  }

  private emitHud(): void {
    const dist = Math.max(0, Math.round(-this.pz));
    const score = computeScore(dist, this.coins, this.nearMissCount);
    this.callbacks.onHudUpdate({
      distance: dist,
      bestDistance: Math.max(this.bestDistance, dist),
      coins: this.coins,
      combo: this.combo,
      hearts: this.hearts,
      maxHearts: MAX_HEARTS,
      boostCharge: this.boostCharge,
      isBoosting: this.boostTimer > 0,
      biome: this.currentBiome,
      score,
      bestScore: Math.max(this.bestScore, score),
      nearMissCount: this.nearMissCount,
      speedKmh: Math.round(this.forwardSpeed * 2.4),
    });
  }

  public getBiomeLabel(biome: BiomeType): string {
    return BIOME_LABELS[biome];
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindInputEvents();
    this.audio.dispose();
    this.textures.dispose();
    this.shoreStoneGeo.dispose();
    this.shoreReedGeo.dispose();
    this.pineCardMat.dispose();
    this.autumnCardMat.dispose();
    this.mustangGrassMat.dispose();
    this.everestGroundMat.dispose();
    this.chitwanWaterMat.dispose();
    this.lumbiniWaterMat.dispose();
    this.trailGeo.dispose();
    this.trailMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
