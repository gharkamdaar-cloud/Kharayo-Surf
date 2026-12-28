import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SledAudioEngine, type MusicPlaybackStatus } from './audio';
import { computeStereoPan, type SoundImpactKind } from './audioProfiles';
import {
  AdaptiveQualityController,
  createProgressiveLodNode,
  resetProgressiveLodCache,
  updateProgressiveLodNodes,
  type LodAssetKind,
  type LodFrameStats,
  type ProgressiveLodNode,
} from './progressiveLod';
import {
  createAmericaLandmark,
  createAmericaRouteGate,
  createBambooCluster,
  createBoulder,
  createBoostRamp,
  createCar,
  createChaserDemonRig,
  createChicken,
  createChinaPaifangGate,
  createChinaPalaceDeck,
  createChinesePagoda,
  createCityBillboard,
  createCityGantryPortal,
  createCityPlanterTree,
  createCityStreetLamp,
  createCityTrafficLight,
  createCoin,
  createCrystalPickup,
  createCuteHeroRig,
  createDetailedTree,
  createDiamondPickup,
  createElevatedTrainViaduct,
  createFenceBarrier,
  createGrassClumpGeometry,
  createHaystack,
  createHeartPickup,
  createHeronBird,
  createHimalayanGoat,
  createHimalayanMountainRange,
  createIndiaToranaGate,
  createLeafyBush,
  createLightningPickup,
  createLotusCluster,
  createMagnetPickup,
  createMarigoldBush,
  createMetroBusStop,
  createMotorbike,
  createNepaliBus,
  createNepaliGate,
  createNepaliHouse,
  createNitroPickup,
  createPalmTree,
  createPhewaBoat,
  createRailCrossingGate,
  createRealisticTrain,
  createRedLanternPost,
  createRiverDolphin,
  createRiverFish,
  createRiverFrog,
  createRiverGharial,
  createRiverOtter,
  createRiverStoneGeometry,
  createRiverTurtle,
  createRocketPickup,
  createSaguaroCactus,
  createShieldPickup,
  createSkyscraperBuilding,
  createStupa,
  createTajPavilion,
  createTownhouseBuilding,
  createWingsPickup,
  createYak,
  getPrewarmedRiverTextures,
  invalidateModelTextureCaches,
  type ChaserDemonRig,
  type CityTheme,
  type RabbitSledRig,
} from './models';
import {
  advanceDemonChaseTimer,
  BASE_FORWARD_SPEED,
  BIOME_LABELS,
  BOOST_CHARGE_COIN,
  BOOST_CHARGE_CRYSTAL,
  BOOST_CHARGE_NEAR_MISS,
  BOOST_CHARGE_RAMP,
  BOOST_SPEED_BONUS,
  checkCollectiblePickup,
  checkWaterAnimalCollision,
  computeCoinPickupReward,
  computeDemonTargetOffsetZ,
  computeDragonFireState,
  computeDragonSlowMoScale,
  computeFishMotionState,
  computeScore,
  consumeShieldOnHit,
  COYOTE_TIME_SEC,
  DEFAULT_GAME_SETTINGS,
  DEMON_CLOSE_DURATION_SEC,
  DEMON_CLOSE_OFFSET_Z,
  DEMON_EAT_DURATION_SEC,
  DEMON_FAR_OFFSET_Z,
  DEMON_INTRO_SEC,
  detectUpcomingHazardWarning,
  DIAMOND_MILESTONE_INTERVAL_M,
  DOUBLE_TAP_WINDOW_MS,
  evaluateDemonChaseOnHit,
  evaluateDemonHazardSlowdown,
  evaluateJump,
  evaluateObstacleCollisions,
  getBiomeForSegmentIndex,
  getBiomeGameplayProfile,
  getCharacterPowerProfile,
  getDifficultyAtDistance,
  getMilestoneInSegment,
  getObstacleCounterTip,
  getObstacleDisplayName,
  getRiverWildlifeKindsForDistance,
  GRAVITY,
  INVULNERABILITY_SEC,
  isDoubleTapGesture,
  JUMP_BUFFER_SEC,
  JUMP_VELOCITY,
  loadBestStats,
  MAGNET_DURATION_SEC,
  MAGNET_PULL_RADIUS,
  MAX_HEARTS,
  OVERDRIVE_DURATION_SEC,
  OVERDRIVE_SPEED_BONUS,
  pickNextEquipmentSpawn,
  PLAYER_RADIUS,
  RAMP_LAUNCH_MIN_VY,
  resolveBridgeRailCollision,
  resolveGatePillarCollision,
  resolveRoofWallCollision,
  shouldFishSurface,
  resolveSupportHeight,
  resolveTrackSideWallBounce,
  resolveTrickyDiamondPlacement,
  ROCKET_FLIGHT_ALTITUDE,
  ROCKET_FLIGHT_DURATION_SEC,
  ROCKET_SPEED_BONUS,
  saveBestStats,
  SHIELD_DURATION_SEC,
  shouldSpawnHeartPickup,
  stepMagnetPull,
  TRACK_HALF_WIDTH,
  tryActivateTimedBoost,
  TURBO_BOOST_DURATION_SEC,
  WATER_ANIMAL_LABELS,
  WINGS_AIR_HOP_VELOCITY,
  WINGS_DURATION_SEC,
  WINGS_GLIDE_GRAVITY_SCALE,
  WINGS_SPEED_BONUS,
  type GatePillarSpec,
  type WaterAnimalCollisionKind,
} from './rules';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  BiomeType,
  CharacterId,
  CollectibleSpec,
  DemonChaseState,
  EquipmentKind,
  GamePromptEvent,
  GamePromptTone,
  GameSettings,
  GameState,
  HudSnapshot,
  ObstacleKind,
  ObstacleSpec,
  RampSpec,
  RoofPlatformSpec,
  RunSummary,
  SurfaceType,
  TrackSegmentSpec,
  TubeId,
  WeatherType,
} from './types';

interface BuiltSegment {
  spec: TrackSegmentSpec;
  group: THREE.Group;
  ramps: RampSpec[];
  roofs: RoofPlatformSpec[];
  gatePillars: GatePillarSpec[];
  obstacles: Array<{ spec: ObstacleSpec; mesh: THREE.Group; warningMesh?: THREE.Mesh }>;
  collectibles: Array<{ spec: CollectibleSpec; mesh: THREE.Group }>;
  animatedTrains: Array<{ mesh: THREE.Group; speed: number; minX: number; maxX: number }>;
  animatedFish: Array<{
    group: THREE.Group;
    tailPivot: THREE.Group;
    ripple: THREE.Mesh;
    baseX: number;
    baseZ: number;
    phase: number;
    speed: number;
    ampX: number;
    leapPeriod: number;
    canSurface: boolean;
    collidable: boolean;
    scale: number;
    hitUntil?: number;
  }>;
  animatedHerons: Array<{
    group: THREE.Group;
    neckPivot: THREE.Group;
    leftWingPivot: THREE.Group;
    rightWingPivot: THREE.Group;
    leftWristPivot: THREE.Group;
    rightWristPivot: THREE.Group;
    flying: boolean;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    speed: number;
    dir: number;
  }>;
  animatedWaterAnimals: Array<{
    kind: 'turtle' | 'frog' | 'otter' | 'dolphin' | 'gharial';
    group: THREE.Group;
    ripple: THREE.Mesh;
    flippers?: THREE.Group[];
    headPivot?: THREE.Group;
    bodyGroup?: THREE.Group;
    tailPivot?: THREE.Group;
    frontLeftPivot?: THREE.Group;
    frontRightPivot?: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    speed: number;
    ampX: number;
    leapPeriod: number;
    scale: number;
    hitUntil?: number;
  }>;
  progressiveLodNodes: ProgressiveLodNode[];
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
  gravity: number;
  grow: number;
  color: THREE.Color;
}

const SEGMENT_LENGTH = 48;
const TRAIL_POINTS = 56;
const PARTICLE_POOL_SIZE = 360;
const WEATHER_POOL_SIZE = 220;

interface WeatherSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  isLeaf: boolean;
}

// Module-scope scratch math objects (Zero GC in render loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleV = new THREE.Vector3();
const _colorTmp = new THREE.Color();
const _cTopTarget = new THREE.Color();
const _cMidTarget = new THREE.Color();
const _cHorTarget = new THREE.Color();
const _cFogTarget = new THREE.Color();
const _cSunTarget = new THREE.Color();
const _cHemiSkyTarget = new THREE.Color();
const _cHemiGroundTarget = new THREE.Color();
const _cCloudTarget = new THREE.Color();

// Module-scope static biome bank vertex color constants (zero allocation per segment)
const _bcDampMud = new THREE.Color(0x5b5241);
const _bcMossTurf = new THREE.Color(0x4b6a2d);
const _bcSunlitHill = new THREE.Color(0xa6bd78);
const _bcPokharaBase = new THREE.Color(0x886b3a);
const _bcPokharaTop = new THREE.Color(0xf6dfba);
const _bcIceBlue = new THREE.Color(0xdbeafe);
const _bcSnowWhite = new THREE.Color(0xf8fafc);
const _bcChitwanSand = new THREE.Color(0xd9b37c);
const _bcChitwanJungle = new THREE.Color(0x2f6f34);
const _bcLumbiniGrass = new THREE.Color(0x65a30d);
const _bcChinaJade = new THREE.Color(0x1e6b3a);
const _bcChinaGold = new THREE.Color(0x65a30d);
const _bcAmericaSand = new THREE.Color(0xd97745);
const _bcAmericaMesa = new THREE.Color(0x9a3412);
const _bcIndiaEarth = new THREE.Color(0xd98664);
const _bcIndiaGarden = new THREE.Color(0x4d8b31);

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onStateChange: (state: GameState, summary?: RunSummary) => void;
  onCoinsEarned?: (coins: number) => void;
  onMilestoneDiamond?: (earned: number, milestoneDistance: number) => void;
  onGamePrompt?: (prompt: GamePromptEvent) => void;
  onMuteChange?: (muted: boolean) => void;
  onMusicStatusChange?: (status: MusicPlaybackStatus) => void;
  canStart?: () => boolean;
}

export interface EngineOptions {
  initialCharacter?: CharacterId;
  initialTube?: TubeId;
  initialLocation?: BiomeType;
  initialWeather?: WeatherType;
  initialSettings?: GameSettings;
}

export class KharayoGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private audio = new SledAudioEngine();
  private settings: GameSettings = { ...DEFAULT_GAME_SETTINGS };
  private isSoftwareGl: boolean;

  private rabbitRig: RabbitSledRig;
  private contactShadow: THREE.Mesh;
  private mountainRange: THREE.Group;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private contextLost = false;
  private shadersCompiled = false;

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

  // Pooled 3D Weather InstancedMesh (rain streaks, wind gusts/leaves, golden sun motes)
  private weatherMesh: THREE.InstancedMesh;
  private weatherMat: THREE.MeshBasicMaterial;
  private weatherSlots: WeatherSlot[] = [];
  private weather: WeatherType = 'sunny';

  // Endless world streaming
  private builtSegments: BuiltSegment[] = [];
  private nextSegmentIndex = 0;
  private nextEntityId = 1;

  // Shared segment materials & instanced shoreline geometries
  private waterGroundMat: THREE.MeshPhysicalMaterial;
  private waterShaderRefs: Array<{ uniforms: { uTime: { value: number } } }> = [];
  private cityGroundMat: THREE.MeshStandardMaterial;
  private pokharaGroundMat: THREE.MeshStandardMaterial;
  private mustangGroundMat: THREE.MeshStandardMaterial;
  private kathmanduGroundMat: THREE.MeshStandardMaterial;
  private everestGroundMat: THREE.MeshPhysicalMaterial;
  private chitwanWaterMat: THREE.MeshPhysicalMaterial;
  private lumbiniWaterMat: THREE.MeshPhysicalMaterial;
  private chinaGroundMat: THREE.MeshStandardMaterial;
  private americaGroundMat: THREE.MeshStandardMaterial;
  private indiaGroundMat: THREE.MeshStandardMaterial;
  private citySidewalkMat: THREE.MeshStandardMaterial;
  private bankMats: Record<BiomeType, THREE.MeshStandardMaterial>;
  private stoneEdgeMat: THREE.MeshStandardMaterial;
  private foliageMat: THREE.MeshStandardMaterial;
  private reedMat: THREE.MeshStandardMaterial;
  private mustangGrassMat: THREE.MeshStandardMaterial;
  private treeTrunkMat: THREE.MeshStandardMaterial;
  private treeCrownMats: Record<BiomeType, THREE.MeshStandardMaterial>;
  private pineCardMat: THREE.MeshStandardMaterial;
  private autumnCardMat: THREE.MeshStandardMaterial;
  private greenLeafMat: THREE.MeshStandardMaterial;
  private palmFrondMat: THREE.MeshStandardMaterial;
  private woodMat: THREE.MeshStandardMaterial;
  private cableMat: THREE.MeshStandardMaterial;
  private shoreStoneGeo: THREE.BufferGeometry;
  private shoreReedGeo: THREE.BufferGeometry;
  private warningMats: Record<'train' | 'bus' | 'car' | 'bike', THREE.MeshBasicMaterial>;
  private sharedMats = new Set<THREE.Material>();
  private sharedGeos = new Set<THREE.BufferGeometry>();
  private scratchSegs: TrackSegmentSpec[] = [];
  private scratchRamps: RampSpec[] = [];
  private scratchRoofs: RoofPlatformSpec[] = [];
  private scratchGatePillars: GatePillarSpec[] = [];
  private scratchObstacles: ObstacleSpec[] = [];
  private particleHadActive = false;
  private lastWeatherColorMode: WeatherType | null = null;
  private lastWeatherActiveCount = -1;
  private warningPlaneGeos: Record<'train' | 'bus' | 'car' | 'bike', THREE.PlaneGeometry>;
  private lodQuality = new AdaptiveQualityController('high');
  private lodFrustum = new THREE.Frustum();
  private lodProjScreenMatrix = new THREE.Matrix4();
  private lodScratchNodes: ProgressiveLodNode[] = [];
  private lodStats: LodFrameStats = {
    total: 0,
    visible: 0,
    culled: 0,
    far2d: 0,
    mid25d: 0,
    close3d: 0,
    tier: 'high',
    thresholdScale: 1,
  };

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
  private forwardSpeed = BASE_FORWARD_SPEED;
  private isGrounded = true;
  private lastSurface: SurfaceType = 'water';
  private currentBiome: BiomeType = 'lake';
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private airJumpsRemaining = 0;
  private coinPickupCounter = 0;
  private invulnTimer = 0;
  private boostTimer = 0;
  private boostCharge = 0;
  private rocketTimer = 0;
  private magnetTimer = 0;
  private shieldTimer = 0;
  private wingsTimer = 0;
  private overdriveTimer = 0;
  private lastEquipSegment = -1;
  private lastEquipKind: EquipmentKind | null = null;
  private lastHeartSegment = -1;
  private squashX = 1;
  private squashY = 1;
  private rollAngle = 0;
  private airFlipAngle = 0;

  // Score & run stats + Lakhey Demon Chaser (Subway Surfers-style 2-hit chase)
  private demonRig!: ChaserDemonRig;
  private demonState: DemonChaseState = 'far';
  private demonCloseTimer = 0;
  private demonCloseDuration = DEMON_CLOSE_DURATION_SEC;
  private demonIntroTimer = 0;
  private demonOffsetZ = DEMON_FAR_OFFSET_Z;
  private demonX = 0;
  private demonEatElapsed = 0;
  private demonFireTime = 0;
  private demonSlowMoScale = 1;
  private demonSlowTimer = 0;
  private demonObstacleCooldown = 0;
  private demonStumbleTilt = 0;
  private demonPushBackZ = 0;
  private demonChompBurst1 = false;
  private demonChompBurst2 = false;
  private demonFireAudioCooldown = 0;
  private demonWingAudioCooldown = 0;
  private demonWingPhase = 0;
  private demonLastFlapCos = 1;
  private demonDownwashPulse = 0;
  private demonDownwashPulse2 = 0.5;
  private demonPrevX = 0;
  private heroCharLevel = 0;
  private savedHeroMats = new Map<
    THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | THREE.MeshBasicMaterial,
    {
      color: number;
      emissive?: number;
      emissiveIntensity?: number;
      roughness?: number;
      sheen?: number;
      clearcoat?: number;
    }
  >();
  private readonly charTargetColor = new THREE.Color(0x0b0a0a);
  private readonly charEmberColor = new THREE.Color(0xc2410c);
  private readonly charTempColor = new THREE.Color();
  private readonly fireWorldPos = new THREE.Vector3();
  private hearts = MAX_HEARTS;
  private coins = 0;
  private bankedCoinsThisRun = 0;
  private diamonds = 0;
  private bankedDiamondsThisRun = 0;
  private selectedCharacter: CharacterId = 'rabbit';
  private selectedTube: TubeId = 'classic';
  private startLocation: BiomeType = 'lake';
  private combo = 1;
  private comboDecayTimer = 0;
  private maxCombo = 1;
  private nearMissCount = 0;
  private bestDistance = 0;
  private bestScore = 0;
  private lastHitObstacleKind: ObstacleKind | null = null;
  private lastHitSpeedKmh = 0;
  private topSpeedKmh = 0;
  private promptSeq = 0;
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
  private lastTapTime = 0;
  private lastTapX = 0;
  private lastTapY = 0;
  private resizeObserver: ResizeObserver;
  private disposed = false;
  // Incremental GPU disposal queue so teardown spreads cleanly across frames with zero hitches
  private pendingDisposeMeshes: THREE.Mesh[] = [];
  private groundSlabGeo: THREE.BoxGeometry | null = null;
  private curbSlabGeo: THREE.BoxGeometry | null = null;
  private bankHillGeos = new Map<string, THREE.PlaneGeometry>();

  // Camera smooth tracking
  private camPos = new THREE.Vector3(0, 4.8, 9.5);
  private camLook = new THREE.Vector3(0, 1.4, -10);

  constructor(container: HTMLElement, callbacks: EngineCallbacks, options?: EngineOptions) {
    this.container = container;
    this.callbacks = callbacks;
    if (options?.initialCharacter) this.selectedCharacter = options.initialCharacter;
    if (options?.initialTube) this.selectedTube = options.initialTube;
    if (options?.initialLocation) {
      this.startLocation = options.initialLocation;
      this.currentBiome = options.initialLocation;
    }
    if (options?.initialWeather) {
      this.weather = options.initialWeather;
    }
    if (options?.initialSettings) {
      this.settings = { ...options.initialSettings };
    }
    if (callbacks.onMusicStatusChange) {
      this.audio.onMusicStatusChange(callbacks.onMusicStatusChange);
    }
    this.audio.setWeather(this.weather);
    this.audio.applyAudioSettings(this.settings);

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

    // 2. Renderer Setup (powerPreference: 'default' avoids mobile/laptop GPU context drops)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });
    // Guard against cascading Shader Error 0 / 1282 noise when a mobile/desktop GPU drops the WebGL context mid-frame
    this.renderer.debug.onShaderError = (gl, program, glVertexShader, glFragmentShader) => {
      if (this.contextLost || gl.isContextLost()) {
        this.contextLost = true;
        this.shadersCompiled = false;
        return;
      }
      const pLog = (gl.getProgramInfoLog(program) || '').trim();
      const vLog = (gl.getShaderInfoLog(glVertexShader) || '').trim();
      const fLog = (gl.getShaderInfoLog(glFragmentShader) || '').trim();
      if (!pLog && !vLog && !fLog) {
        // Empty logs with VALIDATE_STATUS false indicate driver/context reset rather than a GLSL syntax error
        return;
      }
      console.error(
        `THREE.WebGLProgram: Shader Error ${gl.getError()} - VALIDATE_STATUS ${gl.getProgramParameter(program, gl.VALIDATE_STATUS)}\n${pLog}\n${vLog}\n${fLog}`
      );
    };
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.settings.brightness * 1.1;
    this.renderer.setPixelRatio(this.computeTargetPixelRatio());
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'performance';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.tabIndex = 0;
    this.container.appendChild(this.renderer.domElement);

    // 3. Atmospheric Himalayan Sky Dome (Rayleigh gradient + warm sun aureole + dynamic clouds)
    this.scene = new THREE.Scene();
    const skyGeo = new THREE.SphereGeometry(540, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0c4a9e) },
        midColor: { value: new THREE.Color(0x389be8) },
        horizonColor: { value: new THREE.Color(0xcde8fb) },
        sunDir: { value: new THREE.Vector3(0.38, 0.34, -0.86).normalize() },
        uTime: { value: 0 },
        uCloudCover: { value: 0.25 },
        uCloudSpeed: { value: 1.0 },
        uSunIntensity: { value: 1.0 },
        uCloudColor: { value: new THREE.Color(0xfff9ee) },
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
        uniform float uCloudCover;
        uniform float uCloudSpeed;
        uniform float uSunIntensity;
        uniform vec3 uCloudColor;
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

        float fbm3(vec2 p) {
          float v = 0.0;
          float a = 0.54;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 3; i++) {
            v += a * vnoise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }
        float fbm2(vec2 p) {
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          float v = 0.62 * vnoise(p);
          p = rot * p * 2.08 + vec2(1.7, 9.2);
          v += 0.38 * vnoise(p);
          return v;
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.20, 0.72, h));

          // Warm sunlit Himalayan horizon band + crisp solar corona
          vec3 sDir = normalize(sunDir);
          float sunDot = max(dot(dir, sDir), 0.0);
          float horizonBand = exp(-h * 6.8);
          col = mix(col, vec3(1.0, 0.90, 0.72), horizonBand * 0.30 * uSunIntensity);
          col += vec3(1.0, 0.82, 0.48) * pow(max(sunDot, 0.0001), 9.0) * (0.36 * uSunIntensity);
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9968, 0.9993, sunDot) * (1.05 * uSunIntensity);

          // Sculpted cumulus clouds + sunlit rims + high cirrus wisps (fast 3+2+2 octaves)
          if (h > 0.015) {
            vec2 skyUv = dir.xz / (h + 0.18) * 1.45 + vec2(uTime * 0.008 * uCloudSpeed, -uTime * 0.003 * uCloudSpeed);
            float nBase = fbm3(skyUv * 1.55);
            float nLit = fbm2(skyUv * 1.55 + sDir.xz * 0.22);
            float threshold = mix(0.56, 0.26, uCloudCover);
            float cloudMask = smoothstep(threshold, threshold + 0.22, nBase) * smoothstep(0.025, 0.16, h);
            float edgeFade = mix(1.0 - smoothstep(0.48, 0.88, h), 1.0, smoothstep(0.55, 0.95, uCloudCover));

            // Self-shadowing: cool alpine underside -> warm golden sun-kissed cloud crown
            float rimLight = clamp((nBase - nLit) * 3.4 + 0.52, 0.0, 1.0);
            vec3 shadowCol = mix(uCloudColor * vec3(0.68, 0.76, 0.90), midColor * 1.05, 0.18);
            vec3 litCol = mix(uCloudColor, vec3(1.0, 0.95, 0.84), 0.35 * uSunIntensity);
            vec3 cloudCol = mix(shadowCol, litCol, rimLight);
            // Forward silver-lining glow near sun
            cloudCol += vec3(1.0, 0.90, 0.70) * pow(max(sunDot, 0.0001), 6.0) * 0.26 * uSunIntensity;
            col = mix(col, cloudCol, cloudMask * edgeFade * mix(0.72, 0.94, uCloudCover));

            // Delicate high-altitude wind-streaked cirrus wisps
            vec2 cUv = dir.xz / (h + 0.28) * vec2(2.6, 0.85) + vec2(uTime * 0.004 * uCloudSpeed, 0.0);
            float cirrus = smoothstep(0.60, 0.86, fbm2(cUv * 1.4)) * smoothstep(0.14, 0.42, h) * (1.0 - smoothstep(0.62, 0.95, h));
            col = mix(col, vec3(1.0, 0.98, 0.94), cirrus * 0.22 * (1.0 - cloudMask * 0.6));
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    this.scene.background = new THREE.Color(0x2278d4);
    this.scene.fog = new THREE.Fog(0x7cc4f0, 165, 460);

    if (!this.isGlLost()) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      // Keep studio IBL balanced so shadows lift cleanly while keeping vivid sunlit color contrast
      this.scene.environmentIntensity = 0.62;
      envScene.dispose();
      pmrem.dispose();
    }

    // 4. Camera (adjust FOV nicely for portrait mobile vs desktop widescreen)
    const aspect = width / height;
    const baseFov = aspect < 0.85 ? 68 : 58;
    this.camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.1, 900);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // 5. Bright Natural 3-Point Outdoor Himalayan Lighting (warm golden sun + airy sky fill + crisp rim)
    this.hemiLight = new THREE.HemisphereLight(0x88ccff, 0x6b5642, 1.05);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffd28e, 2.85);
    this.dirLight.position.set(24, 36, 18);
    this.dirLight.castShadow = !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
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

    const rimLight = new THREE.DirectionalLight(0x7fd4ff, 0.88);
    rimLight.position.set(-18, 22, -26);
    this.scene.add(rimLight);

    // 6. Procedural Textures & Realistic PBR Track Materials
    this.textures = createProceduralTextures(this.renderer);

    const applyRiverWaterShader = (
      mat: THREE.MeshPhysicalMaterial,
      palette: { deep: number; shallow: number; sky: number; caustic: number; foam: number }
    ) => {
      // All 3 river biomes share one single compiled WebGL program key with palette uniforms!
      mat.customProgramCacheKey = () => 'kharayo-river-water-v2';
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = { value: 0 };
        shader.uniforms.uHalfWidth = { value: TRACK_HALF_WIDTH + 0.9 };
        shader.uniforms.uDeepCol = { value: new THREE.Color(palette.deep) };
        shader.uniforms.uShallowCol = { value: new THREE.Color(palette.shallow) };
        shader.uniforms.uSkyCol = { value: new THREE.Color(palette.sky) };
        shader.uniforms.uCausticCol = { value: new THREE.Color(palette.caustic) };
        shader.uniforms.uFoamCol = { value: new THREE.Color(palette.foam) };
        this.waterShaderRefs.push(shader as unknown as { uniforms: { uTime: { value: number } } });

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
             uniform vec3 uDeepCol;
             uniform vec3 uShallowCol;
             uniform vec3 uSkyCol;
             uniform vec3 uCausticCol;
             uniform vec3 uFoamCol;
             varying vec3 vWaterWorldPos;

             float waveVal(vec2 p, float t) {
               float w1 = sin(p.x * 1.45 + p.y * 0.72 - t * 2.3);
               float w2 = cos(p.x * 2.15 - p.y * 1.35 + t * 1.85);
               float w3 = sin((p.x * 0.9 + p.y * 2.45) - t * 2.95);
               return (w1 * 0.4 + w2 * 0.35 + w3 * 0.25);
             }

             float causticNet(vec2 p, float t) {
               vec2 p1 = p * 0.62 + vec2(t * 0.16, t * 0.28);
               vec2 p2 = p * 0.94 + vec2(-t * 0.21, t * 0.19);
               float a = sin(p1.x + sin(p1.y * 1.35 + t * 0.6)) * cos(p1.y - cos(p1.x * 1.25));
               float b = sin(p2.x - cos(p2.y * 1.4)) * cos(p2.y + sin(p2.x * 1.15 - t * 0.5));
               float ridge = 1.0 - abs(a + b) * 0.62;
               return pow(clamp(ridge, 0.0, 1.0), 4.2);
             }`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
             vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
             float fresnelW = pow(clamp(1.0 - abs(viewDirW.y), 0.0001, 1.0), 3.6);
             float shoreDist = max(0.0, uHalfWidth - abs(vWaterWorldPos.x));
             float shallowFactor = 1.0 - smoothstep(0.0, 3.4, shoreDist);

             // Multi-directional flowing wave ripples
             float w = waveVal(vWaterWorldPos.xz, uTime);
             float wFine = waveVal(vWaterWorldPos.xz * 2.3 + vec2(3.1, -1.7), -uTime * 1.25);
             float ripple = w * 0.65 + wFine * 0.35;

             // Dual-layer animated underwater caustic sunlight webs
             float cWeb = causticNet(vWaterWorldPos.xz + vec2(ripple * 0.22), uTime);

             // Subtle downstream current streaks along fast mid-channel
             float flowMask = smoothstep(0.8, 4.2, shoreDist);
             float streak = sin(vWaterWorldPos.x * 3.8 + sin(vWaterWorldPos.z * 0.32 - uTime * 2.4) * 1.1)
                          * smoothstep(0.55, 0.98, sin(vWaterWorldPos.z * 0.48 - uTime * 3.8 + vWaterWorldPos.x * 1.9));
             float flowLines = max(0.0, streak) * flowMask;

             // Rich depth-absorbed river body (deep center -> clear jade shallows -> submerged pebbles)
             vec3 depthColor = mix(uDeepCol, uShallowCol, shallowFactor * 0.86);
             vec3 texTint = diffuseColor.rgb * 0.48;
             diffuseColor.rgb = mix(texTint + depthColor * 0.72, uSkyCol, fresnelW * 0.24);

             // Crisp sunlit underwater caustics (brighter in shallow clear margins where fish swim!)
             float causticWeight = 0.26 + shallowFactor * 0.42;
             diffuseColor.rgb += uCausticCol * cWeb * causticWeight;

             // Delicate rushing current highlights
             diffuseColor.rgb = mix(diffuseColor.rgb, uFoamCol, flowLines * 0.20);

             // Pinpoint diamond sun glints (crisp crystalline sparkle across sunlit ripples!)
             float glint = pow(max(0.0001, ripple * 0.5 + 0.5), 14.0) * (0.36 + fresnelW * 0.40);
             diffuseColor.rgb += vec3(1.0, 0.97, 0.86) * glint;

             // Lacy dual-band animated shoreline foam lapping against both riverbanks
             float foamOuter = smoothstep(1.22, 0.22, shoreDist + ripple * 0.26);
             float foamInner = smoothstep(0.48, 0.02, shoreDist + wFine * 0.15);
             float lace = smoothstep(0.08, 0.76, sin(vWaterWorldPos.z * 2.8 - uTime * 2.1 + vWaterWorldPos.x * 4.4) * 0.5 + 0.5);
             float foamAmt = clamp(foamOuter * lace * 0.52 + foamInner * 0.78, 0.0, 0.88);
             diffuseColor.rgb = mix(diffuseColor.rgb, uFoamCol, foamAmt);`
          );
      };
    };

    this.waterGroundMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.waterMap,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(1.55, 1.55),
      color: 0x1ea7e8,
      roughness: 0.16,
      metalness: 0.18,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.42,
    });
    applyRiverWaterShader(this.waterGroundMat, {
      deep: 0x032c52,
      shallow: 0x06798f,
      sky: 0x2079c4,
      caustic: 0x62f4ff,
      foam: 0xf4fbff,
    });

    this.pokharaGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.mustardGrassMap,
      normalMap: this.textures.alpineGrassNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      color: 0xd2e894,
      roughness: 0.84,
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
      normalScale: new THREE.Vector2(1.4, 1.4),
      color: 0x0db8a0,
      roughness: 0.16,
      metalness: 0.16,
      clearcoat: 0.62,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.4,
    });
    applyRiverWaterShader(this.chitwanWaterMat, {
      deep: 0x043b33,
      shallow: 0x0b7a61,
      sky: 0x2d8d80,
      caustic: 0x6ff7be,
      foam: 0xf0fff9,
    });
    this.lumbiniWaterMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.waterMap,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(1.3, 1.3),
      color: 0x10c8e0,
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 0.66,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.42,
    });
    applyRiverWaterShader(this.lumbiniWaterMat, {
      deep: 0x033c59,
      shallow: 0x0a988b,
      sky: 0x249ad2,
      caustic: 0x6ef0ff,
      foam: 0xf2ffff,
    });
    this.chinaGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.chinaCourtyardMap,
      normalMap: this.textures.stoneNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.14,
    });
    this.americaGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.americaHighwayMap,
      normalMap: this.textures.rockNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.04,
    });
    this.cityGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.cityRoadMap,
      normalMap: this.textures.rockNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.08,
    });
    this.indiaGroundMat = new THREE.MeshStandardMaterial({
      map: this.textures.indiaPalaceMap,
      normalMap: this.textures.stoneNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.08,
    });
    this.citySidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkMap,
      normalMap: this.textures.stoneNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0xe2e8f0,
      roughness: 0.76,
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
      city: this.citySidewalkMat,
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
      china: new THREE.MeshStandardMaterial({
        map: this.textures.alpineGrassMap,
        normalMap: this.textures.alpineGrassNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.86,
      }),
      america: new THREE.MeshStandardMaterial({
        map: this.textures.mustangEarthMap,
        normalMap: this.textures.rockNormal,
        normalScale: new THREE.Vector2(1.05, 1.05),
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.92,
      }),
      india: new THREE.MeshStandardMaterial({
        map: this.textures.chitwanSandMap,
        normalMap: this.textures.alpineGrassNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        vertexColors: true,
        color: 0xffffff,
        roughness: 0.88,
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
      city: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 }),
      pokhara: new THREE.MeshStandardMaterial({ color: 0xb84612, roughness: 0.88 }),
      mustang: new THREE.MeshStandardMaterial({ color: 0xa85808, roughness: 0.9 }),
      kathmandu: new THREE.MeshStandardMaterial({ color: 0x164a28, roughness: 0.9 }),
      everest: new THREE.MeshStandardMaterial({ color: 0xe2eef8, roughness: 0.72 }),
      chitwan: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 }),
      lumbini: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86 }),
      china: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 }),
      america: new THREE.MeshStandardMaterial({ color: 0x3f8f29, roughness: 0.8 }),
      india: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.84 }),
    };
    this.pineCardMat = new THREE.MeshStandardMaterial({
      map: this.textures.pineBranchMap,
      alphaTest: 0.24,
      side: THREE.DoubleSide,
      roughness: 0.86,
    });
    this.autumnCardMat = new THREE.MeshStandardMaterial({
      map: this.textures.autumnLeafMap,
      alphaTest: 0.24,
      side: THREE.DoubleSide,
      roughness: 0.84,
    });
    this.greenLeafMat = new THREE.MeshStandardMaterial({
      map: this.textures.greenLeafMap,
      alphaTest: 0.24,
      side: THREE.DoubleSide,
      roughness: 0.82,
    });
    this.palmFrondMat = new THREE.MeshStandardMaterial({
      map: this.textures.palmFrondMap,
      alphaTest: 0.24,
      side: THREE.DoubleSide,
      roughness: 0.7,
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
    this.warningMats = {
      train: new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      bus: new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      car: new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      bike: new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    };
    this.warningPlaneGeos = {
      train: new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 2, 2.15),
      bus: new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 2, 1.9),
      car: new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 2, 1.45),
      bike: new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 2, 0.95),
    };
    [
      this.waterGroundMat,
      this.cityGroundMat,
      this.pokharaGroundMat,
      this.mustangGroundMat,
      this.kathmanduGroundMat,
      this.everestGroundMat,
      this.chitwanWaterMat,
      this.lumbiniWaterMat,
      this.chinaGroundMat,
      this.americaGroundMat,
      this.indiaGroundMat,
      this.citySidewalkMat,
      this.stoneEdgeMat,
      this.foliageMat,
      this.reedMat,
      this.mustangGrassMat,
      this.treeTrunkMat,
      this.pineCardMat,
      this.autumnCardMat,
      this.greenLeafMat,
      this.palmFrondMat,
      this.woodMat,
      this.cableMat,
      this.warningMats.train,
      this.warningMats.bus,
      this.warningMats.car,
      this.warningMats.bike,
      ...Object.values(this.bankMats),
      ...Object.values(this.treeCrownMats),
    ].forEach((m) => this.sharedMats.add(m));
    [
      this.shoreStoneGeo,
      this.shoreReedGeo,
      this.warningPlaneGeos.train,
      this.warningPlaneGeos.bus,
      this.warningPlaneGeos.car,
      this.warningPlaneGeos.bike,
    ].forEach((g) => this.sharedGeos.add(g));

    // 7. Distant Sculpted Snow-Capped Himalayan Peaks & Foothills
    this.mountainRange = createHimalayanMountainRange(this.textures);
    this.scene.add(this.mountainRange);

    // 8. Hero Character & Inflatable Sled + Chasing Lakhey Demon + Contact Shadow
    this.rabbitRig = createCuteHeroRig(this.textures, this.selectedCharacter, this.selectedTube);
    this.scene.add(this.rabbitRig.root);
    this.demonRig = createChaserDemonRig();
    this.scene.add(this.demonRig.root);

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
        gravity: 18,
        grow: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _colorTmp);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // 10b. Pooled 3D Dynamic Weather Particle System (Rain streaks, Wind gusts & leaves, Golden sun motes)
    const wGeo = new THREE.BoxGeometry(1, 1, 1);
    this.weatherMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.InstancedMesh(wGeo, this.weatherMat, WEATHER_POOL_SIZE);
    this.weatherMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.weatherMesh.frustumCulled = false;
    for (let i = 0; i < WEATHER_POOL_SIZE; i++) {
      this.weatherSlots.push({
        x: (Math.random() - 0.5) * 34,
        y: Math.random() * 15,
        z: 6 - Math.random() * 54,
        vx: 0,
        vy: 0,
        vz: 0,
        phase: Math.random() * Math.PI * 2,
        isLeaf: i % 4 === 0,
      });
      _mat4.makeScale(0, 0, 0);
      this.weatherMesh.setMatrixAt(i, _mat4);
      this.weatherMesh.setColorAt(i, _colorTmp);
    }
    this.weatherMesh.instanceMatrix.needsUpdate = true;
    if (this.weatherMesh.instanceColor) this.weatherMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.weatherMesh);

    // 11. Build initial world ahead of spawn & prewarm river wildlife GPU textures so unlocks never hitch
    this.resetWorld();
    this.prewarmRiverTextures();

    // 12. ResizeObserver & Event Listeners
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindInputEvents();

    this.snapTitleCamera();
    this.updateWeatherSystem(1.0);
    this.updateTitleShowcase(0.016);

    // Start frame loop
    this.lastTimeMs = performance.now();
    this.scheduleNextFrame();
  }

  private prewarmRiverTextures(): void {
    if (this.disposed || this.isGlLost()) return;
    try {
      const textures = getPrewarmedRiverTextures();
      if (typeof this.renderer.initTexture === 'function') {
        for (let i = 0; i < textures.length; i++) {
          this.renderer.initTexture(textures[i]);
        }
      }
    } catch {
      // Safe fallback if driver rejects early upload
    }
  }

  private isGlLost(): boolean {
    if (this.contextLost) return true;
    try {
      const gl = this.renderer.getContext();
      return !gl || gl.isContextLost();
    } catch {
      return true;
    }
  }

  public warmUp(): void {
    this.ensureShadersCompiled();
  }

  private ensureShadersCompiled(): void {
    // Allow Three.js to compile shaders lazily per draw call instead of a heavy burst compile that can trigger mobile GPU TDR/context loss
    if (this.disposed || this.shadersCompiled || this.isGlLost()) return;
    this.shadersCompiled = true;
  }

  private updateProgressiveLod(): void {
    if (this.builtSegments.length === 0) return;
    this.camera.updateMatrixWorld();
    this.lodProjScreenMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );
    this.lodFrustum.setFromProjectionMatrix(this.lodProjScreenMatrix);

    this.lodScratchNodes.length = 0;
    for (let i = 0; i < this.builtSegments.length; i++) {
      const list = this.builtSegments[i].progressiveLodNodes;
      for (let j = 0; j < list.length; j++) {
        this.lodScratchNodes.push(list[j]);
      }
    }

    const shadowsOn = this.dirLight.castShadow && this.settings.graphicsQuality === 'high';
    updateProgressiveLodNodes(
      this.lodScratchNodes,
      this.camera,
      this.lodFrustum,
      this.lodQuality,
      shadowsOn,
      this.lodStats
    );

    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__KHARAYO_LOD__ = { ...this.lodStats };
    }
  }

  private safeRender(): void {
    if (this.disposed || this.isGlLost()) return;
    this.updateProgressiveLod();
    if (!this.shadersCompiled) {
      this.ensureShadersCompiled();
      if (this.isGlLost()) return;
    }
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      // Safe guard if driver drops context mid-frame
    }
  }

  private onWebGLContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.shadersCompiled = false;
  };

  private onWebGLContextRestored = (): void => {
    this.contextLost = false;
    this.shadersCompiled = false;
    if (this.disposed) return;
    try {
      this.envRenderTarget?.dispose();
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.62;
      envScene.dispose();
      pmrem.dispose();
    } catch {
      this.envRenderTarget = null;
      this.scene.environment = null;
    }
    this.waterShaderRefs = [];
    this.waterGroundMat.needsUpdate = true;
    this.chitwanWaterMat.needsUpdate = true;
    this.lumbiniWaterMat.needsUpdate = true;
    this.skyMat.needsUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.prewarmRiverTextures();
    if (this.gameState !== 'title') {
      this.safeRender();
    }
  };

  private computeTargetPixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    if (this.settings.graphicsQuality === 'performance') return 1;
    if (this.settings.graphicsQuality === 'balanced') return Math.min(dpr, 1.25);
    return Math.min(dpr, 1.5);
  }

  private getEffectiveBaseFov(isPortrait: boolean): number {
    return isPortrait ? Math.min(82, this.settings.fov + 12) : this.settings.fov;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = this.getEffectiveBaseFov(aspect < 0.85);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.computeTargetPixelRatio());
    this.renderer.setSize(width, height);
    if (this.gameState === 'title') {
      this.snapTitleCamera();
    } else {
      this.safeRender();
    }
  }

  private onGlobalUnlock = (): void => {
    this.audio.unlock();
  };

  private bindInputEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('focus', this.onFocus);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('pageshow', this.onPageShow);
    window.addEventListener('pointerdown', this.onGlobalUnlock);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    if (document.hidden) {
      this.audio.setBackgroundPaused(true);
    }

    const dom = this.renderer.domElement;
    dom.addEventListener('webglcontextlost', this.onWebGLContextLost, false);
    dom.addEventListener('webglcontextrestored', this.onWebGLContextRestored, false);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private unbindInputEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('focus', this.onFocus);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('pageshow', this.onPageShow);
    window.removeEventListener('pointerdown', this.onGlobalUnlock);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.onWebGLContextLost, false);
    dom.removeEventListener('webglcontextrestored', this.onWebGLContextRestored, false);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.swipeSteerVelocity = 0;
    this.audio.setBackgroundPaused(true);
  };

  private onFocus = (): void => {
    if (!document.hidden) {
      this.audio.setBackgroundPaused(false);
    }
  };

  private onPageHide = (): void => {
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.swipeSteerVelocity = 0;
    this.audio.setBackgroundPaused(true);
  };

  private onPageShow = (): void => {
    if (!document.hidden) {
      this.lastTimeMs = performance.now();
      this.audio.setBackgroundPaused(false);
    }
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.steerPointerId = null;
      this.swipeSteerVelocity = 0;
      this.audio.setBackgroundPaused(true);
    } else {
      this.lastTimeMs = performance.now();
      this.audio.setBackgroundPaused(false);
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        if (this.callbacks.canStart && !this.callbacks.canStart()) {
          return;
        }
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
    const sensitivity = (vw < 640 ? 18.5 : 22) * this.settings.steerSensitivity;
    const steerDelta = (dx / vw) * sensitivity;
    this.px = THREE.MathUtils.clamp(this.px + steerDelta, -TRACK_HALF_WIDTH, TRACK_HALF_WIDTH);
    this.swipeSteerVelocity = THREE.MathUtils.clamp(
      steerDelta * 36,
      -15 * this.settings.steerSensitivity,
      15 * this.settings.steerSensitivity
    );

    // Swipe up anywhere to jump effortlessly on mobile
    if (!this.swipeJumpTriggered && totalDy < -28) {
      this.swipeJumpTriggered = true;
      this.jumpBufferTimer = JUMP_BUFFER_SEC;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.steerPointerId !== e.pointerId) return;
    const elapsed = performance.now() - this.pointerStartTime;
    // Quick tap jumps immediately; double-tap triggers timed Turbo Boost!
    if (this.gameState === 'playing' && !this.swipeJumpTriggered && elapsed < 240 && this.pointerMovedDist < 18) {
      const now = performance.now();
      const dx = e.clientX - this.lastTapX;
      const dy = e.clientY - this.lastTapY;
      if (isDoubleTapGesture(now, this.lastTapTime, dx, dy, DOUBLE_TAP_WINDOW_MS)) {
        this.lastTapTime = 0;
        this.activateManualBoost();
      } else {
        this.lastTapTime = now;
        this.lastTapX = e.clientX;
        this.lastTapY = e.clientY;
      }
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
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    const boostDur = TURBO_BOOST_DURATION_SEC * charPower.boostDurationMultiplier;
    const outcome = tryActivateTimedBoost(this.boostCharge, this.boostTimer, this.rocketTimer, boostDur);
    if (outcome.activated) {
      this.boostCharge = outcome.boostCharge;
      this.boostTimer = outcome.boostTimer;
      this.invulnTimer = Math.max(this.invulnTimer, 0.45 + charPower.invulnerabilityBonusSec * 0.5);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.36);
      this.audio.playBoost();
      this.spawnBurst(this.px, this.py + 0.4, this.pz, 18, 0x38bdf8, 8.5);
      this.emitHud();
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
    this.disposeObjectTree(this.rabbitRig.root);

    this.savedHeroMats.clear();
    this.heroCharLevel = 0;
    this.rabbitRig = createCuteHeroRig(this.textures, characterId, this.selectedTube);
    this.rabbitRig.root.position.copy(prevPos);
    this.rabbitRig.root.rotation.copy(prevRot);
    this.rabbitRig.rabbitGroup.rotation.y = prevGroupRotY;
    this.rabbitRig.root.visible = prevVisible;
    this.rabbitRig.rocketPack.visible = this.rocketTimer > 0;
    this.rabbitRig.magnetAura.visible = this.magnetTimer > 0;
    this.rabbitRig.shieldBubble.visible = this.shieldTimer > 0;
    this.rabbitRig.gliderWings.visible = this.wingsTimer > 0;
    this.rabbitRig.overdriveAura.visible = this.overdriveTimer > 0;
    this.scene.add(this.rabbitRig.root);

    if (this.gameState === 'title') {
      this.updateTitleShowcase(0.016);
    } else {
      this.safeRender();
    }
  }

  public setTube(tubeId: TubeId): void {
    if (this.disposed || this.selectedTube === tubeId) return;
    this.selectedTube = tubeId;
    const prevPos = this.rabbitRig.root.position.clone();
    const prevRot = this.rabbitRig.root.rotation.clone();
    const prevGroupRotY = this.rabbitRig.rabbitGroup.rotation.y;
    const prevVisible = this.rabbitRig.root.visible;

    this.scene.remove(this.rabbitRig.root);
    this.disposeObjectTree(this.rabbitRig.root);

    this.savedHeroMats.clear();
    this.heroCharLevel = 0;
    this.rabbitRig = createCuteHeroRig(this.textures, this.selectedCharacter, tubeId);
    this.rabbitRig.root.position.copy(prevPos);
    this.rabbitRig.root.rotation.copy(prevRot);
    this.rabbitRig.rabbitGroup.rotation.y = prevGroupRotY;
    this.rabbitRig.root.visible = prevVisible;
    this.rabbitRig.rocketPack.visible = this.rocketTimer > 0;
    this.rabbitRig.magnetAura.visible = this.magnetTimer > 0;
    this.rabbitRig.shieldBubble.visible = this.shieldTimer > 0;
    this.rabbitRig.gliderWings.visible = this.wingsTimer > 0;
    this.rabbitRig.overdriveAura.visible = this.overdriveTimer > 0;
    this.scene.add(this.rabbitRig.root);

    if (this.gameState === 'title') {
      this.updateTitleShowcase(0.016);
    } else {
      this.safeRender();
    }
  }

  public setStartLocation(biome: BiomeType): void {
    if (this.disposed || this.startLocation === biome) return;
    this.startLocation = biome;
    if (this.gameState === 'title') {
      this.resetWorld();
      this.snapTitleCamera();
      this.updateTitleShowcase(0.016);
      this.emitHud();
    }
  }

  public setWeather(weather: WeatherType): void {
    if (this.disposed || this.weather === weather) return;
    this.weather = weather;
    this.audio.setWeather(weather);
    this.updateWeatherSystem(0.6);
    this.emitHud();
    if (this.gameState === 'paused') {
      this.safeRender();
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
    this.audio.setMusicMode('playing');
    this.audio.playUiClick();
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.swipeSteerVelocity = 0;
    this.resetWorld();
    this.gameState = 'playing';
    this.lastTimeMs = performance.now();
    this.demonRig.root.visible = true;
    this.audio.playDemonRoar('intro');
    this.audio.playDemonLaugh('intro');
    document.body.dataset.state = 'playing';
    this.renderer.domElement.focus();
    this.emitHud();
    this.callbacks.onStateChange('playing');
    this.safeRender();
  }

  public pauseGame(): void {
    if (this.gameState !== 'playing') return;
    this.gameState = 'paused';
    document.body.dataset.state = 'paused';
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.audio.setMusicMode('paused');
    this.audio.updateSlideLoop(false, 0, 'water', true, false);
    this.audio.updateRocketLoop(false, false);
    this.callbacks.onStateChange('paused');
  }

  public resumeGame(): void {
    if (this.gameState !== 'paused') return;
    this.audio.unlock();
    this.audio.setMusicMode('playing');
    this.audio.playUiClick();
    this.gameState = 'playing';
    document.body.dataset.state = 'playing';
    this.lastTimeMs = performance.now();
    this.renderer.domElement.focus();
    this.callbacks.onStateChange('playing');
  }

  public activateRocketFlight(): void {
    if (this.gameState !== 'playing') return;
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    this.rocketTimer = ROCKET_FLIGHT_DURATION_SEC * charPower.equipmentDurationMultiplier;
    this.boostTimer = 0;
    this.invulnTimer = Math.max(this.invulnTimer, 0.6);
    this.vy = 10;
    this.isGrounded = false;
    this.rabbitRig.rocketPack.visible = true;
    this.emitHud();
  }

  public activateMagnet(): void {
    if (this.gameState !== 'playing') return;
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    this.magnetTimer = MAGNET_DURATION_SEC * charPower.equipmentDurationMultiplier;
    this.rabbitRig.magnetAura.visible = true;
    this.emitHud();
  }

  public activateShield(): void {
    if (this.gameState !== 'playing') return;
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    this.shieldTimer =
      SHIELD_DURATION_SEC * Math.max(charPower.shieldDurationMultiplier, charPower.equipmentDurationMultiplier);
    this.rabbitRig.shieldBubble.visible = true;
    this.emitHud();
  }

  public activateWings(): void {
    if (this.gameState !== 'playing') return;
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    this.wingsTimer = WINGS_DURATION_SEC * charPower.equipmentDurationMultiplier;
    this.rabbitRig.gliderWings.visible = true;
    this.vy = Math.max(this.vy, WINGS_AIR_HOP_VELOCITY * 0.7);
    this.isGrounded = false;
    this.emitHud();
  }

  public activateOverdrive(): void {
    if (this.gameState !== 'playing') return;
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    this.overdriveTimer = OVERDRIVE_DURATION_SEC * charPower.equipmentDurationMultiplier;
    this.rabbitRig.overdriveAura.visible = true;
    this.invulnTimer = Math.max(this.invulnTimer, 0.4);
    this.emitHud();
  }

  public triggerDemonClosePreview(): void {
    if (this.gameState !== 'playing') return;
    this.demonState = 'close';
    this.demonCloseTimer = this.demonCloseDuration;
    this.demonIntroTimer = 0;
    this.elapsedTime = Math.max(this.elapsedTime, 0.55);
    this.demonOffsetZ = DEMON_CLOSE_OFFSET_Z + 0.55;
    this.demonX = this.px + 1.18;
    this.demonRig.root.visible = true;
    this.audio.playDemonRoar('chase');
    this.audio.playDemonLaugh('chase');
    this.audio.playDragonFireBreath(0.85, 0.72);
    this.updateDemonChaser(0.016);
    this.emitHud();
  }

  public triggerDemonCaughtPreview(): void {
    if (this.gameState !== 'playing') return;
    this.demonState = 'caught';
    this.demonEatElapsed = DEMON_EAT_DURATION_SEC * 0.44;
    this.demonFireTime = 1.25;
    this.demonSlowMoScale = computeDragonSlowMoScale(0.44);
    this.demonOffsetZ = 1.65;
    this.demonX = this.px;
    this.demonRig.root.visible = true;
    this.rabbitRig.root.visible = true;
    this.endBeatTimer = 99;
    this.updateDemonChaser(0.016);
    this.applyCameraTransform(1.0);
    this.emitHud();
  }

  public spawnPreviewDiamond(): void {
    if (this.gameState !== 'playing' || this.builtSegments.length === 0) return;
    const seg = this.builtSegments[0];
    this.addCollectible(seg.group, seg.collectibles, 'diamond', 0, 2.25, this.pz - 11.5, 1000);
  }

  public returnToTitle(): void {
    this.commitRunCoins();
    this.keysHeld.clear();
    this.steerPointerId = null;
    this.resetWorld();
    this.applyHeroChar(0);
    this.demonRig.root.visible = false;
    this.demonRig.fireGroup.visible = false;
    this.demonRig.fireLight.intensity = 0;
    (this.demonRig.mouthGlow.material as THREE.SpriteMaterial).opacity = 0;
    (this.demonRig.throatGlow.material as THREE.SpriteMaterial).opacity = 0;
    (this.demonRig.fireWaterGlow.material as THREE.MeshBasicMaterial).opacity = 0;
    for (const sp of this.demonRig.nostrilSmokeSprites) {
      (sp.material as THREE.SpriteMaterial).opacity = 0;
    }
    for (const sp of this.demonRig.jawFlameSprites) {
      (sp.material as THREE.SpriteMaterial).opacity = 0;
    }
    for (const sp of this.demonRig.fireSteamSprites) {
      (sp.material as THREE.SpriteMaterial).opacity = 0;
    }
    this.hideDragonFlightVfx();
    this.gameState = 'title';
    this.snapTitleCamera();
    document.body.dataset.state = 'title';
    this.audio.setMusicMode('title');
    this.audio.updateSlideLoop(false, 0, 'water', true, false);
    this.audio.updateRocketLoop(false, false);
    this.callbacks.onStateChange('title');
  }

  public playUiClick(): void {
    this.audio.playUiClick();
  }

  public previewSfx(): void {
    this.audio.previewSfx();
  }

  public async loadCustomMusicFile(file: File): Promise<string> {
    return this.audio.setCustomBgmFile(file);
  }

  public applySettings(next: GameSettings): void {
    if (this.disposed) return;
    const prevQuality = this.settings.graphicsQuality;
    this.settings = { ...next };
    this.audio.applyAudioSettings(this.settings);
    this.renderer.toneMappingExposure = this.settings.brightness * 1.1;

    if (prevQuality !== this.settings.graphicsQuality) {
      this.renderer.setPixelRatio(this.computeTargetPixelRatio());
      const shadowsOn = !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'performance';
      this.dirLight.castShadow = shadowsOn;
      this.lodQuality.setTier(
        this.settings.graphicsQuality === 'performance'
          ? 'low'
          : this.settings.graphicsQuality === 'balanced'
          ? 'medium'
          : 'high'
      );
      this.renderer.shadowMap.needsUpdate = true;
    }

    const aspect = this.camera.aspect || 1;
    if (this.gameState === 'title' || this.gameState === 'paused') {
      this.camera.fov = this.getEffectiveBaseFov(aspect < 0.85);
      this.camera.updateProjectionMatrix();
      this.updateWeatherSystem(0.25);
      if (this.gameState === 'paused') {
        this.safeRender();
      }
    }
  }

  public playShopFeedback(kind: 'unlock' | 'equip'): void {
    this.audio.playShopAction(kind);
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.settings.muted = muted;
    this.callbacks.onMuteChange?.(muted);
    return muted;
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  private disposeSingleMesh(mesh: THREE.Mesh): void {
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
      (mesh as THREE.InstancedMesh).dispose();
    }
    const geo = mesh.geometry;
    if (geo && !geo.userData?.shared && !this.sharedGeos.has(geo)) {
      geo.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      for (let i = 0; i < mat.length; i++) {
        const m = mat[i];
        if (m && !m.userData?.shared && !this.sharedMats.has(m)) m.dispose();
      }
    } else if (mat && !mat.userData?.shared && !this.sharedMats.has(mat)) {
      mat.dispose();
    }
  }

  private enqueueDisposeTree(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const isInstanced = Boolean((mesh as THREE.InstancedMesh).isInstancedMesh);
      const geo = mesh.geometry;
      const hasDisposableGeo = Boolean(geo && !geo.userData?.shared && !this.sharedGeos.has(geo));
      const mat = mesh.material;
      let hasDisposableMat = false;
      if (Array.isArray(mat)) {
        for (let i = 0; i < mat.length; i++) {
          const m = mat[i];
          if (m && !m.userData?.shared && !this.sharedMats.has(m)) {
            hasDisposableMat = true;
            break;
          }
        }
      } else if (mat && !mat.userData?.shared && !this.sharedMats.has(mat)) {
        hasDisposableMat = true;
      }
      if (isInstanced || hasDisposableGeo || hasDisposableMat) {
        this.pendingDisposeMeshes.push(mesh);
      }
    });
  }

  private flushDisposeQueue(limit = Infinity): void {
    let count = 0;
    while (this.pendingDisposeMeshes.length > 0 && count < limit) {
      const mesh = this.pendingDisposeMeshes.pop()!;
      this.disposeSingleMesh(mesh);
      count++;
    }
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        this.disposeSingleMesh(mesh);
      }
    });
  }

  private resetWorld(): void {
    // Safely dispose & remove old segments to prevent unbounded GPU memory leaks
    for (const seg of this.builtSegments) {
      this.scene.remove(seg.group);
      this.disposeObjectTree(seg.group);
    }
    this.builtSegments = [];
    this.flushDisposeQueue();
    this.nextSegmentIndex = 0;

    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.vx = 0;
    this.vy = 0;
    const startProfile = getBiomeGameplayProfile(this.startLocation);
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    this.forwardSpeed = BASE_FORWARD_SPEED * startProfile.speedMultiplier * charPower.speedMultiplier;
    this.isGrounded = true;
    this.currentBiome = this.startLocation;
    this.lastSurface =
      this.startLocation === 'lake' || this.startLocation === 'chitwan' || this.startLocation === 'lumbini'
        ? 'water'
        : this.startLocation === 'city' ||
          this.startLocation === 'kathmandu' ||
          this.startLocation === 'everest' ||
          this.startLocation === 'china' ||
          this.startLocation === 'america' ||
          this.startLocation === 'india'
        ? 'stone'
        : 'grass';
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.airJumpsRemaining = charPower.extraAirJumps;
    this.coinPickupCounter = 0;
    this.invulnTimer = 0;
    this.boostTimer = 0;
    this.boostCharge = 0;
    this.rocketTimer = 0;
    this.magnetTimer = 0;
    this.shieldTimer = 0;
    this.wingsTimer = 0;
    this.overdriveTimer = 0;
    this.lastEquipSegment = -1;
    this.lastEquipKind = null;
    this.lastHeartSegment = -1;
    this.lastTapTime = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.rollAngle = 0;
    this.airFlipAngle = 0;

    this.hearts = MAX_HEARTS + charPower.bonusMaxHearts;
    this.demonState = 'far';
    this.demonCloseDuration = charPower.bonusMaxHearts > 0 ? DEMON_CLOSE_DURATION_SEC * 0.7 : DEMON_CLOSE_DURATION_SEC;
    this.demonCloseTimer = 0;
    this.demonIntroTimer = DEMON_INTRO_SEC;
    this.demonOffsetZ = 3.6;
    this.demonX = 0;
    this.demonEatElapsed = 0;
    this.demonFireTime = 0;
    this.demonSlowMoScale = 1;
    this.demonSlowTimer = 0;
    this.demonObstacleCooldown = 0;
    this.demonStumbleTilt = 0;
    this.demonPushBackZ = 0;
    this.demonChompBurst1 = false;
    this.demonChompBurst2 = false;
    this.demonFireAudioCooldown = 0;
    this.demonWingAudioCooldown = 0;
    this.demonWingPhase = 0;
    this.demonLastFlapCos = 1;
    this.demonDownwashPulse = 0;
    this.demonDownwashPulse2 = 0.5;
    this.demonPrevX = 0;
    this.applyHeroChar(0);
    if (this.demonRig) {
      this.demonRig.root.visible = false;
      this.demonRig.fireGroup.visible = false;
      this.demonRig.fireLight.intensity = 0;
      const mgMat = this.demonRig.mouthGlow.material as THREE.SpriteMaterial;
      mgMat.opacity = 0;
      (this.demonRig.throatGlow.material as THREE.SpriteMaterial).opacity = 0;
      (this.demonRig.fireWaterGlow.material as THREE.MeshBasicMaterial).opacity = 0;
      for (const sp of this.demonRig.nostrilSmokeSprites) {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      }
      for (const sp of this.demonRig.jawFlameSprites) {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      }
      for (const sp of this.demonRig.fireSteamSprites) {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      }
      this.hideDragonFlightVfx();
      this.demonRig.root.position.set(0, 0, 3.6);
      this.demonRig.root.rotation.set(0, 0, 0);
      this.demonRig.jawGroup.rotation.x = -0.25;
      this.demonRig.leftArm.rotation.set(0, 0, 0);
      this.demonRig.rightArm.rotation.set(0, 0, 0);
    }
    this.coins = 0;
    this.bankedCoinsThisRun = 0;
    this.diamonds = 0;
    this.bankedDiamondsThisRun = 0;
    this.combo = 1;
    this.comboDecayTimer = 0;
    this.maxCombo = 1;
    this.nearMissCount = 0;
    this.lastHitObstacleKind = null;
    this.lastHitSpeedKmh = 0;
    this.topSpeedKmh = 0;
    this.endBeatTimer = 0;
    this.pendingSummary = null;

    this.rabbitRig.root.position.set(0, 0, 0);
    this.rabbitRig.root.rotation.set(0, 0, 0);
    this.rabbitRig.root.scale.set(1, 1, 1);
    this.rabbitRig.rabbitGroup.rotation.set(0, 0, 0);
    this.rabbitRig.leftArm.rotation.set(0, 0, 0);
    this.rabbitRig.rightArm.rotation.set(0, 0, 0);
    this.rabbitRig.rocketPack.visible = false;
    this.rabbitRig.magnetAura.visible = false;
    this.rabbitRig.shieldBubble.visible = false;
    this.rabbitRig.gliderWings.visible = false;
    this.rabbitRig.overdriveAura.visible = false;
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
    // Snap sky, fog & lighting immediately to the starting country's signature atmosphere
    this.updateWeatherSystem(10);
  }

  private spawnNextSegment(): void {
    const idx = this.nextSegmentIndex++;
    const zStart = 10 - idx * SEGMENT_LENGTH;
    const zEnd = zStart - SEGMENT_LENGTH;
    const zCenter = (zStart + zEnd) * 0.5;
    const biome = getBiomeForSegmentIndex(idx, this.startLocation);
    const biomeProfile = getBiomeGameplayProfile(biome);
    const diff = getDifficultyAtDistance(Math.max(0, -zStart));

    // Decide if this segment has a chasm (America canyon spawns chasms earlier & more often; Pokhara Lake stays open water!)
    const chasmEligible =
      biome === 'america' ? idx >= 2 : idx >= 3 && biome !== 'lake' && biome !== 'lumbini' && biome !== 'india';
    const hasChasm =
      chasmEligible && Math.random() < Math.min(0.72, diff.chasmChance + biomeProfile.chasmBonusChance);
    const chasmLen = hasChasm ? (biome === 'america' ? 15 : 13) : 0;
    const chasmCenter = zCenter - 4;
    const chasmZStart = hasChasm ? chasmCenter + chasmLen * 0.5 : undefined;
    const chasmZEnd = hasChasm ? chasmCenter - chasmLen * 0.5 : undefined;
    const bridgeX = hasChasm ? ((idx % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 2.5)) : undefined;
    const bridgeWidth = biome === 'america' ? 3.2 : 3.5;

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

    const cityTheme: CityTheme =
      biome === 'city'
        ? 'city'
        : biome === 'china'
        ? 'china'
        : biome === 'india'
        ? 'india'
        : biome === 'america'
        ? 'america'
        : 'lake';
    // Keep every country visually authentic — ONLY Main City uses the glass-skyscraper asphalt corridor!
    const isCityCorridor = biome === 'city';

    const group = new THREE.Group();
    const groundMat =
      biome === 'city'
        ? this.cityGroundMat
        : biome === 'lake'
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
        : biome === 'china'
        ? this.chinaGroundMat
        : biome === 'america'
        ? this.americaGroundMat
        : biome === 'india'
        ? this.indiaGroundMat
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
      if (!this.groundSlabGeo) {
        this.groundSlabGeo = new THREE.BoxGeometry(trackWidth, 2, SEGMENT_LENGTH);
        this.groundSlabGeo.userData.shared = true;
        this.sharedGeos.add(this.groundSlabGeo);
      }
      const ground = new THREE.Mesh(this.groundSlabGeo, groundMat);
      ground.position.set(0, -1, zCenter);
      ground.receiveShadow = true;
      group.add(ground);
    }

    // Undulating Sculpted Hillsides + Natural Shorelines + Urban Concrete Sidewalk Curbs
    [-1, 1].forEach((side) => {
      if (isCityCorridor || biome === 'kathmandu' || biome === 'china' || biome === 'america' || biome === 'india') {
        if (!this.curbSlabGeo) {
          this.curbSlabGeo = new THREE.BoxGeometry(1.35, 0.3, SEGMENT_LENGTH);
          this.curbSlabGeo.userData.shared = true;
          this.sharedGeos.add(this.curbSlabGeo);
        }
        const curb = new THREE.Mesh(this.curbSlabGeo, this.stoneEdgeMat);
        curb.position.set(side * (TRACK_HALF_WIDTH + 1.55), 0.14, zCenter);
        curb.receiveShadow = true;
        group.add(curb);
      }

      // Reuse sculpted rolling hillside geometries (4 undulating variants per biome & side) with zero runtime normal recomputation
      const hillVariant = idx & 3;
      const hillKey = `${isCityCorridor ? 'flat' : biome}_${side}_${hillVariant}`;
      let hillGeo = this.bankHillGeos.get(hillKey);
      if (!hillGeo) {
        hillGeo = new THREE.PlaneGeometry(26, SEGMENT_LENGTH, 8, 10);
        hillGeo.rotateX(-Math.PI / 2);
        const pos = hillGeo.attributes.position;
        const useVertColors =
          !isCityCorridor &&
          (biome === 'lake' ||
            biome === 'pokhara' ||
            biome === 'everest' ||
            biome === 'chitwan' ||
            biome === 'lumbini' ||
            biome === 'china' ||
            biome === 'america' ||
            biome === 'india');
        const vCols = useVertColors ? new Float32Array(pos.count * 3) : null;

        for (let v = 0; v < pos.count; v++) {
          const vx = pos.getX(v);
          const vz = pos.getZ(v);
          const distOut = Math.max(0, side * vx + 13) / 26;
          const shoreDip = distOut < 0.06 ? -0.18 : 0;
          const undulate =
            Math.sin(vz * 0.18 + hillVariant * 1.3 + side) * 0.95 * distOut +
            Math.cos(vx * 0.25 - vz * 0.12) * 0.42 * distOut;
          const slopeRise = isCityCorridor
            ? 0.14
            : shoreDip + Math.pow(distOut, 1.15) * 5.8 + undulate;
          pos.setY(v, slopeRise);

          if (vCols) {
            if (isCityCorridor) {
              _colorTmp.setHex(0x64748b);
            } else if (biome === 'lake') {
              _colorTmp.copy(_bcDampMud);
              _colorTmp.lerp(_bcMossTurf, THREE.MathUtils.clamp((distOut - 0.04) / 0.14, 0, 1));
              _colorTmp.lerp(_bcSunlitHill, THREE.MathUtils.clamp((distOut - 0.18) / 0.55, 0, 1));
            } else if (biome === 'everest') {
              _colorTmp.copy(_bcIceBlue).lerp(_bcSnowWhite, THREE.MathUtils.clamp(distOut / 0.45, 0, 1));
            } else if (biome === 'chitwan') {
              _colorTmp.copy(_bcChitwanSand).lerp(_bcChitwanJungle, THREE.MathUtils.clamp((distOut - 0.08) / 0.3, 0, 1));
            } else if (biome === 'lumbini') {
              _colorTmp.copy(_bcDampMud).lerp(_bcLumbiniGrass, THREE.MathUtils.clamp(distOut / 0.28, 0, 1));
            } else if (biome === 'china') {
              _colorTmp.copy(_bcChinaJade).lerp(_bcChinaGold, THREE.MathUtils.clamp(distOut / 0.55, 0, 1));
            } else if (biome === 'america') {
              _colorTmp.copy(_bcAmericaSand).lerp(_bcAmericaMesa, THREE.MathUtils.clamp(distOut / 0.5, 0, 1));
            } else if (biome === 'india') {
              _colorTmp.copy(_bcIndiaEarth).lerp(_bcIndiaGarden, THREE.MathUtils.clamp(distOut / 0.42, 0, 1));
            } else {
              _colorTmp.copy(_bcPokharaBase).lerp(_bcPokharaTop, THREE.MathUtils.clamp(distOut / 0.35, 0, 1));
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
        hillGeo.userData.shared = true;
        this.sharedGeos.add(hillGeo);
        this.bankHillGeos.set(hillKey, hillGeo);
      }

      const bank = new THREE.Mesh(hillGeo, isCityCorridor ? this.citySidewalkMat : this.bankMats[biome]);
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
        _euler.set((r % 4) * 0.25, r * 1.4 + idx, (r % 3) * 0.2);
        _quat.setFromEuler(_euler);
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

    const animatedTrains: BuiltSegment['animatedTrains'] = [];
    const animatedFish: BuiltSegment['animatedFish'] = [];
    const animatedHerons: BuiltSegment['animatedHerons'] = [];
    const animatedWaterAnimals: BuiltSegment['animatedWaterAnimals'] = [];
    const progressiveLodNodes: ProgressiveLodNode[] = [];
    const addLodProp = (
      kind: LodAssetKind,
      obj: THREE.Object3D,
      allowCloseShadows = true,
      impostorScale = 1
    ): THREE.Group => {
      const node = createProgressiveLodNode(kind, obj, { allowCloseShadows, impostorScale });
      progressiveLodNodes.push(node);
      return node.root;
    };

    // Detailed Roadside Scenery, Country Landmarks, Skyscrapers, Glowing Light Boards & Elevated Metro Trains
    const treeFrondMat =
      biome === 'lake' || biome === 'kathmandu' || biome === 'everest' || biome === 'lumbini'
        ? this.pineCardMat
        : this.autumnCardMat;

    if (biome === 'city') {
      // Main City · Neon Metro: layered front townhouses & towers, background mega-skyscrapers, bus stops, traffic lights, planters & LED billboards
      for (let k = 0; k < 4; k++) {
        const bz = zStart - 6 - k * 11.5;
        [-1, 1].forEach((side, sIdx) => {
          const useTownhouse = (idx + k + sIdx) % 2 === 1;
          const building = useTownhouse
            ? createTownhouseBuilding(this.textures, 'city', idx * 3 + k + sIdx)
            : createSkyscraperBuilding(this.textures, 'city', idx * 3 + k + sIdx);
          building.position.set(side * (TRACK_HALF_WIDTH + 5.7 + (k % 2) * 1.1), 0, bz);
          building.rotation.y = side > 0 ? 0 : Math.PI;
          group.add(building);

          // Second-row deep metropolitan skyline mega-towers behind street front
          if (k < 3) {
            const bgTower = createSkyscraperBuilding(this.textures, 'city', idx * 5 + k + sIdx + 1);
            bgTower.position.set(side * (TRACK_HALF_WIDTH + 17.4 + (k % 2) * 1.6), 0, bz - 3.5);
            bgTower.rotation.y = side > 0 ? 0 : Math.PI;
            bgTower.scale.set(1.12, 1.24, 1.12);
            group.add(bgTower);
          }

          const lamp = createCityStreetLamp();
          lamp.position.set(side * (TRACK_HALF_WIDTH + 1.45), 0.25, bz + 2.5);
          lamp.rotation.y = side > 0 ? Math.PI : 0;
          group.add(lamp);

          if ((k + sIdx) % 2 === 0) {
            const planter = createCityPlanterTree(this.treeCrownMats.city, this.treeTrunkMat);
            planter.position.set(side * (TRACK_HALF_WIDTH + 2.35), 0.16, bz - 2.4);
            group.add(planter);
          }
        });
      }

      // Metro Bus Shelter on alternating avenue curb + Intersection Cantilever Traffic Signals
      const busSide = idx % 2 === 0 ? 1 : -1;
      const busStop = createMetroBusStop(this.textures, 'city');
      busStop.position.set(busSide * (TRACK_HALF_WIDTH + 2.75), 0.16, zStart - 24);
      busStop.rotation.y = busSide > 0 ? Math.PI : 0;
      group.add(busStop);

      [-1, 1].forEach((side) => {
        const trafficLight = createCityTrafficLight();
        trafficLight.position.set(side * (TRACK_HALF_WIDTH + 1.45), 0.28, zStart - 43);
        trafficLight.rotation.y = side > 0 ? Math.PI : 0;
        group.add(trafficLight);
      });

      // Giant street-facing & elevated Neon Light Boards placed in building gaps so facades stay visible
      [-1, 1].forEach((side, sIdx) => {
        const board = createCityBillboard(this.textures, 'city', idx + sIdx);
        board.position.set(side * (TRACK_HALF_WIDTH + 3.35), 0.15, zStart - (sIdx === 0 ? 11.7 : 34.8));
        board.rotation.y = side * -0.42;
        group.add(board);
      });
    } else {
      for (let k = 0; k < 5; k++) {
        const side = k % 2 === 0 ? -1 : 1;
        const tz = zStart - 5 - k * 9.5;
        const tx = side * (TRACK_HALF_WIDTH + 3.2 + (k % 2) * 2.3);

        if (biome === 'china') {
          if (k === 1 || k === 3) {
            const pagoda = createChinesePagoda(this.textures);
            pagoda.position.set(tx + side * 1.45, 0.25, tz);
            pagoda.scale.setScalar(0.92);
            group.add(pagoda);
          } else {
            const bamboo = createBambooCluster(idx + k);
            bamboo.position.set(tx, 0.24, tz);
            bamboo.scale.setScalar(1.0 + ((idx + k) % 2) * 0.15);
            group.add(bamboo);

            const lantern = createRedLanternPost();
            lantern.position.set(side * (TRACK_HALF_WIDTH + 1.6), 0.25, tz + 1.2);
            lantern.rotation.y = side > 0 ? Math.PI : 0;
            group.add(lantern);
          }
        } else if (biome === 'america') {
          if (k === 1 || k === 3) {
            const landmark = createAmericaLandmark(this.textures, idx + k);
            landmark.position.set(tx + side * 1.5, 0.25, tz);
            landmark.scale.setScalar(0.92);
            group.add(landmark);
          } else {
            const cactus = createSaguaroCactus(idx + k);
            cactus.position.set(tx - side * 0.4, 0.25, tz);
            cactus.scale.setScalar(0.95 + ((idx + k) % 3) * 0.12);
            cactus.rotation.y = (idx * 0.8 + k) % (Math.PI * 2);
            group.add(cactus);
          }
        } else if (biome === 'india') {
          if (k === 1 || k === 3) {
            const taj = createTajPavilion(this.textures);
            taj.position.set(tx + side * 1.55, 0.25, tz);
            taj.scale.setScalar(0.9);
            group.add(taj);
          } else {
            const palm = createPalmTree(this.textures, idx + k, this.palmFrondMat);
            palm.position.set(tx, 0.25, tz);
            palm.scale.setScalar(0.94 + ((idx + k) % 2) * 0.14);
            group.add(palm);

            const marigold = createMarigoldBush(idx + k);
            marigold.position.set(side * (TRACK_HALF_WIDTH + 1.9), 0.25, tz + 1.1);
            group.add(marigold);
          }
        } else if ((biome === 'lake' || biome === 'chitwan') && (k === 2 || k === 4) && !isCityCorridor) {
          if (k === 2) {
            // Moored colorful wooden boat floating near the shoreline
            const boat = createPhewaBoat(this.textures, side > 0 ? 0x0284c7 : 0xdc2626);
            boat.position.set(side * (TRACK_HALF_WIDTH + 0.1), 0.02, tz);
            boat.rotation.y = side * 0.16;
            group.add(boat);

            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 8), this.treeTrunkMat);
            post.position.set(side * (TRACK_HALF_WIDTH + 1.1), 0.55, tz + 1.5);
            group.add(post);
          } else {
            // Floating pink & white lakeside lotus blossoms + vibrant marigold tufts along Phewa banks!
            const lotus = createLotusCluster((idx + k) % 2 === 0);
            lotus.position.set(side * (TRACK_HALF_WIDTH - 0.72), 0.02, tz);
            lotus.scale.setScalar(1.18);
            group.add(lotus);

            const flowers = createMarigoldBush(idx + k);
            flowers.position.set(side * (TRACK_HALF_WIDTH + 1.85), 0.22, tz + 0.8);
            flowers.scale.setScalar(0.95);
            group.add(flowers);
          }
        } else if (biome === 'lake' && k === 0 && !isCityCorridor) {
          // Extra lotus cluster & shoreline marigold patch right near the starting lake corridor!
          const lotus = createLotusCluster(idx % 2 === 0);
          lotus.position.set(side * (TRACK_HALF_WIDTH - 0.82), 0.02, tz + 1.2);
          lotus.scale.setScalar(1.08);
          group.add(lotus);

          const flowers = createMarigoldBush(idx + 3);
          flowers.position.set(side * (TRACK_HALF_WIDTH + 1.75), 0.22, tz - 0.6);
          flowers.scale.setScalar(0.92);
          group.add(flowers);
        } else if (biome === 'lumbini') {
          // Floating pink & white Lumbini lotus clusters along canal edges + Stupa sanctuary landmarks
          const lotus = createLotusCluster(k % 2 === 0);
          lotus.position.set(side * (TRACK_HALF_WIDTH - 0.65), 0.02, tz);
          lotus.scale.setScalar(1.25);
          group.add(lotus);

          if (k === 1 || k === 3) {
            const stupa = createStupa(this.textures);
            const stupaLod = addLodProp('stupa', stupa, true, 0.85);
            stupaLod.position.set(tx + side * 1.4, 0.25, tz);
            stupaLod.scale.setScalar(0.85);
            group.add(stupaLod);
          } else {
            const useBroadleaf = (idx + k) % 2 === 0;
            const tree = createDetailedTree(
              biome,
              this.treeTrunkMat,
              this.treeCrownMats[biome],
              idx + k,
              useBroadleaf ? this.greenLeafMat : treeFrondMat,
              useBroadleaf
            );
            const treeLod = addLodProp(useBroadleaf ? 'broadleaf' : 'conifer', tree, true, 1.0);
            treeLod.position.set(tx, 0.28, tz);
            group.add(treeLod);
          }
        } else if (biome === 'chitwan') {
          const palm = createPalmTree(this.textures, idx + k, this.palmFrondMat);
          const s = 0.96 + ((idx + k) % 3) * 0.14;
          const palmLod = addLodProp('palm', palm, true, 1.0);
          palmLod.position.set(tx, 0.25, tz);
          palmLod.scale.setScalar(s);
          palmLod.rotation.y = (idx * 0.7 + k * 1.1) % (Math.PI * 2);
          group.add(palmLod);

          const jungleBush = createLeafyBush(this.greenLeafMat, this.treeCrownMats.chitwan, idx + k);
          jungleBush.position.set(tx - side * 1.35, 0.15, tz + 1.2);
          jungleBush.scale.setScalar(0.95);
          group.add(jungleBush);
        } else if (biome === 'kathmandu' || ((biome === 'mustang' || biome === 'everest') && k === 1)) {
          const stupa = createStupa(this.textures);
          const stupaLod = addLodProp('stupa', stupa, true, 0.85);
          stupaLod.position.set(tx + side * 1.4, 0.25, tz);
          stupaLod.scale.setScalar(0.85);
          group.add(stupaLod);
        } else {
          const mixGreenBroadleaf =
            (biome === 'lake' && (idx + k) % 3 === 1) || (biome === 'pokhara' && (idx + k) % 3 === 0);
          const cardMat = mixGreenBroadleaf ? this.greenLeafMat : treeFrondMat;
          const tree = createDetailedTree(
            biome,
            this.treeTrunkMat,
            this.treeCrownMats[biome],
            idx + k,
            cardMat,
            mixGreenBroadleaf
          );
          const s = 0.98 + ((idx + k) % 3) * 0.18;
          const treeLod = addLodProp(mixGreenBroadleaf ? 'broadleaf' : 'conifer', tree, true, 1.0);
          treeLod.position.set(tx, 0.28, tz);
          treeLod.scale.setScalar(s);
          treeLod.rotation.y = (idx * 0.7 + k * 1.1) % (Math.PI * 2);
          group.add(treeLod);

          if (biome !== 'everest' && biome !== 'mustang' && k % 2 === 0) {
            const bushMat = biome === 'pokhara' && !mixGreenBroadleaf ? this.autumnCardMat : this.greenLeafMat;
            const bush = createLeafyBush(bushMat, this.treeCrownMats[biome], idx + k);
            bush.position.set(tx - side * 1.4, 0.16, tz - 1.5);
            bush.scale.setScalar(0.85);
            group.add(bush);
          }
          if ((biome === 'lake' || biome === 'pokhara') && k % 2 === 1) {
            const flowers = createMarigoldBush(idx + k + 7);
            flowers.position.set(side * (TRACK_HALF_WIDTH + 2.05), 0.22, tz - 1.4);
            flowers.scale.setScalar(0.9);
            group.add(flowers);
          }
        }
      }

      // Distinct Authentic Architecture per Country (no generic skyscrapers copied into every country!)
      const isNepalBiome =
        biome === 'lake' || biome === 'pokhara' || biome === 'kathmandu' || biome === 'lumbini' || biome === 'chitwan';
      const propLoopCount = biome === 'america' ? 2 : 3;
      for (let b = 0; b < propLoopCount; b++) {
        const bz = zStart - 8 - b * (biome === 'america' ? 22 : 15);
        [-1, 1].forEach((side, sIdx) => {
          const variantId = idx * 2 + b + sIdx;
          const isNepali = isNepalBiome && (b + sIdx) % 2 === 0;
          let building: THREE.Group;
          let buildingLodKind: LodAssetKind | null = null;
          if (biome === 'china') {
            const isPagoda = (b + sIdx) % 2 === 0;
            building = isPagoda
              ? createChinesePagoda(this.textures)
              : createTownhouseBuilding(this.textures, 'china', variantId);
            buildingLodKind = isPagoda ? 'pagoda' : 'tower';
          } else if (biome === 'india') {
            const isTaj = (b + sIdx) % 2 === 0;
            building = isTaj
              ? createTajPavilion(this.textures)
              : createTownhouseBuilding(this.textures, 'india', variantId);
            buildingLodKind = isTaj ? 'tajPavilion' : 'tower';
          } else if (biome === 'america') {
            building =
              (b + sIdx) % 2 === 0
                ? createAmericaLandmark(this.textures, variantId)
                : createSaguaroCactus(variantId);
          } else if (isNepalBiome) {
            building = isNepali
              ? createNepaliHouse(this.textures, 5.2, 8.2, 3.35, true)
              : createStupa(this.textures);
            buildingLodKind = isNepali ? 'nepaliHouse' : 'stupa';
          } else if ((b + sIdx + idx) % 2 === 1) {
            building = createTownhouseBuilding(this.textures, cityTheme, variantId);
            buildingLodKind = 'tower';
          } else {
            building = createSkyscraperBuilding(this.textures, cityTheme, variantId);
            buildingLodKind = 'tower';
          }
          const outerOffset = (isCityCorridor ? 6.0 : biome === 'america' ? 9.5 : isNepali ? 8.2 : 9.8) + (b % 2) * 1.2;
          const bankY = isCityCorridor
            ? 0.15
            : Math.pow(Math.max(0.05, (outerOffset - 0.2) / 26), 1.15) * 5.8 + 0.18;
          const houseX = side * (TRACK_HALF_WIDTH + outerOffset);
          const placedBuilding = buildingLodKind
            ? addLodProp(buildingLodKind, building, true, 1.0)
            : building;
          placedBuilding.position.set(houseX, biome === 'america' ? bankY - 0.18 : bankY, bz);
          placedBuilding.rotation.y = side > 0 ? 0 : Math.PI;
          group.add(placedBuilding);

          // Stone retaining terrace foundation under elevated countryside buildings so plinths stay grounded
          if (!isCityCorridor && biome !== 'america') {
            const terraceH = bankY + 0.45;
            const terrace = new THREE.Mesh(
              new THREE.BoxGeometry(isNepali ? 6.1 : 6.4, terraceH, isNepali ? 8.9 : 7.0),
              this.stoneEdgeMat
            );
            terrace.position.set(houseX, bankY - terraceH * 0.5, bz);
            terrace.receiveShadow = true;
            group.add(terrace);
          }

          // Forested upper-hillside alpine pine & broadleaf trees framing houses/stupas on bare green slopes!
          // Kept shadow-free & spaced on outer house slots so distant slopes stay lush without extra shadow/draw cost
          if (!isCityCorridor && biome !== 'america' && biome !== 'china' && biome !== 'india' && b !== 1) {
            const hillOut = 15.6 + ((idx + b + sIdx) % 2) * 3.2;
            const hillX = side * (TRACK_HALF_WIDTH + hillOut);
            const hillZ = bz + (b === 0 ? -4.2 : 4.6) + (sIdx % 2 === 0 ? 1.0 : -0.9);
            const hillY = Math.pow(Math.max(0.05, (hillOut - 0.2) / 26), 1.15) * 5.8 + 0.05;
            const useBroad = (idx + b + sIdx) % 3 === 1;
            const hTree = createDetailedTree(
              biome,
              this.treeTrunkMat,
              this.treeCrownMats[biome],
              idx * 3 + b + sIdx,
              useBroad ? this.greenLeafMat : treeFrondMat,
              useBroad
            );
            hTree.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) obj.castShadow = false;
            });
            const hTreeLod = addLodProp(useBroad ? 'broadleaf' : 'conifer', hTree, false, 1.0);
            hTreeLod.position.set(hillX, hillY, hillZ);
            hTreeLod.scale.setScalar(1.36 + ((idx + b) % 3) * 0.22);
            hTreeLod.rotation.y = ((idx * 1.1 + b * 0.8) % (Math.PI * 2));
            group.add(hTreeLod);
          }

          if (isCityCorridor) {
            const lamp = createCityStreetLamp();
            lamp.position.set(side * (TRACK_HALF_WIDTH + 1.45), 0.25, bz + 2.2);
            lamp.rotation.y = side > 0 ? Math.PI : 0;
            group.add(lamp);

            if ((b + sIdx) % 2 === 0) {
              const planter = createCityPlanterTree(
                this.treeCrownMats[biome] ?? this.treeCrownMats.city,
                this.treeTrunkMat
              );
              planter.position.set(side * (TRACK_HALF_WIDTH + 2.35), 0.16, bz - 2.6);
              group.add(planter);
            }
          }
        });
      }

      if (isCityCorridor) {
        const busSide = idx % 2 === 0 ? 1 : -1;
        const busStop = createMetroBusStop(this.textures, cityTheme);
        busStop.position.set(busSide * (TRACK_HALF_WIDTH + 2.75), 0.16, zStart - 24);
        busStop.rotation.y = busSide > 0 ? Math.PI : 0;
        group.add(busStop);

        [-1, 1].forEach((side) => {
          const trafficLight = createCityTrafficLight();
          trafficLight.position.set(side * (TRACK_HALF_WIDTH + 1.45), 0.28, zStart - 43);
          trafficLight.rotation.y = side > 0 ? Math.PI : 0;
          group.add(trafficLight);
        });
      }

      const bbSide = idx % 2 === 0 ? 1 : -1;
      const countryBoard = createCityBillboard(this.textures, cityTheme, idx);
      countryBoard.position.set(bbSide * (TRACK_HALF_WIDTH + 4.4), 0.25, zStart - (isCityCorridor ? 15.5 : 32.5));
      countryBoard.rotation.y = bbSide * -0.36;
      group.add(countryBoard);
    }

    // Lush Multi-Blade Lakeside Reed & Meadow Grass Clumps with per-instance tint variation
    if (biome !== 'city' && !isCityCorridor && biome !== 'kathmandu' && biome !== 'everest' && biome !== 'america' && biome !== 'china') {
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
          biome === 'lake' || biome === 'chitwan' || biome === 'lumbini' || biome === 'india'
            ? TRACK_HALF_WIDTH + 1.15 + (b % 5) * 0.65
            : TRACK_HALF_WIDTH - 0.35 - (b % 5) * 0.65;
        const bx = side * offsetX + (Math.random() - 0.5) * 0.9;
        const bz = zStart - (b / bladeCount) * SEGMENT_LENGTH;
        _v3A.set(bx, biome === 'lake' || biome === 'chitwan' || biome === 'lumbini' ? 0.04 : 0.22, bz);
        _euler.set((Math.random() - 0.5) * 0.18, Math.random() * Math.PI, (Math.random() - 0.5) * 0.18);
        _quat.setFromEuler(_euler);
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

    // Overhead Metro Train Viaduct — signature Main City spectacle (rarely in China/America for skyline depth)
    const showViaduct =
      biome === 'city' ? idx % 2 === 0 : (biome === 'china' || biome === 'america') && idx > 0 && idx % 4 === 2;
    if (showViaduct) {
      const bridgeSpan = (TRACK_HALF_WIDTH + 9) * 2;
      const viaductZ = idx === 0 ? zStart - 37 : zStart - 28;
      const viaduct = createElevatedTrainViaduct(this.textures, bridgeSpan, cityTheme);
      viaduct.position.set(0, 0, viaductZ);
      group.add(viaduct);

      const elTrain = createRealisticTrain(cityTheme, 3, true);
      const dir = idx % 2 === 0 ? 1 : -1;
      const minX = -bridgeSpan * 0.46;
      const maxX = bridgeSpan * 0.46;
      elTrain.position.set(idx === 0 ? -1.5 : dir > 0 ? -4 : 4, 9.88, viaductZ);
      elTrain.rotation.y = dir > 0 ? 0 : Math.PI;
      group.add(elTrain);
      animatedTrains.push({
        mesh: elTrain,
        speed: dir * (7.8 + (idx % 3) * 1.4),
        minX,
        maxX,
      });
    }

    const gatePillars: GatePillarSpec[] = [];
    // Iconic Country Gate & Neon Metro Overpass Arch framed visibly along the perspective corridor
    if (idx === 0 || idx % 2 === 0) {
      const gateWidth = TRACK_HALF_WIDTH * 1.85;
      if (biome === 'city') {
        const portal = createCityGantryPortal(this.textures, gateWidth, 'city');
        portal.position.set(0, 0, idx === 0 ? zStart - 19 : zStart - 10);
        group.add(portal);
      } else {
        const gateZ = idx === 0 ? zStart - 28 : zStart - 10;
        const gate =
          biome === 'china'
            ? createChinaPaifangGate(this.textures, gateWidth)
            : biome === 'america'
            ? createAmericaRouteGate(this.textures, gateWidth)
            : biome === 'india'
            ? createIndiaToranaGate(this.textures, gateWidth)
            : createNepaliGate(this.textures, gateWidth);
        gate.position.set(0, 0, gateZ);
        group.add(gate);
        const pillarHalfX = gateWidth * 0.5;
        if (pillarHalfX < TRACK_HALF_WIDTH + 0.5) {
          gatePillars.push(
            { x: -pillarHalfX, z: gateZ, radius: 0.62, height: 5.6 },
            { x: pillarHalfX, z: gateZ, radius: 0.62, height: 5.6 }
          );
        }
      }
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
      } else if ((biome === 'china' && idx % 2 === 1) || (biome === 'pokhara' && idx % 3 === 0)) {
        // Rideable Pagoda / Nepali rooftop run with boost ramp entry & high-value crystals!
        const rx = (idx % 2 === 0 ? 1 : -1) * (biome === 'china' ? 2.4 : 2.8);
        const houseW = biome === 'china' ? 6.0 : 5.4;
        const houseL = biome === 'china' ? 14.0 : 12.0;
        const roofY = biome === 'china' ? 3.25 : 3.1;
        const houseZ = zCenter - 5;

        const houseMesh =
          biome === 'china'
            ? createChinaPalaceDeck(this.textures, houseW, houseL, roofY)
            : createNepaliHouse(this.textures, houseW, houseL, roofY);
        houseMesh.position.set(rx, 0, houseZ);
        group.add(houseMesh);

        roofs.push({
          id: this.nextEntityId++,
          x: rx,
          y: roofY,
          z: houseZ,
          width: houseW + 0.35,
          length: houseL + 0.35,
        });

        const entryRamp: RampSpec = {
          id: this.nextEntityId++,
          x: rx,
          y: 0,
          z: houseZ + houseL * 0.5 + 4.3,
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
          isBoostPad: Math.random() < 0.32,
        };
        ramps.push(rSpec);
        const rMesh = createBoostRamp(this.textures, rSpec.width, rSpec.length, rSpec.height, rSpec.isBoostPad);
        rMesh.position.set(rSpec.x, 0, rSpec.z);
        group.add(rMesh);

        for (let c = 0; c < 3; c++) {
          this.addCollectible(group, collectibles, 'coin', rx, 2.7 + (c === 1 ? 0.7 : 0), rSpec.z - 6 - c * 2.8);
        }
      }

      // Obstacles (challenging density with safe launch window on segment 0)
      const slotCount = idx === 0 ? 2 : Math.max(2, Math.round(2 + diff.obstacleDensity * 4.2));
      for (let s = 0; s < slotCount; s++) {
        const oz = zStart - (idx === 0 ? 24 : 10) - (s / slotCount) * (SEGMENT_LENGTH - (idx === 0 ? 28 : 13));
        if (hasChasm && chasmZStart !== undefined && chasmZEnd !== undefined && oz < chasmZStart + 3.5 && oz > chasmZEnd - 3.5) {
          continue;
        }

        // Avoid blocking ramp entries or spawning ground traffic inside rideable building footprints
        const blockedByRamp = ramps.some((r) => Math.abs(oz - r.z) < r.length * 0.7 + 2.5);
        const blockedByRoof = roofs.some((rf) => Math.abs(oz - rf.z) < rf.length * 0.5 + 2.2);
        if (blockedByRamp || blockedByRoof) continue;

        let kind: ObstacleKind;
        let ox = (Math.random() - 0.5) * (TRACK_HALF_WIDTH * 1.55);
        let vx = 0;
        let radius = 0.95;
        let height = 1.4;

        if (biome === 'lake' && !isCityCorridor) {
          kind = Math.random() < 0.78 ? 'boulder' : 'fence';
          radius = kind === 'fence' ? 1.48 : 1.02;
          height = 1.3;
        } else if (
          biome === 'city' ||
          isCityCorridor ||
          biome === 'kathmandu' ||
          biome === 'china' ||
          biome === 'america' ||
          biome === 'india'
        ) {
          // Lively city & highway traffic mix tuned per country — calm early, faster & busier deeper in the run
          const hasTrainInSeg = obstacles.some((o) => o.spec.kind === 'train');
          const earlyTrafficFloor = idx < 1 ? 0.12 : 0.34;
          if (Math.random() < Math.min(0.92, diff.movingHazardChance + earlyTrafficFloor)) {
            const vRoll = Math.random();
            const allowGroundTrain = biome === 'city' || isCityCorridor || biome === 'china';
            if (allowGroundTrain && idx >= 2 && !hasTrainInSeg && vRoll < (biome === 'city' ? 0.32 : 0.22)) {
              kind = 'train';
              vx = (Math.random() < 0.5 ? 1 : -1) * (6.2 + Math.random() * 1.8);
              ox = vx > 0 ? -TRACK_HALF_WIDTH + 1.5 : TRACK_HALF_WIDTH - 1.5;
              radius = 1.76;
              height = 2.68;
            } else if (biome === 'india' && vRoll < 0.36) {
              kind = Math.random() < 0.55 ? 'goat' : 'chicken';
              vx = (Math.random() < 0.5 ? 1 : -1) * 3.2;
              radius = kind === 'goat' ? 0.98 : 0.72;
              height = kind === 'goat' ? 1.62 : 1.25;
            } else if (vRoll < (biome === 'america' ? 0.42 : 0.36)) {
              kind = 'bus';
              vx = (Math.random() < 0.5 ? 1 : -1) * (5.3 + Math.random() * 2.2);
              ox = vx > 0 ? -TRACK_HALF_WIDTH + 1.5 : TRACK_HALF_WIDTH - 1.5;
              radius = 1.78;
              height = 2.75;
            } else if (vRoll < 0.72) {
              kind = 'car';
              const parked = Math.random() < 0.14;
              vx = parked ? 0 : (Math.random() < 0.5 ? 1 : -1) * (5.1 + Math.random() * 2.5);
              ox = parked
                ? (Math.random() < 0.5 ? -1 : 1) * (TRACK_HALF_WIDTH * 0.55)
                : vx > 0
                  ? -TRACK_HALF_WIDTH + 1.4
                  : TRACK_HALF_WIDTH - 1.4;
              radius = 1.52;
              height = 1.8;
            } else {
              kind = 'bike';
              vx = (Math.random() < 0.5 ? 1 : -1) * (5.8 + Math.random() * 2.5);
              ox = vx > 0 ? -TRACK_HALF_WIDTH + 1.1 : TRACK_HALF_WIDTH - 1.1;
              radius = 1.06;
              height = 2.08;
            }
          } else {
            kind = Math.random() < 0.52 ? 'fence' : 'car';
            radius = kind === 'car' ? 1.52 : 1.48;
            height = kind === 'car' ? 1.8 : 1.3;
          }
        } else if (biome === 'pokhara' || biome === 'chitwan' || biome === 'lumbini') {
          if (Math.random() < Math.min(0.84, diff.movingHazardChance + (idx < 1 ? 0.1 : 0.28))) {
            const pRoll = Math.random();
            if (pRoll < 0.3) {
              kind = 'chicken';
              vx = (Math.random() < 0.5 ? 1 : -1) * 3.0;
              radius = 0.72;
              height = 1.25;
            } else if (pRoll < 0.56) {
              kind = 'goat';
              vx = (Math.random() < 0.5 ? 1 : -1) * 3.2;
              radius = 0.98;
              height = 1.62;
            } else if (pRoll < 0.78) {
              kind = 'bike';
              vx = (Math.random() < 0.5 ? 1 : -1) * (5.4 + Math.random() * 2.1);
              ox = vx > 0 ? -TRACK_HALF_WIDTH + 1.1 : TRACK_HALF_WIDTH - 1.1;
              radius = 1.06;
              height = 2.08;
            } else {
              kind = 'car';
              vx = (Math.random() < 0.5 ? 1 : -1) * (4.8 + Math.random() * 1.9);
              ox = vx > 0 ? -TRACK_HALF_WIDTH + 1.4 : TRACK_HALF_WIDTH - 1.4;
              radius = 1.52;
              height = 1.8;
            }
          } else {
            const roll = Math.random();
            if (biome === 'pokhara' && roll < 0.45) {
              kind = 'haystack';
              radius = 1.12;
              height = 1.55;
            } else if (roll < 0.75) {
              kind = 'fence';
              radius = 1.48;
              height = 1.3;
            } else {
              kind = 'boulder';
              radius = 1.0;
              height = 1.35;
            }
          }
        } else if (biome === 'mustang' || biome === 'everest') {
          if (Math.random() < Math.min(0.82, diff.movingHazardChance + (idx < 1 ? 0.1 : 0.26))) {
            const mRoll = Math.random();
            if (mRoll < 0.52) {
              kind = 'yak';
              vx = (Math.random() < 0.5 ? 1 : -1) * 3.45;
              radius = 1.32;
              height = 2.02;
            } else if (mRoll < 0.85 || biome === 'everest') {
              kind = 'goat';
              vx = (Math.random() < 0.5 ? 1 : -1) * 3.3;
              radius = 0.98;
              height = 1.62;
            } else {
              kind = 'bike';
              vx = (Math.random() < 0.5 ? 1 : -1) * 5.2;
              ox = vx > 0 ? -TRACK_HALF_WIDTH + 1.1 : TRACK_HALF_WIDTH - 1.1;
              radius = 1.06;
              height = 2.08;
            }
          } else {
            kind = Math.random() < 0.65 ? 'boulder' : 'fence';
            radius = kind === 'fence' ? 1.48 : 1.02;
            height = 1.35;
          }
        } else {
          kind = 'boulder';
          radius = 1.0;
          height = 1.35;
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
        else if (kind === 'goat') obsMesh = createHimalayanGoat(obsSpec.id);
        else if (kind === 'yak') obsMesh = createYak();
        else if (kind === 'car') obsMesh = createCar(obsSpec.id);
        else if (kind === 'bike') obsMesh = createMotorbike(obsSpec.id);
        else if (kind === 'train') {
          obsMesh = createRealisticTrain(cityTheme, 1, false);
          obsMesh.scale.setScalar(1.14);
        }
        else obsMesh = createNepaliBus();

        obsMesh.position.set(ox, 0, oz);
        const isVehicle = kind === 'bus' || kind === 'car' || kind === 'bike' || kind === 'train';
        if (vx !== 0) {
          obsMesh.rotation.y = isVehicle ? (vx > 0 ? 0 : Math.PI) : vx > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else if (isVehicle) {
          obsMesh.rotation.y = ox < 0 ? 0 : Math.PI;
        }
        group.add(obsMesh);

        // Street rail track bed + crossing gate barriers for commuter ground trains
        if (kind === 'train') {
          const ballast = new THREE.Mesh(
            new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 2.2, 0.04, 2.25),
            this.stoneEdgeMat
          );
          ballast.position.set(0, 0.02, oz);
          group.add(ballast);

          [-0.54, 0.54].forEach((rz) => {
            const rail = new THREE.Mesh(
              new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 2.2, 0.07, 0.09),
              this.cableMat
            );
            rail.position.set(0, 0.06, oz + rz);
            group.add(rail);
          });

          [-1, 1].forEach((side) => {
            const gate = createRailCrossingGate();
            gate.position.set(side * (TRACK_HALF_WIDTH + 0.7), 0.1, oz + 1.1);
            gate.rotation.y = side > 0 ? Math.PI : 0;
            group.add(gate);
          });
        }

        // Telegraphed crossing lane stripe for moving buses, cars, motorbikes, and street trains (shared materials & geos)
        let warningMesh: THREE.Mesh | undefined;
        if (isVehicle && vx !== 0) {
          const wKey: 'train' | 'bus' | 'car' | 'bike' =
            kind === 'train' ? 'train' : kind === 'bus' ? 'bus' : kind === 'car' ? 'car' : 'bike';
          warningMesh = new THREE.Mesh(this.warningPlaneGeos[wKey], this.warningMats[wKey]);
          warningMesh.rotation.x = -Math.PI / 2;
          warningMesh.position.set(0, 0.03, oz);
          group.add(warningMesh);
        }

        obstacles.push({ spec: obsSpec, mesh: obsMesh, warningMesh });
      }

      // Rare recovery charm only spawns while the demon is actively chasing right behind!
      const allowHeartInSeg = shouldSpawnHeartPickup(
        idx,
        this.lastHeartSegment,
        this.demonState === 'close' ? 0 : 1,
        1
      );
      if (allowHeartInSeg) {
        this.lastHeartSegment = idx;
      }
      const coinLaneX = (Math.random() - 0.5) * (TRACK_HALF_WIDTH * 1.2);
      const coinCount = biome === 'india' ? 7 : biome === 'lake' ? 5 : 4;
      for (let c = 0; c < coinCount; c++) {
        const cz = zStart - 10 - c * (biome === 'india' ? 3.5 : 4.2);
        if (hasChasm && chasmZStart !== undefined && chasmZEnd !== undefined && cz < chasmZStart && cz > chasmZEnd) {
          continue;
        }
        const kind =
          c === coinCount - 1 && allowHeartInSeg
            ? 'heart'
            : biome === 'india' && (c === 3 || c === 6)
            ? 'crystal'
            : 'coin';
        const coinY = biome === 'china' ? 0.92 + Math.sin((c / coinCount) * Math.PI) * 1.15 : 0.78;
        this.addCollectible(group, collectibles, kind, coinLaneX, coinY, cz);
      }
      // Route 66 / America canyon occasional highway boost pad (kept limited so boosts feel special)
      if (biome === 'america' && !hasChasm && idx % 4 === 0) {
        const speedRamp: RampSpec = {
          id: this.nextEntityId++,
          x: (idx % 8 === 0 ? -1 : 1) * 2.4,
          y: 0,
          z: zStart - 28,
          width: 4.0,
          length: 7.4,
          height: 2.2,
          isBoostPad: true,
        };
        ramps.push(speedRamp);
        const srMesh = createBoostRamp(this.textures, speedRamp.width, speedRamp.length, speedRamp.height, true);
        srMesh.position.set(speedRamp.x, speedRamp.y, speedRamp.z);
        group.add(srMesh);
      }

      // Limited Boost & Utility Equipment: waits until segment 5+, max 1 per segment, >= 5 segments cooldown
      const equipKind = pickNextEquipmentSpawn(idx, this.lastEquipSegment, this.lastEquipKind);
      if (equipKind) {
        this.lastEquipSegment = idx;
        this.lastEquipKind = equipKind;
        const equipX = (idx % 2 === 0 ? -1 : 1) * (1.2 + Math.random() * (TRACK_HALF_WIDTH * 0.42));
        const equipZ = zStart - 22;
        if (
          !hasChasm ||
          chasmZStart === undefined ||
          chasmZEnd === undefined ||
          equipZ > chasmZStart + 2 ||
          equipZ < chasmZEnd - 2
        ) {
          this.addCollectible(group, collectibles, equipKind, equipX, equipKind === 'nitro' ? 0.95 : 1.05, equipZ);
        }
      }

      // High-altitude Sky Coin trails to reward Rocket aerial flights
      if (idx >= 1 && (idx <= 3 || idx % 2 === 1)) {
        const skyX = idx <= 2 ? 0 : (idx % 4 === 1 ? -1.8 : 1.8);
        for (let sc = 0; sc < 5; sc++) {
          const sz = zStart - 18 - sc * 5.2;
          this.addCollectible(group, collectibles, sc === 4 ? 'crystal' : 'coin', skyX, ROCKET_FLIGHT_ALTITUDE, sz);
        }
      }
      // Rare real detailed 3D Diamond at 1000m, 2000m, 3000m... placed in a tricky spot to earn!
      const milestoneDist = getMilestoneInSegment(zStart, zEnd);
      if (milestoneDist !== null) {
        const spot = resolveTrickyDiamondPlacement({
          milestoneDistance: milestoneDist,
          roof: roofs[0] ?? null,
          ramp: ramps[0] ?? null,
          hasChasm,
          chasmCenterZ: hasChasm ? chasmCenter : undefined,
          bridgeX,
        });
        this.addCollectible(group, collectibles, 'diamond', spot.x, spot.y, spot.z, milestoneDist);
      }
    }

    // Ambient River Wildlife: Detailed Fish (Macha) swimming/leaping & White Herons (Bakula) wading/gliding
    if ((biome === 'lake' || biome === 'chitwan' || biome === 'lumbini') && !isCityCorridor) {
      const fishCount = 8;
      for (let f = 0; f < fishCount; f++) {
        const variant = (idx + f) % 3; // 0: Golden Mahseer, 1: Koi, 2: Silver-Teal Trout
        const rig = createRiverFish(variant);
        const side = f % 2 === 0 ? -1 : 1;
        // Keep early hero fish closer to the player sightline so the Pokhara river feels immediately alive
        const laneSpread = f < 2 && idx === 0 ? 2.5 + f * 0.9 : 2.8 + ((f * 1.9 + idx * 0.7) % 5.6);
        const baseX = side * Math.min(TRACK_HALF_WIDTH - 1.6, laneSpread);
        const baseZ = zStart - 5 - (f * (SEGMENT_LENGTH - 10)) / Math.max(1, fishCount - 1);
        const canSurface = shouldFishSurface(idx, f);
        const phase =
          idx === 0 && f === 0
            ? 0.25
            : idx === 0 && f === 3
            ? 1.7
            : idx === 0 && f === 6
            ? 3.1
            : f * 1.15 + idx * 0.7;
        const leapPeriod =
          idx === 0 && f === 0
            ? 3.8
            : idx === 0 && f === 3
            ? 4.8
            : idx === 0 && f === 6
            ? 5.6
            : 4.8 + (f % 4) * 1.15;
        const scale = 1.62 + ((idx + f) % 3) * 0.25;
        rig.group.scale.setScalar(scale);
        rig.group.position.set(baseX, canSurface ? -0.78 : -0.45, baseZ);
        rig.group.visible = false;
        group.add(rig.group);

        // Detach ripple ring directly onto the flat segment group so it never tilts during leaps
        rig.group.remove(rig.ripple);
        rig.ripple.scale.setScalar(scale);
        rig.ripple.position.set(baseX, 0.045, baseZ);
        group.add(rig.ripple);

        animatedFish.push({
          group: rig.group,
          tailPivot: rig.tailPivot,
          ripple: rig.ripple,
          baseX,
          baseZ,
          phase,
          speed: 0.95 + (f % 3) * 0.22,
          ampX: 0.95 + (f % 2) * 0.65,
          leapPeriod,
          canSurface,
          collidable: false,
          scale,
        });
      }

      // 2 Wading Birds along shallow river margins (Snow-white Egret + alternate Black-necked Crane)
      for (let h = 0; h < 2; h++) {
        const side = h === 0 ? -1 : 1;
        const speciesVariant = (idx + h) % 3 === 2 ? 1 : 0;
        const rig = createHeronBird(false, speciesVariant);
        const hx = side * (TRACK_HALF_WIDTH - (h === 0 ? 2.1 : 1.75));
        const hz = zStart - (idx === 0 ? 11 + h * 15 : 13 + h * 19);
        rig.group.scale.setScalar(1.30 + (h % 2) * 0.14);
        rig.group.position.set(hx, 0.02, hz);
        // Beak is oriented along +Z, so turn inward toward the river center
        rig.group.rotation.y = side < 0 ? Math.PI / 2 - 0.15 : -Math.PI / 2 + 0.15;
        group.add(rig.group);
        animatedHerons.push({
          group: rig.group,
          neckPivot: rig.neckPivot,
          leftWingPivot: rig.leftWingPivot,
          rightWingPivot: rig.rightWingPivot,
          leftWristPivot: rig.leftWristPivot,
          rightWristPivot: rig.rightWristPivot,
          flying: false,
          baseX: hx,
          baseY: 0.02,
          baseZ: hz,
          phase: h * 2.1 + idx * 0.9,
          speed: 0.7 + h * 0.15,
          dir: side < 0 ? 1 : -1,
        });
      }

      // 2 Gracefully Soaring Himalayan Birds (Egret, Black-necked Crane, and iridescent Danphe Monal!)
      for (let fh = 0; fh < 2; fh++) {
        const speciesVariant = (idx + fh) % 3;
        const rig = createHeronBird(true, speciesVariant);
        const dir = (idx + fh) % 2 === 0 ? 1 : -1;
        const baseY = 4.6 + fh * 1.65 + (idx % 2) * 0.45;
        const baseZ = zStart - (idx === 0 ? 17 + fh * 14 : 10 + fh * 22);
        const baseX = dir > 0 ? -4.2 + fh * 5.2 : 4.2 - fh * 5.2;
        rig.group.scale.setScalar(1.24);
        rig.group.position.set(baseX, baseY, baseZ);
        rig.group.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        group.add(rig.group);
        animatedHerons.push({
          group: rig.group,
          neckPivot: rig.neckPivot,
          leftWingPivot: rig.leftWingPivot,
          rightWingPivot: rig.rightWingPivot,
          leftWristPivot: rig.leftWristPivot,
          rightWristPivot: rig.rightWristPivot,
          flying: true,
          baseX,
          baseY,
          baseZ,
          phase: fh * 1.7 + idx * 1.3,
          speed: 2.8 + fh * 0.65,
          dir,
        });
      }

      // Distance-progressive Himalayan river animals (unlocked as player covers more meters!)
      const segDistM = Math.max(0, -zStart);
      const unlocked = new Set(getRiverWildlifeKindsForDistance(segDistM));

      // 120m+: Green River Turtles (Kachhuwa) paddling gracefully along river sides
      if (unlocked.has('turtle')) {
        const turtleCount = 3;
        for (let t = 0; t < turtleCount; t++) {
          const rig = createRiverTurtle();
          const side = (idx + t) % 2 === 0 ? -1 : 1;
          const baseX = side * Math.min(TRACK_HALF_WIDTH - 2.1, 2.7 + ((t * 1.85 + idx * 0.6) % 3.9));
          const baseZ = zStart - 7 - (t * (SEGMENT_LENGTH - 14)) / Math.max(1, turtleCount - 1);
          const scale = 1.35 + (t % 2) * 0.16;
          rig.group.scale.setScalar(scale);
          rig.group.position.set(baseX, 0.08, baseZ);
          group.add(rig.group);
          rig.group.remove(rig.ripple);
          rig.ripple.position.set(baseX, 0.035, baseZ);
          group.add(rig.ripple);
          animatedWaterAnimals.push({
            kind: 'turtle',
            group: rig.group,
            ripple: rig.ripple,
            flippers: rig.flippers,
            headPivot: rig.headPivot,
            baseX,
            baseY: 0.08,
            baseZ,
            phase: t * 1.8 + idx * 0.7,
            speed: 0.42 + (t % 2) * 0.12,
            ampX: 0.85,
            leapPeriod: 0,
            scale,
          });
        }
      }

      // 250m+: Spotted River Frogs (Bhyaguto) hopping on floating lotus lily pads
      if (unlocked.has('frog')) {
        const frogCount = 3;
        for (let fr = 0; fr < frogCount; fr++) {
          const rig = createRiverFrog();
          const side = (idx + fr) % 2 === 0 ? 1 : -1;
          const baseX = side * (TRACK_HALF_WIDTH - (1.75 + (fr % 2) * 0.95));
          const baseZ = zStart - 9 - fr * 13.5;
          const scale = 1.48;
          rig.group.scale.setScalar(scale);
          rig.group.position.set(baseX, 0.02, baseZ);
          rig.group.rotation.y = side < 0 ? Math.PI * 0.45 : -Math.PI * 0.45;
          group.add(rig.group);
          rig.group.remove(rig.ripple);
          rig.ripple.position.set(baseX, 0.028, baseZ);
          group.add(rig.ripple);
          animatedWaterAnimals.push({
            kind: 'frog',
            group: rig.group,
            ripple: rig.ripple,
            bodyGroup: rig.bodyGroup,
            baseX,
            baseY: 0.02,
            baseZ,
            phase: fr * 2.1 + idx * 1.1,
            speed: 0.8,
            ampX: 0.12,
            leapPeriod: 3.1 + (fr % 3) * 0.85,
            scale,
          });
        }
      }

      // 420m+: Playful River Otters (Oot) weaving & bobbing along mid-outer water
      if (unlocked.has('otter')) {
        const otterCount = 2;
        for (let ot = 0; ot < otterCount; ot++) {
          const rig = createRiverOtter();
          const side = ot === 0 ? -1 : 1;
          const baseX = side * (2.6 + (ot + idx) % 2 * 1.8);
          const baseZ = zStart - 12 - ot * 20;
          const scale = 1.42;
          rig.group.scale.setScalar(scale);
          rig.group.position.set(baseX, 0.12, baseZ);
          group.add(rig.group);
          rig.group.remove(rig.ripple);
          rig.ripple.position.set(baseX, 0.035, baseZ);
          group.add(rig.ripple);
          animatedWaterAnimals.push({
            kind: 'otter',
            group: rig.group,
            ripple: rig.ripple,
            tailPivot: rig.tailPivot,
            frontLeftPivot: rig.frontLeftPivot,
            frontRightPivot: rig.frontRightPivot,
            baseX,
            baseY: 0.12,
            baseZ,
            phase: ot * 2.4 + idx * 0.85,
            speed: 0.92 + ot * 0.16,
            ampX: 1.15,
            leapPeriod: 0,
            scale,
          });
        }
      }

      // 650m+: Graceful Himalayan Freshwater Dolphins (Shish) breaching high out of the river
      if (unlocked.has('dolphin')) {
        const dolphinCount = 2;
        for (let d = 0; d < dolphinCount; d++) {
          const rig = createRiverDolphin();
          const side = (idx + d) % 2 === 0 ? -1 : 1;
          const baseX = side * (3.1 + (d % 2) * 1.5);
          const baseZ = zStart - 14 - d * 19;
          const scale = 1.52;
          rig.group.scale.setScalar(scale);
          rig.group.position.set(baseX, 0.14, baseZ);
          group.add(rig.group);
          rig.group.remove(rig.ripple);
          rig.ripple.position.set(baseX, 0.04, baseZ);
          group.add(rig.ripple);
          animatedWaterAnimals.push({
            kind: 'dolphin',
            group: rig.group,
            ripple: rig.ripple,
            tailPivot: rig.tailPivot,
            baseX,
            baseY: 0.14,
            baseZ,
            phase: d * 1.9 + idx * 1.2,
            speed: 0.78 + d * 0.12,
            ampX: 1.35,
            leapPeriod: 3.7 + d * 0.85,
            scale,
          });
        }
      }

      // 900m+: Majestic Gharials (Ghadial) gliding peacefully along outer shallow banks
      if (unlocked.has('gharial')) {
        const gharialCount = 2;
        for (let g = 0; g < gharialCount; g++) {
          const rig = createRiverGharial();
          const side = g === 0 ? -1 : 1;
          const baseX = side * (TRACK_HALF_WIDTH - 2.35);
          const baseZ = zStart - 15 - g * 18;
          const scale = 1.28;
          rig.group.scale.setScalar(scale);
          rig.group.position.set(baseX, 0.04, baseZ);
          group.add(rig.group);
          rig.group.remove(rig.ripple);
          rig.ripple.position.set(baseX, 0.032, baseZ);
          group.add(rig.ripple);
          animatedWaterAnimals.push({
            kind: 'gharial',
            group: rig.group,
            ripple: rig.ripple,
            tailPivot: rig.tailPivot,
            headPivot: rig.headPivot,
            baseX,
            baseY: 0.04,
            baseZ,
            phase: g * 2.5 + idx * 0.9,
            speed: 0.28 + g * 0.05,
            ampX: 0.36,
            leapPeriod: 0,
            scale,
          });
        }
      }
    }

    // Freeze world matrices for all static scenery inside the segment while keeping animated rigs dynamic
    const dynamicRoots = new Set<THREE.Object3D>();
    for (let i = 0; i < animatedTrains.length; i++) dynamicRoots.add(animatedTrains[i].mesh);
    for (let i = 0; i < animatedFish.length; i++) {
      dynamicRoots.add(animatedFish[i].group);
      dynamicRoots.add(animatedFish[i].ripple);
    }
    for (let i = 0; i < animatedHerons.length; i++) dynamicRoots.add(animatedHerons[i].group);
    for (let i = 0; i < animatedWaterAnimals.length; i++) {
      dynamicRoots.add(animatedWaterAnimals[i].group);
      dynamicRoots.add(animatedWaterAnimals[i].ripple);
    }
    for (let i = 0; i < collectibles.length; i++) dynamicRoots.add(collectibles[i].mesh);
    for (let i = 0; i < obstacles.length; i++) {
      if (obstacles[i].spec.vx !== 0) dynamicRoots.add(obstacles[i].mesh);
    }
    for (let i = 0; i < progressiveLodNodes.length; i++) {
      dynamicRoots.add(progressiveLodNodes[i].far2dMesh);
      dynamicRoots.add(progressiveLodNodes[i].mid25dMesh);
    }
    group.updateMatrixWorld(true);
    const freezeStaticSubtree = (obj: THREE.Object3D): void => {
      if (dynamicRoots.has(obj)) return;
      if (obj !== group) {
        obj.matrixAutoUpdate = false;
      }
      const children = obj.children;
      for (let i = 0; i < children.length; i++) {
        freezeStaticSubtree(children[i]);
      }
    };
    freezeStaticSubtree(group);

    this.scene.add(group);
    this.builtSegments.push({
      spec,
      group,
      ramps,
      roofs,
      gatePillars,
      obstacles,
      collectibles,
      animatedTrains,
      animatedFish,
      animatedHerons,
      animatedWaterAnimals,
      progressiveLodNodes,
    });
  }

  private addCollectible(
    group: THREE.Group,
    list: BuiltSegment['collectibles'],
    kind: CollectibleSpec['kind'],
    x: number,
    y: number,
    z: number,
    milestoneDistance?: number
  ): void {
    const spec: CollectibleSpec = {
      id: this.nextEntityId++,
      kind,
      x,
      y,
      z,
      radius:
        kind === 'diamond'
          ? 0.96
          : kind === 'rocket' ||
            kind === 'nitro' ||
            kind === 'magnet' ||
            kind === 'shield' ||
            kind === 'wings' ||
            kind === 'lightning'
          ? 0.85
          : 0.55,
      collected: false,
      milestoneDistance,
    };
    const mesh =
      kind === 'coin'
        ? createCoin(this.textures)
        : kind === 'diamond'
        ? createDiamondPickup()
        : kind === 'heart'
        ? createHeartPickup()
        : kind === 'rocket'
        ? createRocketPickup()
        : kind === 'nitro'
        ? createNitroPickup()
        : kind === 'magnet'
        ? createMagnetPickup()
        : kind === 'shield'
        ? createShieldPickup()
        : kind === 'wings'
        ? createWingsPickup()
        : kind === 'lightning'
        ? createLightningPickup()
        : createCrystalPickup();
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
      slot.gravity = 18;
      slot.grow = 0;
      slot.color.setHex(hexColor);
    }
  }

  private spawnRocketParticle(
    x: number,
    y: number,
    z: number,
    hexColor: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxLife: number,
    gravity: number,
    grow: number
  ): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.scale = scale;
    slot.gravity = gravity;
    slot.grow = grow;
    slot.color.setHex(hexColor);
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    let matrixDirty = false;
    let colorDirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        matrixDirty = true;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.life / p.maxLife;
      const fade = 1 - t;
      const s = p.scale * (1 + p.grow * t) * fade;
      _v3A.set(p.x, p.y, p.z);
      _quat.identity();
      _scaleV.set(s, s, s);
      _mat4.compose(_v3A, _quat, _scaleV);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
      matrixDirty = true;
      colorDirty = true;
    }
    if (matrixDirty || this.particleHadActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (colorDirty && this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
    this.particleHadActive = anyActive;
  }

  private updateWeatherSystem(dt: number): void {
    const w = this.weather;
    const blend = Math.min(1, 1 - Math.exp(-3.4 * dt));

    // 1. Country Atmosphere + Weather Sky Shader, Fog & Color-Graded Lighting Transitions
    const bp = getBiomeGameplayProfile(this.currentBiome);
    if (w === 'rainy') {
      _cTopTarget.setHex(bp.skyTopHex).lerp(_cMidTarget.setHex(0x10253a), 0.72);
      _cMidTarget.setHex(bp.skyMidHex).lerp(_cFogTarget.setHex(0x35576f), 0.72);
      _cHorTarget.setHex(bp.skyHorizonHex).lerp(_cSunTarget.setHex(0x6f8b9e), 0.72);
      _cFogTarget.setHex(bp.fogHex).lerp(_cHemiSkyTarget.setHex(0x688396), 0.74);
      _cSunTarget.setHex(0xb8d4f0);
      _cHemiSkyTarget.setHex(0x7ca2be);
      _cHemiGroundTarget.setHex(bp.hemiGroundHex).lerp(_cCloudTarget.setHex(0xffffff), 0.18);
      _cCloudTarget.setHex(0x8ba2b8);
    } else if (w === 'windy') {
      _cTopTarget.setHex(bp.skyTopHex).lerp(_cMidTarget.setHex(0x164478), 0.35);
      _cMidTarget.setHex(bp.skyMidHex).lerp(_cFogTarget.setHex(0x6da3cf), 0.32);
      _cHorTarget.setHex(bp.skyHorizonHex).lerp(_cSunTarget.setHex(0xe2eef7), 0.28);
      _cFogTarget.setHex(bp.fogHex).lerp(_cHemiSkyTarget.setHex(0xc8dce9), 0.3);
      _cSunTarget.setHex(bp.sunHex).lerp(_cCloudTarget.setHex(0xfff4e0), 0.35);
      _cHemiSkyTarget.setHex(0xb8dcfa);
      _cHemiGroundTarget.setHex(bp.hemiGroundHex).lerp(_cCloudTarget.setHex(0xffffff), 0.24);
      _cCloudTarget.setHex(0xebf2f9);
    } else {
      _cTopTarget.setHex(bp.skyTopHex);
      _cMidTarget.setHex(bp.skyMidHex);
      _cHorTarget.setHex(bp.skyHorizonHex);
      _cFogTarget.setHex(bp.fogHex);
      _cSunTarget.setHex(bp.sunHex);
      _cHemiSkyTarget.setHex(0x9ad8ff).lerp(_cCloudTarget.setHex(bp.skyHorizonHex), 0.25);
      _cHemiGroundTarget.setHex(bp.hemiGroundHex).lerp(_cCloudTarget.setHex(0xffffff), 0.24);
      _cCloudTarget.setHex(0xfff9ee);
    }

    this.skyMat.uniforms.topColor.value.lerp(_cTopTarget, blend);
    this.skyMat.uniforms.midColor.value.lerp(_cMidTarget, blend);
    this.skyMat.uniforms.horizonColor.value.lerp(_cHorTarget, blend);
    this.skyMat.uniforms.uCloudColor.value.lerp(_cCloudTarget, blend);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_cFogTarget, blend);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.lerp(_cFogTarget, blend);
      const targetNear = w === 'rainy' ? 60 : w === 'windy' ? 115 : 165;
      const targetFar = w === 'rainy' ? 240 : w === 'windy' ? 340 : 460;
      this.scene.fog.near = THREE.MathUtils.lerp(this.scene.fog.near, targetNear, blend);
      this.scene.fog.far = THREE.MathUtils.lerp(this.scene.fog.far, targetFar, blend);
    }

    this.dirLight.color.lerp(_cSunTarget, blend);
    this.dirLight.intensity = THREE.MathUtils.lerp(
      this.dirLight.intensity,
      w === 'rainy' ? 1.85 : w === 'windy' ? 2.35 : 2.85,
      blend
    );
    this.hemiLight.color.lerp(_cHemiSkyTarget, blend);
    this.hemiLight.groundColor.lerp(_cHemiGroundTarget, blend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      this.hemiLight.intensity,
      w === 'rainy' ? 1.1 : w === 'windy' ? 1.08 : 1.05,
      blend
    );
    const weatherExposureScale = w === 'rainy' ? 1.02 : w === 'windy' ? 1.07 : 1.1;
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
      this.renderer.toneMappingExposure,
      this.settings.brightness * weatherExposureScale,
      blend
    );
    const gradeFilter =
      w === 'rainy'
        ? 'saturate(1.22) contrast(1.06) brightness(1.05)'
        : w === 'windy'
        ? 'saturate(1.26) contrast(1.05) brightness(1.05)'
        : 'saturate(1.32) contrast(1.06) brightness(1.06)';
    if (this.renderer.domElement.style.filter !== gradeFilter) {
      this.renderer.domElement.style.filter = gradeFilter;
    }

    const cloudTarget = w === 'rainy' ? 0.92 : w === 'windy' ? 0.56 : 0.24;
    const cloudSpeedTarget = w === 'rainy' ? 2.4 : w === 'windy' ? 4.4 : 1.0;
    const sunIntTarget = w === 'rainy' ? 0.08 : w === 'windy' ? 0.68 : 1.0;
    this.skyMat.uniforms.uCloudCover.value = THREE.MathUtils.lerp(
      this.skyMat.uniforms.uCloudCover.value,
      cloudTarget,
      blend
    );
    this.skyMat.uniforms.uCloudSpeed.value = THREE.MathUtils.lerp(
      this.skyMat.uniforms.uCloudSpeed.value,
      cloudSpeedTarget,
      blend
    );
    this.skyMat.uniforms.uSunIntensity.value = THREE.MathUtils.lerp(
      this.skyMat.uniforms.uSunIntensity.value,
      sunIntTarget,
      blend
    );

    // Subtle rain-slick sheen on cobblestone & cliffs
    this.kathmanduGroundMat.roughness = THREE.MathUtils.lerp(
      this.kathmanduGroundMat.roughness,
      w === 'rainy' ? 0.09 : 0.22,
      blend
    );
    this.stoneEdgeMat.roughness = THREE.MathUtils.lerp(
      this.stoneEdgeMat.roughness,
      w === 'rainy' ? 0.44 : 0.88,
      blend
    );

    this.weatherMat.opacity = w === 'rainy' ? 0.66 : w === 'windy' ? 0.62 : 0.56;

    // 2. 3D Instanced Weather Particles around Player Corridor
    const minX = this.px - 17;
    const maxX = this.px + 17;
    const minZ = this.pz - 46;
    const maxZ = this.pz + 8;
    const activeWeatherCount =
      this.settings.graphicsQuality === 'performance'
        ? Math.floor(WEATHER_POOL_SIZE * 0.45)
        : this.settings.graphicsQuality === 'balanced'
        ? Math.floor(WEATHER_POOL_SIZE * 0.72)
        : WEATHER_POOL_SIZE;

    for (let i = 0; i < WEATHER_POOL_SIZE; i++) {
      if (i >= activeWeatherCount) {
        _mat4.makeScale(0, 0, 0);
        this.weatherMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const s = this.weatherSlots[i];
      if (w === 'rainy') {
        s.vx = -2.4 - (i % 3) * 0.4;
        s.vy = -25 - (i % 5) * 1.8;
        s.vz = 1.6;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y < 0.06) {
          if (Math.random() < 0.045 && Math.abs(s.x - this.px) < 10) {
            this.spawnBurst(s.x, 0.08, s.z, 1, 0xdbeafe, 2.1);
          }
          s.y = 14 + Math.random() * 3;
          s.x = minX + Math.random() * 34;
          s.z = minZ + Math.random() * 54;
        }
        _v3A.set(s.x, s.y, s.z);
        _euler.set(0.06, 0, -0.11);
        _quat.setFromEuler(_euler);
        _scaleV.set(0.036, 1.05, 0.036);
        _colorTmp.setHex(i % 2 === 0 ? 0xe0f2fe : 0xbae6fd);
      } else if (w === 'windy') {
        const gustWave = 1 + 0.35 * Math.sin(this.elapsedTime * 1.6 + s.phase);
        s.vx = (-15.5 - (i % 6) * 1.4) * gustWave;
        s.vy = -1.2 + Math.sin(this.elapsedTime * 4 + s.phase) * 0.85;
        s.vz = 2.4;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;

        if (s.x < minX || s.y < 0.1 || s.z > maxZ) {
          s.x = maxX - Math.random() * 2.5;
          s.y = 0.6 + Math.random() * 11;
          s.z = minZ + Math.random() * 52;
        }
        _v3A.set(s.x, s.y, s.z);
        if (s.isLeaf) {
          _euler.set(this.elapsedTime * 5 + s.phase, this.elapsedTime * 4, s.phase);
          _quat.setFromEuler(_euler);
          _scaleV.set(0.24, 0.055, 0.15);
          _colorTmp.setHex(i % 8 === 0 ? 0xf59e0b : 0x84cc16);
        } else {
          _euler.set(0, 0, 0.08);
          _quat.setFromEuler(_euler);
          _scaleV.set(0.85, 0.032, 0.032);
          _colorTmp.setHex(0xf1f5f9);
        }
      } else {
        // Sunny warm drifting golden motes & petals
        s.vx = Math.sin(this.elapsedTime * 1.2 + s.phase) * 0.65;
        s.vy = 0.42 + Math.cos(this.elapsedTime * 1.6 + s.phase) * 0.25;
        s.vz = 0.35;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y > 13.5 || s.z > maxZ) {
          s.y = 0.3 + Math.random() * 4;
          s.x = minX + Math.random() * 34;
          s.z = minZ + Math.random() * 52;
        }
        if (s.x < minX) s.x = maxX;
        if (s.x > maxX) s.x = minX;
        const sparkle = 0.07 + 0.04 * Math.sin(this.elapsedTime * 3.5 + s.phase);
        _v3A.set(s.x, s.y, s.z);
        _euler.set(s.phase, this.elapsedTime + s.phase, 0);
        _quat.setFromEuler(_euler);
        _scaleV.set(sparkle, sparkle, sparkle);
        _colorTmp.setHex(i % 3 === 0 ? 0xfef08a : 0xffffff);
      }

      if (s.z < minZ || s.z > maxZ) {
        s.z = minZ + Math.random() * 52;
      }

      _mat4.compose(_v3A, _quat, _scaleV);
      this.weatherMesh.setMatrixAt(i, _mat4);
      if (this.lastWeatherColorMode !== w || this.lastWeatherActiveCount !== activeWeatherCount) {
        this.weatherMesh.setColorAt(i, _colorTmp);
      }
    }

    this.weatherMesh.instanceMatrix.needsUpdate = true;
    if (
      (this.lastWeatherColorMode !== w || this.lastWeatherActiveCount !== activeWeatherCount) &&
      this.weatherMesh.instanceColor
    ) {
      this.weatherMesh.instanceColor.needsUpdate = true;
      this.lastWeatherColorMode = w;
      this.lastWeatherActiveCount = activeWeatherCount;
    }
  }

  private updateTrailGeometry(): void {
    const isWater = this.lastSurface === 'water';
    const baseHalf = isWater ? 0.44 : 0.36;
    const t = this.elapsedTime;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const frac = i / (TRAIL_POINTS - 1);
      const taper = 1 - frac;
      // Expanding frothy V-wake on water instead of a flat white stripe!
      const wave = isWater ? Math.sin(t * 9.5 - i * 0.85) * 0.06 * frac : 0;
      const w = isWater
        ? baseHalf * (0.68 + frac * 1.15) + wave
        : baseHalf * (0.28 + 0.72 * taper);
      const x = this.trailHistoryX[i];
      const y = this.trailHistoryY[i] + 0.01;
      const z = this.trailHistoryZ[i];
      const idx = i * 6;
      this.trailPositions[idx] = x - w;
      this.trailPositions[idx + 1] = y;
      this.trailPositions[idx + 2] = z;

      this.trailPositions[idx + 3] = x + w;
      this.trailPositions[idx + 4] = y;
      this.trailPositions[idx + 5] = z;
    }
    this.trailGeo.attributes.position.needsUpdate = true;

    if (isWater) {
      this.trailHistoryColor.setHex(0xcffafe);
      this.trailMat.opacity = 0.48;
    } else if (this.lastSurface === 'grass') {
      this.trailHistoryColor.setHex(0x7c4a1d);
      this.trailMat.opacity = 0.68;
    } else if (this.lastSurface === 'stone') {
      this.trailHistoryColor.setHex(0x93c5fd);
      this.trailMat.opacity = 0.50;
    } else {
      this.trailHistoryColor.setHex(0xd6d3d1);
      this.trailMat.opacity = 0.32;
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
    if (this.isGlLost()) {
      this.frameId = window.setTimeout(cb, 120);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync && !this.isGlLost()) gl.deleteSync(sync);
        return;
      }
      if (this.isGlLost()) {
        this.frameId = window.setTimeout(cb, 120);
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

    // Skip rendering when tab is hidden, context is lost, on static Title cover art, or while paused
    if (document.hidden || this.isGlLost() || this.gameState === 'title' || this.gameState === 'paused') {
      this.scheduleNextFrame();
      return;
    }

    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    if (this.gameState === 'playing') {
      this.updatePlaying(dt);
    } else if (this.gameState === 'gameover') {
      this.updateParticles(dt);
    }

    this.safeRender();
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
    for (let i = 0; i < this.waterShaderRefs.length; i++) {
      this.waterShaderRefs[i].uniforms.uTime.value = this.elapsedTime;
    }

    if (Math.random() < dt * 4.5) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const sx = side * (0.9 + Math.random() * 1.9);
      const sy = 0.55 + Math.random() * 1.4;
      const sz = -0.6 - Math.random() * 3.5;
      const hex = Math.random() < 0.5 ? 0xfde047 : 0xf9a8d4;
      this.spawnBurst(sx, sy, sz, 1, hex, 1.4);
    }
    for (let i = 0; i < this.builtSegments.length; i++) {
      const trains = this.builtSegments[i].animatedTrains;
      for (let t = 0; t < trains.length; t++) {
        const tr = trains[t];
        tr.mesh.position.x += tr.speed * dt;
        if (tr.speed > 0 && tr.mesh.position.x > tr.maxX) tr.mesh.position.x = tr.minX;
        else if (tr.speed < 0 && tr.mesh.position.x < tr.minX) tr.mesh.position.x = tr.maxX;
      }
    }

    this.updateRiverWildlife(dt);
    this.updateWeatherSystem(dt);
    this.updateParticles(dt);
  }

  private updateRiverWildlife(dt: number): void {
    const now = this.elapsedTime;
    const minFlightX = -(TRACK_HALF_WIDTH + 9);
    const maxFlightX = TRACK_HALF_WIDTH + 9;

    for (let i = 0; i < this.builtSegments.length; i++) {
      const bs = this.builtSegments[i];
      // Skip JS animation & matrix updates for wildlife behind the camera or far past visible detail range
      if (bs.spec.zEnd > this.pz + 12 || bs.spec.zStart < this.pz - 190) continue;

      for (let f = 0; f < bs.animatedFish.length; f++) {
        const fish = bs.animatedFish[f];
        const t = now * fish.speed + fish.phase;
        const swimX = fish.baseX + Math.sin(t) * fish.ampX;
        const swimZ = fish.baseZ + Math.cos(t * 0.65) * 0.9;
        const vx = Math.cos(t) * fish.ampX * fish.speed;
        const vz = -Math.sin(t * 0.65) * 0.9 * 0.65 * fish.speed;

        fish.group.position.x = swimX;
        fish.group.position.z = swimZ;
        fish.group.rotation.y = Math.atan2(vx, vz);
        fish.tailPivot.rotation.y = Math.sin(now * 10.5 + fish.phase) * 0.44;

        // Only a subset of fish dive up out of the river and back down; others stay inside the water
        const state = computeFishMotionState({
          canSurface: fish.canSurface,
          now,
          phase: fish.phase,
          leapPeriod: fish.leapPeriod,
        });
        fish.group.position.y = state.y;
        fish.group.rotation.x = state.pitchX;
        fish.group.visible = state.visible;
        fish.collidable = state.collidable;

        const mat = fish.ripple.material as THREE.MeshBasicMaterial;
        fish.ripple.position.x = swimX;
        fish.ripple.position.z = swimZ;
        fish.ripple.visible = state.rippleVisible;
        if (state.rippleVisible) {
          fish.ripple.scale.setScalar(fish.scale * state.rippleScaleMul);
          mat.opacity = state.rippleOpacity;
        }
      }

      for (let h = 0; h < bs.animatedHerons.length; h++) {
        const heron = bs.animatedHerons[h];
        if (heron.flying) {
          heron.group.position.x += heron.dir * heron.speed * dt;
          if (heron.dir > 0 && heron.group.position.x > maxFlightX) {
            heron.group.position.x = minFlightX;
          } else if (heron.dir < 0 && heron.group.position.x < minFlightX) {
            heron.group.position.x = maxFlightX;
          }
          const flap = Math.sin(now * 4.3 + heron.phase);
          const wristWave = Math.sin(now * 4.3 + heron.phase - 0.85);
          heron.group.position.y = heron.baseY + Math.sin(now * 2.15 + heron.phase) * 0.34;
          heron.group.rotation.z = heron.dir * Math.sin(now * 2.15 + heron.phase) * 0.06;
          heron.leftWingPivot.rotation.z = flap * 0.44;
          heron.rightWingPivot.rotation.z = -flap * 0.44;
          heron.leftWristPivot.rotation.z = wristWave * 0.34;
          heron.rightWristPivot.rotation.z = -wristWave * 0.34;
          heron.neckPivot.rotation.x = Math.sin(now * 1.7 + heron.phase) * 0.05;
        } else {
          // Wading bird peers gently down at passing fish with occasional strike dip
          const dipCycle = (now + heron.phase) % 5.2;
          const dip = dipCycle < 0.7 ? Math.sin((dipCycle / 0.7) * Math.PI) * 0.42 : 0;
          heron.neckPivot.rotation.x = Math.sin(now * 1.3 + heron.phase) * 0.08 + dip;
          heron.neckPivot.rotation.y = Math.sin(now * 0.65 + heron.phase) * 0.22;
        }
      }

      for (let w = 0; w < bs.animatedWaterAnimals.length; w++) {
        const wa = bs.animatedWaterAnimals[w];
        const t = now * wa.speed + wa.phase;
        const rMat = wa.ripple.material as THREE.MeshBasicMaterial;

        if (wa.kind === 'turtle') {
          const sx = wa.baseX + Math.sin(t) * wa.ampX;
          const sz = wa.baseZ + Math.cos(t * 0.55) * 1.15;
          const vx = Math.cos(t) * wa.ampX * wa.speed;
          const vz = -Math.sin(t * 0.55) * 1.15 * 0.55 * wa.speed;
          wa.group.position.set(sx, wa.baseY + Math.sin(t * 1.6) * 0.02, sz);
          wa.group.rotation.y = Math.atan2(vx, vz);
          if (wa.flippers) {
            const stroke = Math.sin(now * 4.4 + wa.phase) * 0.42;
            wa.flippers[0].rotation.y = stroke;
            wa.flippers[1].rotation.y = -stroke;
            wa.flippers[2].rotation.y = -stroke * 0.65;
            wa.flippers[3].rotation.y = stroke * 0.65;
          }
          if (wa.headPivot) {
            wa.headPivot.rotation.y = Math.sin(now * 1.8 + wa.phase) * 0.14;
          }
          wa.ripple.position.set(sx, 0.032, sz);
          const pulse = (t * 0.55) % 1.0;
          wa.ripple.scale.set(wa.scale * (1.2 + pulse * 0.65), 1, wa.scale * (1.35 + pulse * 0.72));
          rMat.opacity = 0.45 * (1.0 - pulse);
        } else if (wa.kind === 'frog') {
          const driftX = wa.baseX + Math.sin(t * 0.65) * wa.ampX;
          const driftZ = wa.baseZ + Math.cos(t * 0.5) * wa.ampX;
          wa.group.position.set(driftX, wa.baseY + Math.sin(now * 1.9 + wa.phase) * 0.015, driftZ);
          if (wa.bodyGroup) {
            const cycle = (now + wa.phase * 1.1) % wa.leapPeriod;
            const hopDur = 0.52;
            if (cycle < hopDur) {
              const arc = cycle / hopDur;
              wa.bodyGroup.position.y = 0.14 + Math.sin(arc * Math.PI) * 0.68;
              wa.bodyGroup.rotation.x = -Math.cos(arc * Math.PI) * 0.36;
              wa.bodyGroup.position.z = 0.04 + Math.sin(arc * Math.PI) * 0.16;
            } else {
              wa.bodyGroup.position.y = 0.14;
              wa.bodyGroup.rotation.x = 0;
              wa.bodyGroup.position.z = 0.04;
            }
          }
          wa.ripple.position.set(driftX, 0.025, driftZ);
          const pulse = ((now + wa.phase) * 0.45) % 1.0;
          wa.ripple.scale.setScalar(wa.scale * (1.08 + pulse * 0.55));
          rMat.opacity = 0.38 * (1.0 - pulse);
        } else if (wa.kind === 'otter') {
          const sx = wa.baseX + Math.sin(t) * wa.ampX;
          const sz = wa.baseZ + Math.cos(t * 0.65) * 1.5;
          const vx = Math.cos(t) * wa.ampX * wa.speed;
          const vz = -Math.sin(t * 0.65) * 1.5 * 0.65 * wa.speed;
          wa.group.position.set(sx, wa.baseY + Math.sin(now * 3.8 + wa.phase) * 0.065, sz);
          wa.group.rotation.y = Math.atan2(vx, vz);
          wa.group.rotation.x = Math.sin(now * 3.8 + wa.phase) * 0.08;
          if (wa.tailPivot) {
            wa.tailPivot.rotation.y = Math.sin(now * 7.6 + wa.phase) * 0.36;
          }
          if (wa.frontLeftPivot && wa.frontRightPivot) {
            const paddle = Math.sin(now * 8.2 + wa.phase) * 0.45;
            wa.frontLeftPivot.rotation.x = paddle;
            wa.frontRightPivot.rotation.x = -paddle;
          }
          wa.ripple.position.set(sx, 0.035, sz);
          const pulse = (t * 0.85) % 1.0;
          wa.ripple.scale.set(wa.scale * (1.1 + pulse * 0.78), 1, wa.scale * (1.6 + pulse * 0.85));
          rMat.opacity = 0.52 * (1.0 - pulse);
        } else if (wa.kind === 'dolphin') {
          const sx = wa.baseX + Math.sin(t) * wa.ampX;
          const sz = wa.baseZ + Math.cos(t * 0.62) * 1.8;
          const vx = Math.cos(t) * wa.ampX * wa.speed;
          const vz = -Math.sin(t * 0.62) * 1.8 * 0.62 * wa.speed;
          wa.group.position.x = sx;
          wa.group.position.z = sz;
          wa.group.rotation.y = Math.atan2(vx, vz);
          if (wa.tailPivot) {
            wa.tailPivot.rotation.x = Math.sin(now * 7.2 + wa.phase) * 0.32;
          }
          wa.ripple.position.set(sx, 0.04, sz);
          const cycle = (now + wa.phase * 1.15) % wa.leapPeriod;
          const leapDur = 1.38;
          if (cycle < leapDur) {
            const arc = cycle / leapDur;
            const leapH = Math.sin(arc * Math.PI) * 2.65;
            wa.group.position.y = wa.baseY + leapH;
            wa.group.rotation.x = -Math.cos(arc * Math.PI) * 0.88;
            const nearSurface = arc < 0.25 || arc > 0.75;
            wa.ripple.visible = nearSurface;
            if (nearSurface) {
              const p = arc < 0.25 ? arc / 0.25 : (arc - 0.75) / 0.25;
              wa.ripple.scale.setScalar(wa.scale * (1.35 + p * 2.1));
              rMat.opacity = 0.72 * (1.0 - p);
            }
          } else {
            wa.group.position.y = 0.08 + Math.sin(t * 2.0) * 0.06;
            wa.group.rotation.x = Math.sin(t * 2.0) * 0.08;
            wa.ripple.visible = true;
            const pulse = (t * 0.7) % 1.0;
            wa.ripple.scale.setScalar(wa.scale * (1.2 + pulse * 1.1));
            rMat.opacity = 0.56 * (1.0 - pulse);
          }
        } else if (wa.kind === 'gharial') {
          const sx = wa.baseX + Math.sin(t) * wa.ampX;
          const sz = wa.baseZ + Math.cos(t * 0.45) * 1.8;
          const vx = Math.cos(t) * wa.ampX * wa.speed;
          const vz = -Math.sin(t * 0.45) * 1.8 * 0.45 * wa.speed;
          wa.group.position.set(sx, wa.baseY + Math.sin(now * 1.2 + wa.phase) * 0.015, sz);
          wa.group.rotation.y = Math.atan2(vx, vz);
          if (wa.tailPivot) {
            wa.tailPivot.rotation.y = Math.sin(now * 2.2 + wa.phase) * 0.24;
          }
          if (wa.headPivot) {
            wa.headPivot.rotation.y = Math.sin(now * 1.1 + wa.phase) * 0.08;
          }
          wa.ripple.position.set(sx, 0.032, sz);
          const pulse = (t * 0.42) % 1.0;
          wa.ripple.scale.set(wa.scale * (1.4 + pulse * 0.5), 1, wa.scale * (2.6 + pulse * 0.65));
          rMat.opacity = 0.4 * (1.0 - pulse);
        }
      }
    }
  }

  /**
   * Checks player collision against river fish (macha) and distance-unlocked water animals.
   * Herons (bakula) stay harmless ambient wildlife. Returns true if the hit ended the run.
   */
  private checkWaterAnimalHits(charPower: ReturnType<typeof getCharacterPowerProfile>): boolean {
    if (this.rocketTimer > 0 || this.boostTimer > 0 || this.overdriveTimer > 0 || this.invulnTimer > 0) {
      return false;
    }

    const now = this.elapsedTime;
    let hitEntry: { kind: WaterAnimalCollisionKind; hitUntil?: number; x: number; y: number; z: number } | null = null;
    let hitRef: { hitUntil?: number } | null = null;

    for (let i = 0; i < this.builtSegments.length && !hitEntry; i++) {
      const bs = this.builtSegments[i];
      if (bs.spec.zEnd > this.pz + 4 || bs.spec.zStart < this.pz - 8) continue;

      for (let f = 0; f < bs.animatedFish.length; f++) {
        const fish = bs.animatedFish[f];
        if (!fish.collidable) continue;
        if (fish.hitUntil !== undefined && now < fish.hitUntil) continue;
        const pos = fish.group.position;
        if (
          checkWaterAnimalCollision(
            this.px,
            this.py,
            this.pz,
            { kind: 'fish', x: pos.x, y: pos.y, z: pos.z, scale: fish.scale },
            PLAYER_RADIUS
          )
        ) {
          hitEntry = { kind: 'fish', x: pos.x, y: pos.y, z: pos.z };
          hitRef = fish;
          break;
        }
      }

      if (hitEntry) break;

      for (let w = 0; w < bs.animatedWaterAnimals.length; w++) {
        const wa = bs.animatedWaterAnimals[w];
        if (wa.hitUntil !== undefined && now < wa.hitUntil) continue;
        const pos = wa.group.position;
        if (
          checkWaterAnimalCollision(
            this.px,
            this.py,
            this.pz,
            { kind: wa.kind, x: pos.x, y: pos.y, z: pos.z, scale: wa.scale },
            PLAYER_RADIUS
          )
        ) {
          hitEntry = { kind: wa.kind, x: pos.x, y: pos.y, z: pos.z };
          hitRef = wa;
          break;
        }
      }
    }

    if (!hitEntry || !hitRef) return false;

    hitRef.hitUntil = now + 2.0;
    const animalLabel = WATER_ANIMAL_LABELS[hitEntry.kind];
    const impactKmh = Math.round(this.forwardSpeed * 3.1);

    const hitCaught = this.handleDemonChaseHit(
      animalLabel,
      'Jump over swimming animals!',
      impactKmh,
      hitEntry.kind,
      computeStereoPan(this.px, hitEntry.x, 0.72),
      charPower,
      { x: hitEntry.x, y: hitEntry.y, z: hitEntry.z }
    );
    return hitCaught;
  }

  private handleDemonChaseHit(
    hitLabel: string,
    counterTip: string,
    impactKmh: number,
    soundKind: SoundImpactKind,
    pan: number,
    charPower: ReturnType<typeof getCharacterPowerProfile>,
    extraSplash?: { x: number; y: number; z: number }
  ): boolean {
    const outcome = evaluateDemonChaseOnHit(
      this.demonState,
      this.shieldTimer,
      this.demonCloseDuration
    );

    if (outcome.shieldAbsorbed) {
      this.shieldTimer = outcome.remainingShieldSec;
      this.rabbitRig.shieldBubble.visible = false;
      this.invulnTimer = Math.max(
        this.invulnTimer,
        outcome.grantedInvulnSec + charPower.invulnerabilityBonusSec
      );
      this.hitstopTimer = 0.035;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
      this.audio.playShieldBreak();
      this.spawnBurst(this.px, this.py + 0.75, this.pz, 26, 0x22d3ee, 9.0);
      this.emitPrompt(
        'info',
        'SHIELD BLOCKED THE HIT!',
        `Stopped ${hitLabel} at ${impactKmh} km/h — Demon kept back.`,
        2500
      );
      this.emitHud();
      return false;
    }

    this.lastHitSpeedKmh = impactKmh;
    this.combo = 1;
    this.hitstopTimer = 0.055;
    this.cameraTrauma = 0.92;
    this.squashX = 1.32;
    this.squashY = 0.72;
    this.audio.playHit({
      kind: soundKind,
      pan,
      speedNorm: Math.min(1, Math.max(0, (impactKmh / 3.1 - 16) / 30)),
    });
    this.spawnBurst(this.px, this.py + 0.5, this.pz, 20, 0xef4444, 7.5);
    if (extraSplash) {
      this.spawnBurst(extraSplash.x, extraSplash.y + 0.35, extraSplash.z, 12, 0x38bdf8, 6.0);
    }

    if (outcome.caught) {
      this.demonState = 'caught';
      this.demonCloseTimer = 0;
      this.demonIntroTimer = 0;
      this.demonEatElapsed = 0;
      this.demonFireTime = 0;
      this.demonSlowMoScale = computeDragonSlowMoScale(0);
      this.demonChompBurst1 = false;
      this.demonChompBurst2 = false;
      this.demonRig.root.visible = true;
      this.rabbitRig.root.visible = true;
      this.invulnTimer = 0;
      this.vy = 0;
      this.emitPrompt(
        'danger',
        'DRAGON ROASTED YOU!',
        `2nd hit on ${hitLabel} at ${impactKmh} km/h — Turned to charcoal!`,
        3000
      );
      this.emitHud();
      this.triggerGameOver('demon');
      return true;
    }

    // 1st hit: stumble + demon lunges RIGHT behind the bunny!
    this.demonState = 'close';
    this.demonCloseTimer = outcome.closeTimerSec;
    this.demonIntroTimer = 0;
    this.demonRig.root.visible = true;
    this.invulnTimer = INVULNERABILITY_SEC + charPower.invulnerabilityBonusSec;
    this.vy = Math.max(this.vy, 6.5);
    this.forwardSpeed = Math.max(16, this.forwardSpeed * 0.78);
    this.audio.playDemonRoar('chase');
    this.audio.playDemonLaugh('chase');
    this.spawnBurst(this.px, this.py + 0.9, this.pz + 1.8, 16, 0xf97316, 6.8);
    this.emitPrompt(
      'danger',
      'DEMON ON YOUR TAIL!',
      `Hit ${hitLabel}! One more hit & the demon eats you · ${counterTip}`,
      2800
    );
    this.emitHud();
    return false;
  }

  private applyHeroChar(level: number): void {
    if (!this.rabbitRig) return;
    const clamped = Math.min(1, Math.max(0, level));
    if (clamped > 0 && Math.abs(clamped - this.heroCharLevel) < 0.005) return;
    if (clamped === 0 && this.heroCharLevel === 0 && this.savedHeroMats.size === 0) return;
    this.heroCharLevel = clamped;

    const skipRoots = new Set<THREE.Object3D>([
      this.rabbitRig.rocketPack,
      this.rabbitRig.magnetAura,
      this.rabbitRig.shieldBubble,
      this.rabbitRig.gliderWings,
      this.rabbitRig.overdriveAura,
    ]);
    const isSkipped = (obj: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = obj;
      while (cur && cur !== this.rabbitRig.root) {
        if (skipRoots.has(cur)) return true;
        cur = cur.parent;
      }
      return false;
    };

    const sootFactor = Math.pow(clamped, 0.44);
    const emberFactor =
      clamped > 0.14 && clamped < 0.85
        ? Math.sin(((clamped - 0.14) / 0.71) * Math.PI) * 0.24
        : 0;

    this.rabbitRig.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || isSkipped(obj)) return;
      const geo = obj.geometry;
      if (geo && !geo.boundingSphere) geo.computeBoundingSphere();
      const sphereR = geo?.boundingSphere?.radius ?? 1;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (
          !(
            m instanceof THREE.MeshStandardMaterial ||
            m instanceof THREE.MeshPhysicalMaterial ||
            m instanceof THREE.MeshBasicMaterial
          )
        ) {
          continue;
        }
        // Keep tiny pure-white glossy eye highlights intact so panicked eyes pop against black soot!
        if (!this.savedHeroMats.has(m)) {
          if (sphereR < 0.075 && m.color.getHex() === 0xffffff) continue;
          const entry: {
            color: number;
            emissive?: number;
            emissiveIntensity?: number;
            roughness?: number;
            sheen?: number;
            clearcoat?: number;
          } = { color: m.color.getHex() };
          if ('emissive' in m) {
            entry.emissive = m.emissive.getHex();
            entry.emissiveIntensity = m.emissiveIntensity;
          }
          if ('roughness' in m) {
            entry.roughness = m.roughness;
          }
          if (m instanceof THREE.MeshPhysicalMaterial) {
            entry.sheen = m.sheen;
            entry.clearcoat = m.clearcoat;
          }
          this.savedHeroMats.set(m, entry);
        }
        const orig = this.savedHeroMats.get(m);
        if (!orig) continue;
        if (clamped <= 0) {
          m.color.setHex(orig.color);
          if ('emissive' in m && orig.emissive !== undefined) {
            m.emissive.setHex(orig.emissive);
            m.emissiveIntensity = orig.emissiveIntensity ?? 0;
          }
          if ('roughness' in m && orig.roughness !== undefined) {
            m.roughness = orig.roughness;
          }
          if (m instanceof THREE.MeshPhysicalMaterial) {
            if (orig.sheen !== undefined) m.sheen = orig.sheen;
            if (orig.clearcoat !== undefined) m.clearcoat = orig.clearcoat;
          }
        } else {
          this.charTempColor.setHex(orig.color).lerp(this.charTargetColor, sootFactor);
          m.color.copy(this.charTempColor);
          if ('emissive' in m && orig.emissive !== undefined) {
            this.charTempColor.setHex(orig.emissive).lerp(this.charEmberColor, emberFactor);
            m.emissive.copy(this.charTempColor);
            m.emissiveIntensity = Math.max(orig.emissiveIntensity ?? 0, emberFactor * 0.25);
          }
          if ('roughness' in m && orig.roughness !== undefined) {
            m.roughness = THREE.MathUtils.lerp(orig.roughness, 0.99, sootFactor);
          }
          if (m instanceof THREE.MeshPhysicalMaterial) {
            if (orig.sheen !== undefined) m.sheen = orig.sheen * (1 - sootFactor);
            if (orig.clearcoat !== undefined) m.clearcoat = orig.clearcoat * (1 - sootFactor);
          }
        }
      }
    });
  }

  private updateDragonFireVisuals(
    isBreathing: boolean,
    intensity: number,
    smokeIntensity = 0,
    fireTime?: number,
    slowMoMode = false
  ): void {
    const fg = this.demonRig.fireGroup;
    const mgMat = this.demonRig.mouthGlow.material as THREE.SpriteMaterial;
    const tgMat = this.demonRig.throatGlow.material as THREE.SpriteMaterial;
    const wgMat = this.demonRig.fireWaterGlow.material as THREE.MeshBasicMaterial;
    const fLight = this.demonRig.fireLight;
    const showFire = isBreathing && intensity > 0.04;
    const showSmoke = smokeIntensity > 0.04 || showFire;

    if (!showFire && !showSmoke) {
      fg.visible = false;
      mgMat.opacity = 0;
      tgMat.opacity = 0;
      wgMat.opacity = 0;
      fLight.intensity = 0;
      this.demonRig.fireUniforms.uIntensity.value = 0;
      this.demonRig.fireCoreUniforms.uIntensity.value = 0;
      for (const sp of this.demonRig.nostrilSmokeSprites) {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      }
      for (const sp of this.demonRig.jawFlameSprites) {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      }
      for (const sp of this.demonRig.fireSteamSprites) {
        (sp.material as THREE.SpriteMaterial).opacity = 0;
      }
      return;
    }

    fg.visible = true;
    const t = fireTime ?? this.elapsedTime;
    const flicker = slowMoMode
      ? 0.94 + Math.sin(t * 14) * 0.06 + Math.cos(t * 23) * 0.04
      : 0.92 + Math.sin(t * 38) * 0.07 + Math.cos(t * 59) * 0.05;
    const effFire = showFire ? intensity : 0;
    const lenScale = showFire
      ? THREE.MathUtils.lerp(slowMoMode ? 0.66 : 0.54, slowMoMode ? 1.18 : 1.08, effFire) * flicker
      : 1.0;
    const radScale = showFire
      ? THREE.MathUtils.lerp(slowMoMode ? 0.72 : 0.62, slowMoMode ? 1.10 : 1.04, effFire) *
        (0.95 + Math.sin(t * (slowMoMode ? 11 : 27)) * 0.06)
      : 1.0;

    fg.scale.set(radScale, radScale, lenScale);
    fg.rotation.z = showFire ? Math.sin(t * (slowMoMode ? 7.5 : 17)) * (slowMoMode ? 0.09 : 0.08) : 0;

    // 2-layer blinding furnace throat glow right behind sharp dragon teeth
    mgMat.opacity = showFire ? Math.min(0.98, effFire * 1.0 * flicker) : Math.min(0.32, smokeIntensity * 0.26);
    const glowScale = showFire ? (slowMoMode ? 0.92 : 0.78) + effFire * (slowMoMode ? 0.90 : 0.74) + Math.sin(t * 18) * 0.12 : 0.46;
    this.demonRig.mouthGlow.scale.set(glowScale, glowScale, 1);

    tgMat.opacity = showFire ? Math.min(1.0, effFire * 1.08 * flicker) : Math.min(0.20, smokeIntensity * 0.16);
    const tScale = showFire ? 0.46 + effFire * (slowMoMode ? 0.44 : 0.34) + Math.cos(t * 24) * 0.05 : 0.24;
    this.demonRig.throatGlow.scale.set(tScale, tScale * 0.88, 1);

    // Dynamic flickering fiery orange light + shimmering water-surface reflection glow!
    const lightBoost = slowMoMode ? 10.2 : 6.8;
    fLight.intensity = showFire
      ? effFire * (lightBoost + Math.sin(t * (slowMoMode ? 17 : 42)) * 1.65 + Math.cos(t * (slowMoMode ? 29 : 67)) * 0.85)
      : smokeIntensity * 0.78;
    wgMat.opacity = showFire
      ? Math.min(slowMoMode ? 0.70 : 0.56, effFire * (slowMoMode ? 0.66 : 0.52) * flicker)
      : smokeIntensity * 0.16;
    const wScale = (slowMoMode ? 1.08 : 0.94) + effFire * 0.48 + Math.sin(t * (slowMoMode ? 9 : 23)) * 0.06;
    const rootScaleY = Math.max(0.1, this.demonRig.root.scale.y);
    this.demonRig.fireWaterGlow.position.y = (0.12 - this.demonRig.root.position.y) / rootScaleY;
    this.demonRig.fireWaterGlow.scale.set(wScale, wScale * 1.15, 1);

    // Drive domain-warped helical turbulent GLSL shaders using slow-mo fireTime
    this.demonRig.fireUniforms.uTime.value = t;
    this.demonRig.fireUniforms.uIntensity.value = showFire ? Math.min(1.0, effFire * 1.08) : 0;
    this.demonRig.fireCoreUniforms.uTime.value = t * 1.28;
    this.demonRig.fireCoreUniforms.uIntensity.value = showFire ? Math.min(1.0, effFire * 1.16) : 0;

    // Stream 18 detailed multi-lobed billowing flame sprites from snout -> wrapping past hero
    const flames = this.demonRig.fireFlameSprites;
    const fCount = flames.length;
    const reachBoost = slowMoMode ? 1.18 : 1.0;
    for (let i = 0; i < fCount; i++) {
      const sp = flames[i];
      const mat = sp.material as THREE.SpriteMaterial;
      if (!showFire) {
        mat.opacity = 0;
        continue;
      }
      const speed = i < 5 ? 3.2 : 2.35 + (i % 3) * 0.32;
      const phase = ((t * speed + i / fCount) % 1 + 1) % 1;
      const spread = 0.06 + phase * (i < 5 ? 0.22 : 0.64) * reachBoost;
      const xOff = Math.sin(t * 11 + i * 2.37) * spread;
      const yOff = Math.max(-0.22, Math.cos(t * 9.5 + i * 1.91) * spread * 0.78) + phase * phase * (slowMoMode ? 0.78 : 0.42);
      const zOff = -0.14 - phase * (i < 5 ? 1.88 : 2.65) * (slowMoMode ? 1.08 : 1.0);
      sp.position.set(xOff, yOff, zOff);

      const baseScale = (i < 5 ? 0.46 + phase * 0.50 : 0.54 + phase * 0.94) * (slowMoMode ? 1.08 : 1.0);
      const s = baseScale * (0.86 + effFire * 0.28);
      sp.scale.set(s * (0.96 + Math.sin(i * 1.7 + t * 6.5) * 0.14), s * 1.12, 1);

      mat.rotation = t * (i % 2 === 0 ? 2.1 : -1.9) + i * 1.3;
      if (phase < 0.20) {
        mat.color.setHex(0xfff6c8);
      } else if (phase < 0.52) {
        mat.color.setHex(0xff7d12);
      } else if (phase < 0.78) {
        mat.color.setHex(0xd92812);
      } else {
        mat.color.setHex(0x5c110c);
      }
      mat.opacity = Math.sin(phase * Math.PI) * (i < 5 ? 0.74 : 0.56) * effFire;
    }

    // Stream 18 2-tone lit smoke sprites (warm ember-lit underbelly -> thick rolling dark charcoal soot!)
    const smokes = this.demonRig.fireSmokeSprites;
    const sCount = smokes.length;
    const effSmoke = Math.max(effFire * (slowMoMode ? 1.0 : 0.90), smokeIntensity);
    for (let i = 0; i < sCount; i++) {
      const sp = smokes[i];
      const mat = sp.material as THREE.SpriteMaterial;
      const phase = ((t * (showFire ? 1.12 : 0.78) + i / sCount) % 1 + 1) % 1;
      const angle = i * 2.399 + t * 0.95;
      const isLitUnderbelly = i < 7;
      const ringRadius = showFire
        ? (isLitUnderbelly ? 0.24 + phase * 0.58 : 0.36 + phase * 0.80) * reachBoost
        : 0.18 + phase * 0.62;
      const xOff = Math.cos(angle) * ringRadius;
      const yOff = showFire
        ? Math.max(-0.15, Math.sin(angle) * ringRadius * 0.58) + phase * phase * (isLitUnderbelly ? 0.85 : 1.58)
        : 0.22 + phase * 1.85;
      const zOff = showFire ? -0.96 - phase * 2.52 * reachBoost : -2.10 - Math.sin(angle) * 0.36;
      sp.position.set(xOff, yOff, zOff);

      const s = (showFire ? 0.74 + phase * 1.62 : 0.84 + phase * 1.58) * (0.88 + effSmoke * 0.26);
      sp.scale.set(s, s, 1);
      mat.rotation = t * (i % 2 === 0 ? 0.68 : -0.82) + i * 0.9;
      mat.opacity = Math.sin(phase * Math.PI) * (isLitUnderbelly ? 0.52 : 0.60) * effSmoke;
    }

    // Stream 44 glowing wind-streaked ember sparks & slow-tumbling hot cinders across the blast
    const embers = this.demonRig.fireEmberSprites;
    const eCount = embers.length;
    for (let i = 0; i < eCount; i++) {
      const sp = embers[i];
      const mat = sp.material as THREE.SpriteMaterial;
      const emberStrength = Math.max(effFire, smokeIntensity * 0.72);
      if (emberStrength <= 0.04) {
        mat.opacity = 0;
        continue;
      }
      const speed = 1.05 + (i % 6) * 0.28;
      const phase = ((t * speed + i * 0.29) % 1 + 1) % 1;
      const swirl = t * (2.4 + (i % 3) * 0.65) + i * 1.85;
      const spread = 0.14 + phase * (showFire ? 1.28 : 0.74) * reachBoost;
      const xOff = Math.sin(swirl) * spread;
      const yOff = Math.cos(swirl * 0.85) * spread * 0.62 + phase * (showFire ? 1.38 : 1.72);
      const zOff = showFire ? -0.20 - phase * 3.35 * reachBoost : -2.0 + Math.sin(swirl * 0.7) * 0.48;
      sp.position.set(xOff, yOff, zOff);

      const s = (0.048 + (i % 4) * 0.028) * (1.0 - phase * 0.30) * (slowMoMode ? 1.22 : 1.0);
      const streak = i % 3 === 0 ? (slowMoMode ? 2.45 : 2.15) : i % 2 === 0 ? 1.65 : 1.08;
      sp.scale.set(s, s * streak, 1);
      mat.rotation = swirl * 0.45;
      mat.opacity = Math.sin(phase * Math.PI) * 1.0 * emberStrength;
    }

    // 12 radial impact splash-flame tongues erupting outward & curling UP around the hero!
    const impacts = this.demonRig.fireImpactSprites;
    for (let i = 0; i < impacts.length; i++) {
      const sp = impacts[i];
      const mat = sp.material as THREE.SpriteMaterial;
      if (!showFire) {
        mat.opacity = 0;
        continue;
      }
      const phase = ((t * (1.85 + (i % 3) * 0.35) + i / impacts.length) % 1 + 1) % 1;
      const ang = (i / impacts.length) * Math.PI * 2 + Math.sin(t * 5.2 + i) * 0.28;
      const r = 0.16 + phase * 0.62;
      sp.position.set(
        Math.cos(ang) * r,
        Math.max(-0.28, Math.sin(ang) * r * 0.72) + phase * 0.68,
        -1.92 - Math.cos(ang * 2) * 0.20 - phase * 0.42
      );
      const s = (0.46 + phase * 0.72) * (0.86 + effFire * 0.24);
      sp.scale.set(s * 0.90, s * 1.24, 1);
      mat.rotation = ang + t * (i % 2 === 0 ? 1.6 : -1.6);
      mat.opacity = Math.sin(phase * Math.PI) * (i < 4 ? 0.76 : 0.64) * effFire;
    }

    // 8 tight licking white-gold flame curls spilling past dragon's roaring upper & lower fangs!
    const jawFlames = this.demonRig.jawFlameSprites;
    for (let i = 0; i < jawFlames.length; i++) {
      const sp = jawFlames[i];
      const mat = sp.material as THREE.SpriteMaterial;
      if (!showFire) {
        mat.opacity = 0;
        continue;
      }
      const side = i % 2 === 0 ? -1 : 1;
      const phase = ((t * 3.4 + i / jawFlames.length) % 1 + 1) % 1;
      sp.position.set(
        side * (0.14 + phase * 0.17),
        -0.11 + (i < 4 ? 0.09 : -0.11) + Math.sin(t * 14 + i) * 0.04,
        -0.46 - phase * 0.38
      );
      const s = (0.22 + phase * 0.28) * (0.88 + effFire * 0.24);
      sp.scale.set(s, s * 1.28, 1);
      mat.rotation = t * side * 2.4 + i;
      mat.opacity = Math.sin(phase * Math.PI) * 0.88 * effFire;
    }

    // 10 fire-lit boiling alpine-lake steam puffs rising straight off the heated water reflection pool!
    const steams = this.demonRig.fireSteamSprites;
    const steamStrength = Math.max(effFire * 0.92, smokeIntensity * 0.72);
    const localSteamWaterY = (0.12 - this.demonRig.root.position.y) / rootScaleY;
    for (let i = 0; i < steams.length; i++) {
      const sp = steams[i];
      const mat = sp.material as THREE.SpriteMaterial;
      const phase = ((t * 0.82 + i / steams.length) % 1 + 1) % 1;
      const ang = (i / steams.length) * Math.PI * 2 + t * 0.28;
      const rad = 0.48 + phase * 1.08;
      sp.position.set(
        Math.cos(ang) * rad,
        localSteamWaterY + 0.14 + phase * 1.56,
        -2.16 + Math.sin(ang) * rad * 0.78
      );
      const s = (0.56 + phase * 1.12) * (0.88 + steamStrength * 0.24);
      sp.scale.set(s, s * 0.94, 1);
      mat.rotation = t * (i % 2 === 0 ? 0.65 : -0.65) + i;
      mat.opacity = Math.sin(phase * Math.PI) * (i < 4 ? 0.36 : 0.28) * steamStrength;
    }

    // 6 delicate curling smoke wisps drifting right off the dragon's left & right nostrils!
    const nostrils = this.demonRig.nostrilSmokeSprites;
    const nStrength = Math.max(effFire * 0.75, smokeIntensity * 0.95);
    for (let i = 0; i < nostrils.length; i++) {
      const sp = nostrils[i];
      const mat = sp.material as THREE.SpriteMaterial;
      const side = i % 2 === 0 ? -1 : 1;
      const phase = ((t * 1.45 + i / nostrils.length) % 1 + 1) % 1;
      sp.position.set(
        side * (0.105 + phase * 0.14 + Math.sin(t * 7 + i) * 0.025),
        0.055 + phase * 0.48,
        -0.845 - phase * 0.24
      );
      const s = 0.14 + phase * 0.34;
      sp.scale.set(s, s, 1);
      mat.rotation = t * side * 1.4 + i;
      mat.opacity = Math.sin(phase * Math.PI) * 0.52 * nStrength;
    }
  }

  private hideDragonFlightVfx(): void {
    if (!this.demonRig) return;
    (this.demonRig.wingDownwashRing.material as THREE.MeshBasicMaterial).opacity = 0;
    (this.demonRig.wingDownwashRing2.material as THREE.MeshBasicMaterial).opacity = 0;
    for (const sp of this.demonRig.wingAirStreaks) {
      (sp.material as THREE.SpriteMaterial).opacity = 0;
    }
    for (const sp of this.demonRig.wingSpraySprites) {
      (sp.material as THREE.SpriteMaterial).opacity = 0;
    }
  }

  private updateDragonFlightVfx(dt: number, downstrokePower: number, isSlowed: boolean): void {
    const t = this.elapsedTime;
    const rate = isSlowed ? 0.9 : 1.45;
    this.demonDownwashPulse = (this.demonDownwashPulse + dt * rate) % 1;
    this.demonDownwashPulse2 = (this.demonDownwashPulse2 + dt * rate) % 1;
    const rootScaleY = Math.max(0.1, this.demonRig.root.scale.y);
    const localWaterY = (0.09 - this.demonRig.root.position.y) / rootScaleY;

    // Expanding lake surface downwash air-blast rings directly under beating dragon wings
    const updateRing = (ring: THREE.Mesh, p: number) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      ring.position.y = localWaterY;
      const sx = 0.62 + p * 1.48;
      const sz = 0.56 + p * 1.25;
      ring.scale.set(sx, sz, 1);
      mat.opacity = Math.sin(p * Math.PI) * (isSlowed ? 0.24 : 0.42) * Math.max(0.55, downstrokePower);
    };
    updateRing(this.demonRig.wingDownwashRing, this.demonDownwashPulse);
    updateRing(this.demonRig.wingDownwashRing2, this.demonDownwashPulse2);

    // 10 delicate white-mist vortex streaks curling backward off left & right outer wingtips
    const streaks = this.demonRig.wingAirStreaks;
    for (let i = 0; i < streaks.length; i++) {
      const sp = streaks[i];
      const mat = sp.material as THREE.SpriteMaterial;
      const side = i % 2 === 0 ? -1 : 1;
      const slot = Math.floor(i / 2) / 5;
      const phase = ((t * (isSlowed ? 2.1 : 3.2) + slot) % 1 + 1) % 1;
      sp.position.set(
        side * (2.68 - phase * 0.26 + Math.sin(t * 9 + i) * 0.08),
        0.78 + phase * 0.34 + Math.cos(t * 11 + i) * 0.08,
        0.26 + phase * 2.35
      );
      const s = 0.26 + phase * 0.52;
      sp.scale.set(s * 0.85, s * 0.72, 1);
      mat.rotation = t * side * 2.2 + i;
      mat.opacity = Math.sin(phase * Math.PI) * (isSlowed ? 0.20 : 0.34);
    }

    // 12 misty water-spray puffs kicked outward across the lake beneath the hovering dragon
    const sprays = this.demonRig.wingSpraySprites;
    for (let i = 0; i < sprays.length; i++) {
      const sp = sprays[i];
      const mat = sp.material as THREE.SpriteMaterial;
      const phase = ((t * (isSlowed ? 1.2 : 1.85) + i / sprays.length) % 1 + 1) % 1;
      const ang = (i / sprays.length) * Math.PI * 2 + t * 0.5;
      const r = 1.05 + phase * (isSlowed ? 1.45 : 2.15);
      sp.position.set(
        Math.cos(ang) * r,
        localWaterY + 0.14 + Math.sin(phase * Math.PI) * 0.55,
        Math.sin(ang) * r * 0.85
      );
      const s = 0.38 + phase * 0.68;
      sp.scale.set(s, s * 0.78, 1);
      mat.rotation = t * (i % 2 === 0 ? 1.3 : -1.3) + i;
      mat.opacity = Math.sin(phase * Math.PI) * (isSlowed ? 0.24 : 0.38);
    }
  }

  private updateDemonChaser(dt: number): void {
    if (!this.demonRig || !this.demonRig.root.visible) return;
    if (this.demonFireAudioCooldown > 0) {
      this.demonFireAudioCooldown = Math.max(0, this.demonFireAudioCooldown - dt);
    }
    if (this.demonWingAudioCooldown > 0) {
      this.demonWingAudioCooldown = Math.max(0, this.demonWingAudioCooldown - dt);
    }

    if (this.demonState === 'caught') {
      this.demonEatElapsed += dt;
      const p = Math.min(1, this.demonEatElapsed / DEMON_EAT_DURATION_SEC);
      const slowMo = computeDragonSlowMoScale(p);
      this.demonSlowMoScale = slowMo;
      const slowDt = dt * slowMo;
      this.demonFireTime += slowDt;
      const ft = this.demonFireTime;

      const fire = computeDragonFireState('caught', p, ft, false);
      const targetZOff = computeDemonTargetOffsetZ('caught', 0, p) + 1.25;
      this.demonOffsetZ = THREE.MathUtils.damp(this.demonOffsetZ, targetZOff, 10, dt);
      this.demonX = THREE.MathUtils.damp(this.demonX, this.px, 12, dt);

      const demonBaseY = Math.max(0.18, this.py * 0.35 + 0.14);
      this.demonRig.root.scale.setScalar(1.48);
      this.demonRig.root.position.set(this.demonX, demonBaseY, this.pz + this.demonOffsetZ);
      this.demonRig.root.rotation.set(0, 0, 0);
      this.demonRig.bodyGroup.position.set(0, 0.14, 0);

      // Hold the main character directly in front of the colossal dragon's roaring snout so fire engulfs them!
      const heroZ = this.pz + this.demonOffsetZ - 3.45;
      const heroY = demonBaseY + 1.48;
      this.rabbitRig.root.visible = true;
      this.rabbitRig.root.scale.setScalar(0.92);

      if (p < 0.16) {
        // Phase 1: Dragon inhales deeply, jaw cracks open with glowing furnace throat as time slows!
        const t = p / 0.16;
        this.demonRig.leftArm.rotation.set(-0.45 * t, -0.18 * t, -0.22);
        this.demonRig.rightArm.rotation.set(-0.45 * t, 0.18 * t, 0.22);
        this.demonRig.jawGroup.rotation.x = -(0.28 + 0.44 * t);
        this.demonRig.headGroup.rotation.set(0.30 * t, 0, 0);
        this.demonRig.bodyGroup.rotation.x = 0.08 * t;
        this.rabbitRig.root.position.set(this.demonX, heroY + t * 0.08, heroZ);
        this.rabbitRig.root.rotation.set(0, Math.sin(t * Math.PI * 2) * 0.15, Math.sin(ft * 20) * 0.18);
      } else if (p < 0.72) {
        // Phase 2: MASSIVE slow-motion roaring fire blast engulfing the bunny, charring them black!
        const t = (p - 0.16) / 0.56;
        this.demonRig.leftArm.rotation.set(-0.62, -0.24, -0.34);
        this.demonRig.rightArm.rotation.set(-0.62, 0.24, 0.34);
        this.demonRig.jawGroup.rotation.x = -(0.74 + Math.sin(ft * 14) * 0.08);
        // Aim head directly onto hero above the water so roaring flames engulf them dead-center & curl upward!
        this.demonRig.headGroup.rotation.set(-0.25, Math.sin(ft * 7.5) * 0.06, 0);
        this.demonRig.bodyGroup.rotation.x = -0.14;

        this.rabbitRig.root.position.set(
          this.demonX + Math.sin(ft * 18) * 0.09,
          heroY + 0.34 + Math.sin(ft * 14) * 0.06,
          heroZ
        );
        this.rabbitRig.root.rotation.set(
          -0.10,
          Math.PI * 0.08 + Math.sin(ft * 11) * 0.28,
          Math.sin(ft * 20) * 0.24
        );

        if (!this.demonChompBurst1 && t >= 0.06) {
          this.demonChompBurst1 = true;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.52);
        }
        if (!this.demonChompBurst2 && t >= 0.52) {
          this.demonChompBurst2 = true;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.60);
        }
      } else {
        // Phase 3: Fire eases off — hero stays 100% charred black & comically smoking!
        const t = (p - 0.72) / 0.28;
        this.demonRig.jawGroup.rotation.x = -(0.32 + Math.sin(t * Math.PI * 2) * 0.14);
        this.demonRig.headGroup.rotation.set(-0.18, 0, 0);
        this.demonRig.bodyGroup.rotation.x = -0.06;
        this.demonRig.leftArm.rotation.set(-0.48, -0.18, -0.22);
        this.demonRig.rightArm.rotation.set(-0.48, 0.18, 0.22);

        this.rabbitRig.root.position.set(
          this.demonX,
          heroY - t * 0.18,
          heroZ
        );
        this.rabbitRig.root.rotation.set(0.06, Math.sin(ft * 5) * 0.12, Math.sin(ft * 9) * 0.09);
      }

      this.updateDragonFireVisuals(fire.isBreathing, fire.intensity, fire.smokeIntensity, ft, true);
      this.applyHeroChar(fire.charLevel);

      this.demonRig.capeGroup.rotation.x = Math.sin(ft * 10) * 0.16 - 0.20;
      this.demonWingPhase += slowDt * 9.8;
      const catchFlap = Math.sin(this.demonWingPhase);
      const catchCos = Math.cos(this.demonWingPhase);
      this.demonRig.leftWing.scale.set(1, 1, 1);
      this.demonRig.rightWing.scale.set(1, 1, 1);
      // Right-hand rule around +Y: +angle sweeps leftWing (-X) BACK toward +Z; -angle sweeps rightWing (+X) BACK toward +Z.
      const catchSweepBack = 0.24 + catchFlap * 0.10;
      this.demonRig.leftWing.rotation.set(0.08 + catchCos * 0.10, catchSweepBack, -0.18 + catchFlap * 0.28);
      this.demonRig.rightWing.rotation.set(0.08 + catchCos * 0.10, -catchSweepBack, 0.18 - catchFlap * 0.28);
      this.demonRig.tailSegments.forEach((seg, idx) => {
        seg.rotation.y = Math.sin(ft * 9.5 - idx * 0.65) * (0.18 + idx * 0.05);
        seg.rotation.x = Math.cos(ft * 7.0 - idx * 0.55) * 0.07;
      });
      this.demonRig.emberGroup.rotation.y += slowDt * 3.8;
      this.demonRig.emberGroup.position.y = 1.98 + Math.sin(ft * 5.2) * 0.18;
      this.updateDragonFlightVfx(slowDt, Math.max(0, -catchCos), false);
      if (this.demonLastFlapCos >= 0 && catchCos < 0 && this.demonWingAudioCooldown <= 0) {
        this.demonWingAudioCooldown = 0.85;
        this.audio.playDragonWingFlap(0.68, false);
      }
      this.demonLastFlapCos = catchCos;
      return;
    }

    if (this.demonSlowTimer > 0) this.demonSlowTimer = Math.max(0, this.demonSlowTimer - dt);
    if (this.demonObstacleCooldown > 0) this.demonObstacleCooldown = Math.max(0, this.demonObstacleCooldown - dt);
    if (this.demonStumbleTilt > 0) this.demonStumbleTilt = Math.max(0, this.demonStumbleTilt - dt * 1.15);
    this.demonPushBackZ = THREE.MathUtils.damp(this.demonPushBackZ, 0, this.demonSlowTimer > 0 ? 1.8 : 4.2, dt);

    // Chasing dragon-demon slows down & drops back when bumping into rocks (boulder) or fish!
    const demonWorldZ = this.pz + this.demonOffsetZ;
    if ((this.demonState === 'close' || this.demonIntroTimer > 0) && this.demonObstacleCooldown <= 0) {
      let hazardTriggered = false;
      for (let i = 0; i < this.builtSegments.length && !hazardTriggered; i++) {
        const bs = this.builtSegments[i];
        if (bs.spec.zEnd > demonWorldZ + 5 || bs.spec.zStart < demonWorldZ - 5) continue;

        for (let o = 0; o < bs.obstacles.length; o++) {
          const obs = bs.obstacles[o].spec;
          if (obs.kind !== 'boulder') continue;
          const res = evaluateDemonHazardSlowdown(
            this.demonState,
            this.demonObstacleCooldown,
            this.demonCloseTimer,
            'boulder',
            this.demonX,
            demonWorldZ,
            obs.x,
            obs.z,
            Math.max(1.25, obs.radius + 0.55)
          );
          if (res.slowed) {
            this.demonSlowTimer = res.slowDurationSec;
            this.demonObstacleCooldown = res.cooldownSec;
            this.demonPushBackZ = Math.min(3.8, this.demonPushBackZ + res.pushBackZ);
            this.demonCloseTimer = res.nextCloseTimerSec;
            this.demonStumbleTilt = res.stumbleTilt;
            this.spawnBurst(this.demonX, 0.9, demonWorldZ, 12, 0xfbbf24, 5.5);
            this.spawnBurst(this.demonX, 0.7, demonWorldZ, 8, 0x94a3b8, 4.2);
            this.emitPrompt('powerup', 'DEMON HIT ROCK!', 'The demon stumbled & slowed down!', 1500);
            this.emitHud();
            hazardTriggered = true;
            break;
          }
        }
        if (hazardTriggered) break;

        for (let f = 0; f < bs.animatedFish.length; f++) {
          const fish = bs.animatedFish[f];
          if (!fish.collidable) continue;
          const pos = fish.group.position;
          const res = evaluateDemonHazardSlowdown(
            this.demonState,
            this.demonObstacleCooldown,
            this.demonCloseTimer,
            'fish',
            this.demonX,
            demonWorldZ,
            pos.x,
            pos.z,
            Math.max(1.15, 0.9 * fish.scale + 0.45)
          );
          if (res.slowed) {
            this.demonSlowTimer = res.slowDurationSec;
            this.demonObstacleCooldown = res.cooldownSec;
            this.demonPushBackZ = Math.min(3.4, this.demonPushBackZ + res.pushBackZ);
            this.demonCloseTimer = res.nextCloseTimerSec;
            this.demonStumbleTilt = res.stumbleTilt;
            this.spawnBurst(this.demonX, 0.65, demonWorldZ, 12, 0x38bdf8, 5.2);
            this.spawnBurst(this.demonX, 0.55, demonWorldZ, 6, 0xe0f2fe, 3.8);
            this.emitPrompt('powerup', 'DEMON HIT FISH!', 'Splashed & slowed down behind you!', 1500);
            this.emitHud();
            hazardTriggered = true;
            break;
          }
        }
      }
    }

    // Active FLYING GIANT DRAGON chase pose (flapping wings, swept-back legs, undulating long tail)
    const isSlowed = this.demonSlowTimer > 0;
    const targetZOff =
      computeDemonTargetOffsetZ(this.demonState, this.demonIntroTimer, 0) +
      (this.demonState === 'close' ? 1.05 : 1.25) +
      this.demonPushBackZ;
    const shoulderSide = this.px > 1.2 ? -1 : 1;
    const lateralOffset = this.demonState === 'close' ? shoulderSide * 3.72 : shoulderSide * 3.92;
    const zLerpRate = isSlowed ? 3.2 : this.demonState === 'close' ? 6.2 : 2.8;
    this.demonOffsetZ = THREE.MathUtils.damp(this.demonOffsetZ, targetZOff, zLerpRate, dt);
    const prevX = this.demonX;
    this.demonX = THREE.MathUtils.damp(
      this.demonX,
      this.px + lateralOffset,
      isSlowed ? 3.0 : this.demonState === 'close' ? 6.2 : 3.6,
      dt
    );
    const demonVx = (this.demonX - prevX) / Math.max(0.008, dt);
    this.demonPrevX = THREE.MathUtils.damp(this.demonPrevX, demonVx, 10, dt);

    // Asymmetric realistic dragon wingbeat: FAST powerful downstroke -> swept tucked recovery upstroke!
    const wingFreq = isSlowed ? 4.8 : this.demonState === 'close' ? 9.0 : 6.8;
    this.demonWingPhase += dt * wingFreq;
    const rawSin = Math.sin(this.demonWingPhase);
    const rawCos = Math.cos(this.demonWingPhase);
    // Shape waveform so downstroke slams hard downward and upstroke glides cleanly upward
    const flapWave = rawSin + 0.24 * Math.sin(this.demonWingPhase * 2);
    const downstrokePower = Math.max(0, -rawCos);

    // Lift response lags slightly behind the downstroke (real aerodynamic mass!)
    const hoverBase = isSlowed ? 0.78 : this.demonState === 'close' ? 1.56 : 1.72;
    const liftBob = Math.sin(this.demonWingPhase - 0.58) * (isSlowed ? 0.18 : 0.30);
    const demonY = Math.max(0.42, this.py * 0.22 + hoverBase + liftBob);

    this.demonRig.root.scale.setScalar(1.32);
    this.demonRig.root.position.set(this.demonX, demonY, this.pz + this.demonOffsetZ);
    const aimYaw = Math.atan2(this.px - this.demonX, Math.max(1.2, this.demonOffsetZ)) * -0.52;
    const bankRoll = THREE.MathUtils.clamp(-this.demonPrevX * 0.042, -0.34, 0.34);
    const stumbleRoll = isSlowed ? Math.sin(this.elapsedTime * 18) * this.demonStumbleTilt : 0;
    this.demonRig.root.rotation.set(0, aimYaw, bankRoll - this.vx * 0.015 + stumbleRoll);

    const leanForward = isSlowed ? -0.06 : this.demonState === 'close' ? -0.34 : -0.22;
    this.demonRig.bodyGroup.rotation.x = leanForward + Math.cos(this.demonWingPhase - 0.4) * 0.09;
    this.demonRig.bodyGroup.position.set(0, 0, 0);

    this.demonRig.headGroup.rotation.x = (isSlowed ? -0.04 : 0.16) - Math.cos(this.demonWingPhase - 0.35) * 0.06;
    this.demonRig.headGroup.rotation.y = Math.sin(this.demonWingPhase * 0.5) * 0.12;
    this.demonRig.jawGroup.rotation.x =
      this.demonState === 'close' && !isSlowed
        ? -(0.36 + Math.abs(Math.sin(this.elapsedTime * 7.2)) * 0.32)
        : -(0.18 + Math.abs(Math.sin(this.elapsedTime * 3.8)) * 0.14);

    // Swept tucked legs & clenched outstretched foreclaws responding to every wingbeat lift
    this.demonRig.leftArm.rotation.set(-0.68 + liftBob * 0.45, 0.12, -0.28 - downstrokePower * 0.12);
    this.demonRig.rightArm.rotation.set(-0.68 - liftBob * 0.35, -0.12, 0.28 + downstrokePower * 0.12);
    this.demonRig.leftLeg.rotation.set(0.76 + Math.sin(this.demonWingPhase + 0.5) * 0.16, 0, -0.12);
    this.demonRig.rightLeg.rotation.set(0.62 + Math.sin(this.demonWingPhase + 1.1) * 0.16, 0, 0.12);

    // Articulated wing pitch/feathering & BACKWARD sweep locked cleanly to the back socket (no root-pulling scale!)
    const flapAmp = isSlowed ? 0.28 : 0.48;
    const sweepBack = isSlowed ? 0.34 : 0.22 + flapWave * 0.14;
    const wingTwist = rawCos * 0.14; // Feather smoothly without exposing inner edge below torso
    this.demonRig.leftWing.scale.set(1, 1, 1);
    this.demonRig.rightWing.scale.set(1, 1, 1);
    this.demonRig.leftWing.rotation.set(0.08 + wingTwist, sweepBack, -0.06 + flapWave * flapAmp);
    this.demonRig.rightWing.rotation.set(0.08 + wingTwist, -sweepBack, 0.06 - flapWave * flapAmp);

    this.demonRig.capeGroup.rotation.x = -0.38 + Math.sin(this.elapsedTime * 15) * 0.12;

    // 3D living tail counter-wave (yaw + vertical pitch countering wingbeat lift!)
    const tailWaveSpeed = isSlowed ? 5.2 : 9.8;
    this.demonRig.tailSegments.forEach((seg, idx) => {
      seg.rotation.y = Math.sin(this.elapsedTime * tailWaveSpeed - idx * 0.72) * (0.14 + idx * 0.055);
      seg.rotation.x = Math.cos(this.demonWingPhase - idx * 0.58) * (0.04 + idx * 0.018);
    });

    this.demonRig.emberGroup.rotation.y += dt * (isSlowed ? 0.8 : this.demonState === 'close' ? 2.4 : 1.1);
    this.demonRig.emberGroup.position.y = 1.95 + Math.sin(this.elapsedTime * 5.2) * 0.14;

    // Update lake downwash ripple rings, spray mist & wingtip vortex air streaks!
    this.updateDragonFlightVfx(dt, downstrokePower, isSlowed);

    // Trigger deep leathery wingbeat sound synchronized directly with each power downstroke!
    if (this.demonLastFlapCos >= 0 && rawCos < 0 && this.demonWingAudioCooldown <= 0) {
      const distVol = this.demonState === 'close' ? 0.96 : this.demonState === 'far' ? 0.45 : 0.72;
      this.demonWingAudioCooldown = isSlowed ? 0.62 : 0.36;
      this.audio.playDragonWingFlap(isSlowed ? distVol * 0.7 : distVol, isSlowed);
      // Kick subtle expanding pulse right at start of downstroke
      this.demonDownwashPulse = 0.02;
    }
    this.demonLastFlapCos = rawCos;

    // Rhythmic roaring mouth fire bursts during close chase!
    const chaseFire = computeDragonFireState(this.demonState, 0, this.elapsedTime, isSlowed);
    this.updateDragonFireVisuals(chaseFire.isBreathing, chaseFire.intensity, chaseFire.smokeIntensity);
    if (chaseFire.isBreathing && chaseFire.intensity > 0.35) {
      if (this.demonFireAudioCooldown <= 0) {
        this.demonFireAudioCooldown = 1.75;
        this.audio.playDragonFireBreath(0.68, 0.58);
      }
    }
  }

  private updatePlaying(dt: number): void {
    // Game Over final dramatic beat before modal (runs Demon grab-lift-chomp animation!)
    if (this.endBeatTimer > 0) {
      this.endBeatTimer -= dt;
      this.elapsedTime += dt;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.4);
      if (this.demonState === 'caught') {
        this.updateDemonChaser(dt);
      }
      this.updateParticles(this.demonState === 'caught' ? dt * this.demonSlowMoScale : dt);
      this.applyCameraTransform(dt);
      if (this.endBeatTimer <= 0 && this.pendingSummary) {
        this.gameState = 'gameover';
        document.body.dataset.state = 'gameover';
        this.audio.updateSlideLoop(false, 0, this.lastSurface, this.isGrounded);
        this.audio.updateRocketLoop(false, false);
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
    const biomeProfile = getBiomeGameplayProfile(this.currentBiome);
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    const boostBonus =
      this.rocketTimer > 0
        ? ROCKET_SPEED_BONUS
        : this.overdriveTimer > 0
        ? OVERDRIVE_SPEED_BONUS
        : this.boostTimer > 0
        ? BOOST_SPEED_BONUS
        : this.wingsTimer > 0
        ? WINGS_SPEED_BONUS
        : 0;
    const targetSpeed =
      diff.forwardSpeed * biomeProfile.speedMultiplier * charPower.speedMultiplier + boostBonus;
    this.forwardSpeed = THREE.MathUtils.damp(this.forwardSpeed, targetSpeed, 4.5, dt);

    const wasRocketFlying = this.rocketTimer > 0;
    if (this.rocketTimer > 0) {
      this.rocketTimer = Math.max(0, this.rocketTimer - dt);
      if (this.rocketTimer <= 0 && wasRocketFlying) {
        this.invulnTimer = Math.max(this.invulnTimer, INVULNERABILITY_SEC);
        this.vy = -2.2;
        this.rabbitRig.rocketPack.visible = false;
      }
    }
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    if (this.wingsTimer > 0) this.wingsTimer = Math.max(0, this.wingsTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.demonIntroTimer > 0) this.demonIntroTimer = Math.max(0, this.demonIntroTimer - dt);
    if (this.demonState === 'close') {
      const demonTick = advanceDemonChaseTimer(this.demonState, this.demonCloseTimer, dt);
      this.demonCloseTimer = demonTick.nextTimerSec;
      if (demonTick.escaped) {
        this.demonState = 'far';
        this.audio.playDemonRoar('retreat');
        this.emitPrompt('powerup', 'ESCAPED THE DEMON!', 'Clean run! The demon dropped back behind you.', 2200);
        this.emitHud();
      }
    }

    // Animate active rider Magnet, Shield Bubble, Golden Wings & Thunder Overdrive auras
    this.rabbitRig.magnetAura.visible = this.magnetTimer > 0;
    if (this.magnetTimer > 0) {
      this.rabbitRig.magnetAura.rotation.y += dt * 4.5;
      const pulse = 1 + Math.sin(this.elapsedTime * 8) * 0.06;
      this.rabbitRig.magnetAura.scale.set(pulse, 1, pulse);
    }
    this.rabbitRig.shieldBubble.visible = this.shieldTimer > 0;
    if (this.shieldTimer > 0) {
      this.rabbitRig.shieldBubble.rotation.y -= dt * 2.4;
      this.rabbitRig.shieldBubble.rotation.z += dt * 1.1;
      const warnSpeed = this.shieldTimer < 2.2 ? 14 : 5.5;
      const sPulse = 1 + Math.sin(this.elapsedTime * warnSpeed) * 0.04;
      this.rabbitRig.shieldBubble.scale.setScalar(sPulse);
    }
    this.rabbitRig.gliderWings.visible = this.wingsTimer > 0;
    if (this.wingsTimer > 0) {
      const flapSpeed = this.isGrounded ? 6.5 : 13.5;
      const flapAmp = this.isGrounded ? 0.16 : 0.42;
      const flap = Math.sin(this.elapsedTime * flapSpeed) * flapAmp + (this.isGrounded ? 0.08 : 0.18);
      this.rabbitRig.gliderLeftWing.rotation.z = flap;
      this.rabbitRig.gliderRightWing.rotation.z = -flap;
      if (!this.isGrounded && Math.random() < 0.25) {
        this.spawnBurst(this.px, this.py + 0.72, this.pz + 0.4, 1, 0xfde047, 2.2);
      }
    }
    this.rabbitRig.overdriveAura.visible = this.overdriveTimer > 0;
    if (this.overdriveTimer > 0) {
      this.rabbitRig.overdriveAura.rotation.y += dt * 8.5;
      this.rabbitRig.overdriveAura.rotation.x = Math.sin(this.elapsedTime * 11) * 0.22;
      const oPulse = 1 + Math.sin(this.elapsedTime * 18) * 0.08;
      this.rabbitRig.overdriveAura.scale.setScalar(oPulse);
      if (Math.random() < 0.42) {
        this.spawnBurst(
          this.px + (Math.random() - 0.5) * 0.9,
          this.py + 0.5 + Math.random() * 0.5,
          this.pz + 0.2,
          1,
          Math.random() < 0.55 ? 0xfacc15 : 0xa855f7,
          4.2
        );
      }
    }
    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.combo = 1;
    }

    // Steering input (keyboard + swipe decay)
    let steerInput = 0;
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) steerInput -= 1;
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) steerInput += 1;

    const targetVx =
      steerInput * 14.5 * this.settings.steerSensitivity * biomeProfile.steerMultiplier * charPower.steerMultiplier +
      this.swipeSteerVelocity;
    if (Math.abs(targetVx - this.vx) > 9.5 && this.isGrounded) {
      this.audio.playSteerWhoosh(targetVx);
    }
    this.swipeSteerVelocity = THREE.MathUtils.damp(this.swipeSteerVelocity, 0, 12, dt);
    this.vx = THREE.MathUtils.damp(this.vx, targetVx, 14, dt);
    const canyonWind =
      biomeProfile.crosswindX > 0 && this.rocketTimer <= 0
        ? Math.sin(this.elapsedTime * 1.15) * biomeProfile.crosswindX
        : 0;
    const prevPx = this.px;
    const rawPx = this.px + (this.vx + canyonWind) * dt;
    const wallBounce = resolveTrackSideWallBounce(rawPx, this.vx, TRACK_HALF_WIDTH);
    this.px = wallBounce.resolvedX;
    if (wallBounce.bounced && this.rocketTimer <= 0) {
      this.vx = wallBounce.newVx;
      this.forwardSpeed = Math.max(15, this.forwardSpeed * 0.94);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.16);
      this.squashX = 0.86;
      this.squashY = 1.12;
      this.audio.playHit({
        kind: 'wall',
        pan: wallBounce.side * 0.82,
        speedNorm: 0.25,
      });
      this.spawnBurst(
        wallBounce.side * (TRACK_HALF_WIDTH + 0.1),
        this.py + 0.45,
        this.pz,
        8,
        this.currentBiome === 'lake' || this.currentBiome === 'pokhara' ? 0x7dd3fc : 0xfbbf24,
        5.0
      );
    }
    const prevPz = this.pz;
    this.pz -= this.forwardSpeed * dt;
    this.topSpeedKmh = Math.max(this.topSpeedKmh, Math.round(this.forwardSpeed * 3.1));

    // Gather active segments, ramps, roofs, gate pillars, obstacles (zero per-frame array allocations)
    const allSegs = this.scratchSegs;
    const allRamps = this.scratchRamps;
    const allRoofs = this.scratchRoofs;
    const allGatePillars = this.scratchGatePillars;
    const allObstacles = this.scratchObstacles;
    allSegs.length = 0;
    allRamps.length = 0;
    allRoofs.length = 0;
    allGatePillars.length = 0;
    allObstacles.length = 0;

    for (let i = 0; i < this.builtSegments.length; i++) {
      const bs = this.builtSegments[i];
      allSegs.push(bs.spec);
      for (let r = 0; r < bs.ramps.length; r++) allRamps.push(bs.ramps[r]);
      for (let rf = 0; rf < bs.roofs.length; rf++) allRoofs.push(bs.roofs[rf]);
      for (let gp = 0; gp < bs.gatePillars.length; gp++) allGatePillars.push(bs.gatePillars[gp]);
      for (let o = 0; o < bs.obstacles.length; o++) allObstacles.push(bs.obstacles[o].spec);
    }

    // Update current biome + trigger Himalayan bell chime on transition
    for (let i = 0; i < allSegs.length; i++) {
      const s = allSegs[i];
      if (this.pz <= s.zStart && this.pz >= s.zEnd) {
        if (s.biome !== this.currentBiome) {
          this.currentBiome = s.biome;
          this.audio.playBiomeChange();
          this.emitHud();
        }
        break;
      }
    }

    // Solid Bridge (Pul) Side Railing & Pylon Collision — keeps player bouncing off wooden guard rails!
    if (this.rocketTimer <= 0) {
      const bridgeOutcome = resolveBridgeRailCollision(
        prevPx,
        this.px,
        this.py,
        this.pz,
        PLAYER_RADIUS,
        allSegs,
        this.invulnTimer
      );
      if (bridgeOutcome.hitRail) {
        this.px = bridgeOutcome.resolvedX;
        this.vx = bridgeOutcome.bounceDir * Math.max(4.2, Math.abs(this.vx) * 0.45);
        this.squashX = 0.84;
        this.squashY = 1.14;
        this.spawnBurst(bridgeOutcome.impactX, this.py + 0.75, this.pz, 12, 0xd97706, 5.8);
        if (bridgeOutcome.shouldTakeHit && this.overdriveTimer <= 0) {
          const impactKmh = Math.round(this.forwardSpeed * 3.1);
          this.lastHitObstacleKind = 'fence';
          const caught = this.handleDemonChaseHit(
            'Bridge Railing',
            'Stay centered on the bridge or jump over the rail.',
            impactKmh,
            'fence',
            computeStereoPan(this.px, bridgeOutcome.impactX, 0.75),
            charPower
          );
          if (caught) return;
        }
      }
    }

    // Solid Country Gate Pillar Collision — deflects inward & counts as a bump when clipping edge posts!
    if (this.rocketTimer <= 0 && allGatePillars.length > 0) {
      const gateOutcome = resolveGatePillarCollision(
        this.px,
        this.py,
        this.pz,
        PLAYER_RADIUS,
        allGatePillars,
        this.invulnTimer
      );
      if (gateOutcome.hitPillar) {
        this.px = gateOutcome.resolvedX;
        this.vx = gateOutcome.bounceDir * Math.max(4.6, Math.abs(this.vx) * 0.5);
        this.squashX = 0.82;
        this.squashY = 1.16;
        this.spawnBurst(gateOutcome.hitPillar.x, this.py + 0.85, gateOutcome.hitPillar.z, 14, 0xfbbf24, 6.2);
        if (gateOutcome.shouldTakeHit && this.overdriveTimer <= 0) {
          const impactKmh = Math.round(this.forwardSpeed * 3.1);
          this.lastHitObstacleKind = 'stupa_pillar';
          const caught = this.handleDemonChaseHit(
            'Gate Pillar',
            'Stay inside the archway lane away from edge posts.',
            impactKmh,
            'stupa_pillar',
            computeStereoPan(this.px, gateOutcome.hitPillar.x, 0.85),
            charPower
          );
          if (caught) return;
        }
      }
    }

    // Support & Ramp Physics
    const support = resolveSupportHeight(this.px, this.py, this.pz, allSegs, allRamps, allRoofs);
    const wasGrounded = this.isGrounded;

    // Solid Wall Collision for rideable building/rooftop platforms (never clip inside walls!)
    if (this.rocketTimer <= 0 && allRoofs.length > 0) {
      const wallOutcome = resolveRoofWallCollision(
        prevPx,
        this.px,
        this.py,
        prevPz,
        this.pz,
        PLAYER_RADIUS,
        allRoofs,
        Boolean(support.onRamp),
        this.invulnTimer
      );
      if (wallOutcome.resolvedX !== this.px) {
        this.px = wallOutcome.resolvedX;
      }
      if (wallOutcome.sideDeflected) {
        this.vx *= 0.25;
      }
      if (wallOutcome.hitRoof) {
        const impactKmh = Math.round(this.forwardSpeed * 3.1);
        if (this.overdriveTimer > 0) {
          this.invulnTimer = Math.max(this.invulnTimer, 0.35);
          this.vy = Math.max(this.vy, 7.2);
          this.spawnBurst(this.px, this.py + 0.7, this.pz, 14, 0xfacc15, 7.0);
        } else {
          this.lastHitObstacleKind = 'stupa_pillar';
          const caught = this.handleDemonChaseHit(
            'Building Wall',
            'Use the boost ramp or steer around.',
            impactKmh,
            'wall',
            0,
            charPower
          );
          if (caught) return;
        }
      }
    }

    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (this.rocketTimer > 0) {
      // Aerial Rocket Jetpack Flight: soar high above gates, elevated viaducts, traffic, and chasms!
      this.py = THREE.MathUtils.damp(this.py, ROCKET_FLIGHT_ALTITUDE, 11.5, dt);
      this.vy = 0;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.airFlipAngle = 0;
      this.invulnTimer = Math.max(this.invulnTimer, 0.25);
      this.rabbitRig.rocketPack.visible = true;

      // Multi-stage supersonic flame flicker & rotational turbulence
      for (let f = 0; f < this.rabbitRig.rocketFlames.length; f++) {
        const flame = this.rabbitRig.rocketFlames[f];
        const flicker =
          0.88 +
          Math.sin(this.elapsedTime * 56 + f * 1.7) * 0.26 +
          Math.cos(this.elapsedTime * 34 + f * 0.9) * 0.16;
        flame.scale.set(0.9 + flicker * 0.18, 0.85 + flicker * 0.52, 0.9 + flicker * 0.18);
        flame.rotation.y = this.elapsedTime * (f % 2 === 0 ? 20 : -18) + f;
      }

      // Traveling Mach shock-diamond rings shooting down each thruster exhaust
      for (let r = 0; r < this.rabbitRig.rocketRings.length; r++) {
        const ring = this.rabbitRig.rocketRings[r];
        const phase = (this.elapsedTime * 4.8 + (r % 4) * 0.25 + Math.floor(r / 4) * 0.14) % 1;
        ring.position.y = -0.48 - phase * 1.05;
        const ringScale = 1.15 - phase * 0.5;
        ring.scale.set(ringScale, ringScale, 1 + Math.sin(this.elapsedTime * 42 + r) * 0.24);
        const rMat = ring.material as THREE.MeshBasicMaterial;
        rMat.opacity = Math.sin(phase * Math.PI) * 0.95;
      }

      // Pulsing combustion throat cores
      for (let g = 0; g < this.rabbitRig.rocketGlows.length; g++) {
        const glow = this.rabbitRig.rocketGlows[g];
        const pulse = 0.94 + Math.sin(this.elapsedTime * 64 + g * 1.5) * 0.22;
        glow.scale.set(pulse, pulse * 0.55, pulse);
      }

      // Twin-nozzle 4-tier realistic rocket exhaust trail: incandescent sparks, fireballs, swirling embers & smoke
      const bankOffsetX = -this.rollAngle * 0.18;
      for (const side of [-0.16, 0.16]) {
        const nx = this.px + side + bankOffsetX;
        const ny = this.py + 0.42;
        const nz = this.pz + 1.15;

        // Tier 1: Hot white/gold incandescent core sparks shooting down the exhaust jet
        this.spawnRocketParticle(
          nx + (Math.random() - 0.5) * 0.14,
          ny + (Math.random() - 0.5) * 0.1,
          nz,
          Math.random() < 0.5 ? 0xfef9c3 : 0xfacc15,
          (Math.random() - 0.5) * 2.2,
          -2.4 + (Math.random() - 0.5) * 1.1,
          12.0 + Math.random() * 4.5,
          0.56 + Math.random() * 0.28,
          0.26 + Math.random() * 0.12,
          1.2,
          -0.25
        );

        // Tier 2: Blazing crimson/orange fire embers billowing behind the plume tip
        this.spawnRocketParticle(
          nx + (Math.random() - 0.5) * 0.24,
          ny - 0.12 + (Math.random() - 0.5) * 0.14,
          nz + 0.46,
          Math.random() < 0.58 ? 0xf97316 : 0xdc2626,
          (Math.random() - 0.5) * 2.8,
          -1.6 + (Math.random() - 0.5) * 1.2,
          9.4 + Math.random() * 3.8,
          0.84 + Math.random() * 0.4,
          0.36 + Math.random() * 0.16,
          0.5,
          0.5
        );

        // Tier 3: Swirling glowing amber sparks peeling away from the flame core
        if (Math.random() < 0.85) {
          this.spawnRocketParticle(
            nx + (Math.random() - 0.5) * 0.36,
            ny - 0.2 + (Math.random() - 0.5) * 0.18,
            nz + 0.72,
            0xfb923c,
            (Math.random() - 0.5) * 4.6,
            0.3 + Math.random() * 2.1,
            6.5 + Math.random() * 2.5,
            0.42 + Math.random() * 0.22,
            0.44 + Math.random() * 0.18,
            6.5,
            -0.3
          );
        }

        // Tier 4: Thick buoyant warm-lit smoke puffs trailing behind fire plume
        if (Math.random() < 0.9) {
          this.spawnRocketParticle(
            nx + (Math.random() - 0.5) * 0.38,
            ny - 0.28,
            nz + 1.05,
            Math.random() < 0.28 ? 0xfdba74 : Math.random() < 0.55 ? 0xcbd5e1 : 0x94a3b8,
            (Math.random() - 0.5) * 3.0,
            0.8 + Math.random() * 1.4,
            4.8 + Math.random() * 2.2,
            1.02 + Math.random() * 0.52,
            0.64 + Math.random() * 0.26,
            -2.4,
            1.65
          );
        }
      }
    } else {
      this.rabbitRig.rocketPack.visible = false;

      // Jump evaluation (coyote + input buffer + Country & Hero jump modifier + Cat Double Jump + Golden Wings hop)
      const jumpEval = evaluateJump(this.vy, this.isGrounded, this.coyoteTimer, this.jumpBufferTimer);
      if (jumpEval.jumped) {
        this.vy = jumpEval.newVy * biomeProfile.jumpMultiplier * charPower.jumpMultiplier;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.isGrounded = false;
        this.airJumpsRemaining = charPower.extraAirJumps;
        this.squashX = 0.82;
        this.squashY = 1.22;
        this.audio.playJump();
        this.spawnBurst(this.px, this.py + 0.1, this.pz, 6, this.lastSurface === 'water' ? 0xe0f2fe : 0xfbbf24, 3.8);
      } else if (!this.isGrounded && this.jumpBufferTimer > 0 && this.airJumpsRemaining > 0) {
        this.airJumpsRemaining -= 1;
        this.vy = Math.max(JUMP_VELOCITY * 0.96 * biomeProfile.jumpMultiplier * charPower.jumpMultiplier, this.vy + 9.5);
        this.jumpBufferTimer = 0;
        this.airFlipAngle = Math.max(this.airFlipAngle, 0.01);
        this.squashX = 0.84;
        this.squashY = 1.2;
        this.audio.playJump();
        this.spawnBurst(this.px, this.py + 0.25, this.pz + 0.1, 10, 0xf59e0b, 5.2);
      } else if (this.wingsTimer > 0 && !this.isGrounded && this.jumpBufferTimer > 0 && this.py < 8.5) {
        this.vy = WINGS_AIR_HOP_VELOCITY;
        this.jumpBufferTimer = 0;
        this.squashX = 0.88;
        this.squashY = 1.15;
        this.audio.playJump();
        this.spawnBurst(this.px, this.py + 0.35, this.pz + 0.2, 8, 0xfde047, 4.5);
      }

      // Fast tuck / drop with S or ArrowDown; Country & Hero gravity feel + floaty glide descent with Golden Wings
      const fastDrop = this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS');
      const baseGrav = GRAVITY * biomeProfile.gravityMultiplier * charPower.gravityMultiplier;
      const grav =
        fastDrop && !this.isGrounded
          ? GRAVITY * 1.85
          : this.wingsTimer > 0 && !this.isGrounded && this.vy < 0
          ? baseGrav * WINGS_GLIDE_GRAVITY_SCALE
          : baseGrav;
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
            this.vy = Math.max(RAMP_LAUNCH_MIN_VY, slopeVy + 6.5) * Math.max(1, charPower.jumpMultiplier * 0.96);
            this.isGrounded = false;
            this.coyoteTimer = 0;
            this.airJumpsRemaining = charPower.extraAirJumps;
            if (ramp.isBoostPad) {
              this.boostTimer = Math.max(this.boostTimer, 1.35 * charPower.boostDurationMultiplier);
              this.boostCharge = Math.min(1, this.boostCharge + BOOST_CHARGE_RAMP * charPower.boostChargeMultiplier);
              this.audio.playBoost();
              this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
              this.spawnBurst(this.px, this.py + 0.2, this.pz, 12, 0xf59e0b, 6.5);
            } else {
              this.audio.playJump();
            }
          } else {
            this.isGrounded = true;
            this.coyoteTimer = COYOTE_TIME_SEC;
            this.airJumpsRemaining = charPower.extraAirJumps;
          }
        } else {
          this.vy = 0;
          this.isGrounded = true;
          this.coyoteTimer = COYOTE_TIME_SEC;
          this.airJumpsRemaining = charPower.extraAirJumps;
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
    }

    // Animate swimming/leaping river fish (macha) and wading/gliding white herons (bakula)
    this.updateRiverWildlife(dt);

    // Update Moving Obstacles (Chickens, Goats, Yaks, Cars, Motorbikes, Nepali Buses, Street Trains), Elevated Viaduct Trains & Collectibles
    for (let i = 0; i < this.builtSegments.length; i++) {
      const bs = this.builtSegments[i];
      for (let t = 0; t < bs.animatedTrains.length; t++) {
        const tr = bs.animatedTrains[t];
        tr.mesh.position.x += tr.speed * dt;
        if (tr.speed > 0 && tr.mesh.position.x > tr.maxX) tr.mesh.position.x = tr.minX;
        else if (tr.speed < 0 && tr.mesh.position.x < tr.minX) tr.mesh.position.x = tr.maxX;
      }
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
          const isVehicle = s.kind === 'bus' || s.kind === 'car' || s.kind === 'bike' || s.kind === 'train';
          item.mesh.rotation.y = isVehicle ? (s.vx > 0 ? 0 : Math.PI) : s.vx > 0 ? -Math.PI / 2 : Math.PI / 2;

          if (!isVehicle && (s.kind === 'chicken' || s.kind === 'goat' || s.kind === 'yak')) {
            item.mesh.position.y = Math.abs(Math.sin(this.elapsedTime * 11 + s.id)) * 0.075;
          }

          // Horn & animal call telegraph when approaching crossing hazards
          const distToObs = Math.abs(this.pz - s.z);
          if (!s.telegraphTriggered) {
            if (s.kind === 'train' && distToObs < 46) {
              s.telegraphTriggered = true;
              this.audio.playTrainHorn();
            } else if (s.kind === 'bus' && distToObs < 42) {
              s.telegraphTriggered = true;
              this.audio.playBusHorn();
            } else if (s.kind === 'car' && distToObs < 36) {
              s.telegraphTriggered = true;
              this.audio.playCarHorn();
            } else if (s.kind === 'bike' && distToObs < 34) {
              s.telegraphTriggered = true;
              this.audio.playBikeHorn();
            } else if ((s.kind === 'chicken' || s.kind === 'goat' || s.kind === 'yak') && distToObs < 26) {
              s.telegraphTriggered = true;
              this.audio.playAnimalCue(s.kind);
            }
          }
        }
      }

      // Spin collectibles, apply active Coin Magnet / Momo passive aura pull & check pickup
      const pickupRadiusBonus =
        (this.rocketTimer > 0 ? 2.25 : this.overdriveTimer > 0 ? 1.6 : this.boostTimer > 0 ? 0.95 : 0.65) +
        biomeProfile.pickupRadiusBonus +
        charPower.pickupRadiusBonus;
      const magnetActive = this.magnetTimer > 0 || charPower.passiveMagnetPullRadius > 0;
      const activeMagnetRadius =
        this.magnetTimer > 0
          ? MAGNET_PULL_RADIUS + (charPower.passiveMagnetPullRadius > 0 ? 2.0 : 0)
          : charPower.passiveMagnetPullRadius;
      const coinMultiplier = this.overdriveTimer > 0 ? 2 : 1;
      const equipMult = charPower.equipmentDurationMultiplier;
      const maxHearts = MAX_HEARTS + charPower.bonusMaxHearts;
      for (let c = 0; c < bs.collectibles.length; c++) {
        const col = bs.collectibles[c];
        if (col.spec.collected || col.spec.z > this.pz + 10) continue;
        // Skip cosmetic rotation & bobbing on far-ahead collectibles beyond clear view
        if (col.spec.z < this.pz - 190) continue;
        col.mesh.rotation.y += dt * (col.spec.kind === 'diamond' ? 2.15 : 2.8);

        const pull = stepMagnetPull(this.px, this.py, this.pz, col.spec, dt, magnetActive, activeMagnetRadius);
        if (pull.pulled) {
          col.spec.x = pull.x;
          col.spec.y = pull.y;
          col.spec.z = pull.z;
          col.mesh.position.set(pull.x, pull.y, pull.z);
        } else {
          const bobAmp = col.spec.kind === 'diamond' ? 0.22 : 0.12;
          const bobSpeed = col.spec.kind === 'diamond' ? 3.2 : 4.0;
          col.mesh.position.y = col.spec.y + Math.sin(this.elapsedTime * bobSpeed + col.spec.id) * bobAmp;
        }

        if (checkCollectiblePickup(this.px, this.py, this.pz, col.spec, pickupRadiusBonus)) {
          col.spec.collected = true;
          col.mesh.visible = false;
          if (col.spec.kind === 'rocket') {
            const dur = ROCKET_FLIGHT_DURATION_SEC * equipMult;
            this.rocketTimer = dur;
            this.boostTimer = 0;
            this.invulnTimer = Math.max(this.invulnTimer, 0.6);
            this.vy = 10;
            this.isGrounded = false;
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
            this.rabbitRig.rocketPack.visible = true;
            this.audio.playRocketLaunch();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 22, 0xf97316, 8.5);
            this.emitPrompt('powerup', `ROCKET FLIGHT · ${dur.toFixed(1)}s`, 'Soaring high above traffic, gates & chasms!', 2500);
            this.emitHud();
          } else if (col.spec.kind === 'nitro') {
            this.boostCharge = 1;
            const maxBoost = TURBO_BOOST_DURATION_SEC * charPower.boostDurationMultiplier;
            if (this.boostTimer > 0) {
              this.boostTimer = Math.min(maxBoost, this.boostTimer + 1.8 * charPower.boostDurationMultiplier);
            }
            this.audio.playNitroPickup();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 16, 0x38bdf8, 6.8);
            this.emitPrompt('powerup', 'NITRO FULL · READY!', 'Double-tap or press Boost for a high-speed surge.', 2400);
            this.emitHud();
          } else if (col.spec.kind === 'magnet') {
            const dur = MAGNET_DURATION_SEC * equipMult;
            this.magnetTimer = dur;
            this.rabbitRig.magnetAura.visible = true;
            this.audio.playMagnetPickup();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 18, 0xfacc15, 7.2);
            this.emitPrompt('powerup', `COIN MAGNET · ${dur.toFixed(1)}s`, 'Pulling nearby coins & crystals (Diamonds need manual grab).', 2400);
            this.emitHud();
          } else if (col.spec.kind === 'shield') {
            const dur = SHIELD_DURATION_SEC * Math.max(charPower.shieldDurationMultiplier, equipMult);
            this.shieldTimer = dur;
            this.rabbitRig.shieldBubble.visible = true;
            this.audio.playShieldPickup();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 18, 0x22d3ee, 7.2);
            this.emitPrompt('powerup', `SHIELD BUBBLE · ${dur.toFixed(1)}s`, 'Absorbs 1 direct crash and protects your heart!', 2400);
            this.emitHud();
          } else if (col.spec.kind === 'wings') {
            const dur = WINGS_DURATION_SEC * equipMult;
            this.wingsTimer = dur;
            this.rabbitRig.gliderWings.visible = true;
            this.vy = Math.max(this.vy, WINGS_AIR_HOP_VELOCITY * 0.7);
            this.isGrounded = false;
            this.audio.playWingsPickup();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 20, 0xfde047, 7.5);
            this.emitPrompt('powerup', `GOLDEN WINGS · ${dur.toFixed(1)}s`, 'Floaty glide & extra mid-air hops over hazards!', 2400);
            this.emitHud();
          } else if (col.spec.kind === 'lightning') {
            const dur = OVERDRIVE_DURATION_SEC * equipMult;
            this.overdriveTimer = dur;
            this.rabbitRig.overdriveAura.visible = true;
            this.invulnTimer = Math.max(this.invulnTimer, 0.45);
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
            this.audio.playOverdrivePickup();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 22, 0xa855f7, 8.2);
            this.emitPrompt('powerup', `OVERDRIVE 2× · ${dur.toFixed(1)}s`, 'Smash through obstacles safely & earn double coins!', 2500);
            this.emitHud();
          } else if (col.spec.kind === 'heart') {
            this.demonState = 'far';
            this.demonCloseTimer = 0;
            this.audio.playHeart();
            this.audio.playDemonRoar('retreat');
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 14, 0xf43f5e, 5.8);
            this.emitPrompt('powerup', 'DEMON REPELLED!', 'Charm pushed the chasing demon far back!', 2500);
            this.emitHud();
          } else if (col.spec.kind === 'diamond') {
            this.diamonds += 1;
            this.bankedDiamondsThisRun = this.diamonds;
            const milestoneDist =
              col.spec.milestoneDistance ?? this.diamonds * DIAMOND_MILESTONE_INTERVAL_M;
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
            this.audio.playCrystal();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 26, 0x22d3ee, 8.2);
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 12, 0xfef9c3, 6.2);
            this.emitHud();
            this.callbacks.onMilestoneDiamond?.(1, milestoneDist);
          } else if (col.spec.kind === 'crystal') {
            this.coins += (3 + biomeProfile.crystalBonusCoins + charPower.crystalBonusCoins) * coinMultiplier;
            this.boostCharge = Math.min(
              1,
              this.boostCharge +
                BOOST_CHARGE_CRYSTAL * biomeProfile.boostChargeMultiplier * charPower.boostChargeMultiplier
            );
            this.combo = Math.min(5, this.combo + 1);
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboDecayTimer = 3.2 * biomeProfile.comboDecayMultiplier * charPower.comboDecayMultiplier;
            this.audio.playCrystal();
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 12, 0x38bdf8, 5.5);
          } else {
            this.coinPickupCounter += 1;
            this.coins += computeCoinPickupReward(this.coinPickupCounter, coinMultiplier, charPower);
            this.boostCharge = Math.min(
              1,
              this.boostCharge +
                BOOST_CHARGE_COIN * biomeProfile.boostChargeMultiplier * charPower.boostChargeMultiplier
            );
            this.combo = Math.min(5, this.combo + (this.comboDecayTimer > 0 ? 1 : 0));
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboDecayTimer = 2.6 * biomeProfile.comboDecayMultiplier * charPower.comboDecayMultiplier;
            this.audio.playCoin(this.combo, {
              pan: computeStereoPan(this.px, col.spec.x, 0.62),
              isBonus: this.coinPickupCounter % 10 === 0,
            });
            this.spawnBurst(col.spec.x, col.spec.y, col.spec.z, 7, 0xfbbf24, 4.2);
          }
        }
      }
    }

    // Evaluate Obstacle Collisions & Near Misses (swept mid-sample prevents tunneling at high speed!)
    const travelDist = Math.abs(prevPz - this.pz);
    let colOutcome = evaluateObstacleCollisions(
      this.px,
      this.py,
      this.pz,
      PLAYER_RADIUS,
      allObstacles,
      this.invulnTimer
    );
    if (!colOutcome.hitObstacle && travelDist > 0.75) {
      const midOutcome = evaluateObstacleCollisions(
        this.px,
        this.py,
        (prevPz + this.pz) * 0.5,
        PLAYER_RADIUS,
        allObstacles,
        this.invulnTimer
      );
      if (midOutcome.hitObstacle) {
        colOutcome = midOutcome;
      } else if (!colOutcome.nearMissObstacle && midOutcome.nearMissObstacle) {
        colOutcome = midOutcome;
      }
    }

    if (colOutcome.hitObstacle) {
      const hitSpec = colOutcome.hitObstacle;
      const obsLabel = getObstacleDisplayName(hitSpec.kind);
      const obsTip = getObstacleCounterTip(hitSpec.kind);
      const impactKmh = Math.round(this.forwardSpeed * 3.1);
      hitSpec.hit = true;
      if (this.overdriveTimer > 0) {
        for (let i = 0; i < this.builtSegments.length; i++) {
          const found = this.builtSegments[i].obstacles.find((o) => o.spec.id === hitSpec.id);
          if (found) {
            found.mesh.visible = false;
            if (found.warningMesh) found.warningMesh.visible = false;
            break;
          }
        }
        this.nearMissCount += 1;
        this.combo = Math.min(5, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboDecayTimer = 3.0;
        this.hitstopTimer = 0.025;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        this.audio.playObstacleSmash({
          kind: hitSpec.kind,
          pan: computeStereoPan(this.px, hitSpec.x, 0.72),
          speedNorm: Math.min(1, Math.max(0, (this.forwardSpeed - 16) / 30)),
        });
        this.spawnBurst(hitSpec.x, hitSpec.y + 0.8, hitSpec.z, 22, 0xfacc15, 9.2);
        this.spawnBurst(hitSpec.x, hitSpec.y + 0.8, hitSpec.z, 14, 0xa855f7, 7.8);
        this.emitPrompt('powerup', `SMASHED ${obsLabel.toUpperCase()}!`, `Overdrive protected you · Combo x${this.combo}`, 1800);
      } else {
        this.lastHitObstacleKind = hitSpec.kind;
        const caught = this.handleDemonChaseHit(
          obsLabel,
          obsTip,
          impactKmh,
          hitSpec.kind,
          computeStereoPan(this.px, hitSpec.x, 0.72),
          charPower
        );
        if (caught) return;
      }
    } else if (colOutcome.nearMissObstacle) {
      const dodgedLabel = getObstacleDisplayName(colOutcome.nearMissObstacle.kind);
      colOutcome.nearMissObstacle.nearMissed = true;
      this.nearMissCount += 1;
      this.boostCharge = Math.min(
        1,
        this.boostCharge +
          BOOST_CHARGE_NEAR_MISS * biomeProfile.nearMissChargeMultiplier * charPower.nearMissChargeMultiplier
      );
      this.combo = Math.min(5, this.combo + 1);
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.comboDecayTimer = 3.0 * biomeProfile.comboDecayMultiplier * charPower.comboDecayMultiplier;
      this.audio.playNearMiss({
        playerX: this.px,
        obstacleX: colOutcome.nearMissObstacle.x,
        speedNorm: Math.min(1, Math.max(0, (this.forwardSpeed - 16) / 30)),
        combo: this.combo,
        obstacleKind: colOutcome.nearMissObstacle.kind,
      });
      this.spawnBurst(this.px, this.py + 0.4, this.pz, 6, 0x38bdf8, 4.5);
      this.emitPrompt('info', `CLOSE SHAVE! +NITRO`, `Dodged ${dodgedLabel} · Combo x${this.combo}`, 1600);
    }

    // Check collisions with swimming/river water animals (fish, turtle, frog, otter, dolphin, gharial)
    if (this.checkWaterAnimalHits(charPower)) {
      return;
    }

    // Continuous wake particles when sliding fast on ground
    if (this.isGrounded && Math.random() < (this.boostTimer > 0 ? 0.95 : 0.48)) {
      const pColor =
        this.boostTimer > 0
          ? 0x38bdf8
          : this.lastSurface === 'water'
          ? 0xe0f2fe
          : this.lastSurface === 'grass'
          ? 0xf59e0b
          : 0xbae6fd;
      this.spawnBurst(this.px + (Math.random() - 0.5) * 0.5, this.py + 0.12, this.pz + 0.5, 1, pColor, 2.8);
    }

    // Update Rabbit & Sled Rig Transforms + Squash & Stretch (keep upright, joyful Y-spin on big air!)
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    const targetRoll = -this.vx * 0.032;
    this.rollAngle = THREE.MathUtils.damp(this.rollAngle, targetRoll, 12, dt);

    const airPitch =
      this.rocketTimer > 0
        ? 0.18
        : this.isGrounded
        ? support.onRamp
          ? 0.24
          : 0
        : THREE.MathUtils.clamp(this.vy * 0.025, -0.22, 0.32);

    this.rabbitRig.root.position.set(this.px, this.py, this.pz);
    this.rabbitRig.root.rotation.set(
      airPitch,
      this.rocketTimer <= 0 && !this.isGrounded && this.airFlipAngle > 0
        ? Math.min(Math.PI * 2, this.airFlipAngle)
        : 0,
      this.rollAngle
    );
    this.rabbitRig.root.scale.set(this.squashX, this.squashY, 1 / Math.sqrt(this.squashX * this.squashY));
    this.rabbitRig.rabbitGroup.rotation.x = 0;

    // Invulnerability flicker (stay solid & clear while flying on Rocket Jetpack!)
    this.rabbitRig.root.visible =
      this.rocketTimer > 0 || this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;

    this.animateRabbitLimbs(dt, this.forwardSpeed, this.isGrounded);
    this.updateDemonChaser(dt);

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

    // Update shared warning stripe pulse once per frame instead of per obstacle
    const warnPulse = 0.18 + Math.abs(Math.sin(this.elapsedTime * 7)) * 0.22;
    this.warningMats.train.opacity = warnPulse + 0.04;
    this.warningMats.bus.opacity = warnPulse;
    this.warningMats.car.opacity = warnPulse * 0.9;
    this.warningMats.bike.opacity = warnPulse * 0.9;

    // Stream endless segments & amortize GPU buffer disposal across frames (zero single-frame hitches)
    while (this.builtSegments.length > 0 && this.builtSegments[0].spec.zEnd > this.pz + 38) {
      const old = this.builtSegments.shift()!;
      this.scene.remove(old.group);
      this.enqueueDisposeTree(old.group);
    }
    let spawnedThisFrame = false;
    while (this.builtSegments.length < 5) {
      this.spawnNextSegment();
      spawnedThisFrame = true;
    }
    if (!spawnedThisFrame && this.pendingDisposeMeshes.length > 0) {
      this.flushDisposeQueue(16);
    }
    // Automatically adapt 2D->3D LOD thresholds to maintain smooth mobile frame rates
    this.lodQuality.update(dt);

    // Keep distant Himalayan range, sky dome & directional shadow box centered with player Z
    this.mountainRange.position.z = this.pz;
    this.skyDome.position.z = this.pz;
    if (this.dirLight.castShadow) {
      // Snap shadow camera center to world-space texel increments to prevent swimming/shimmering shadow edges
      const texelWorld = 48 / 1024;
      const snapX = Math.round(this.px / texelWorld) * texelWorld;
      const snapZ = Math.round(this.pz / texelWorld) * texelWorld;
      this.dirLight.position.set(snapX + 24, 36, snapZ + 18);
      this.dirLight.target.position.set(snapX, 0, snapZ - 14);
      this.dirLight.target.updateMatrixWorld();
    }

    // Animate water texture scroll & shaders
    this.textures.waterMap.offset.y -= dt * 0.32;
    this.textures.waterNormal.offset.y -= dt * 0.24;
    this.textures.waterNormal.offset.x += dt * 0.04;
    this.skyMat.uniforms.uTime.value = this.elapsedTime;
    for (let i = 0; i < this.waterShaderRefs.length; i++) {
      this.waterShaderRefs[i].uniforms.uTime.value = this.elapsedTime;
    }

    // Camera Chase + FOV Speed Kick + Trauma Shake
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    this.applyCameraTransform(dt);

    // Particles, 3D Weather & Audio
    this.updateWeatherSystem(dt);
    this.updateParticles(dt);
    this.audio.updateSlideLoop(
      true,
      this.forwardSpeed,
      this.lastSurface,
      this.isGrounded,
      this.boostTimer > 0 || this.rocketTimer > 0
    );
    this.audio.updateRocketLoop(this.rocketTimer > 0, this.boostTimer > 0);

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

    // Sculpted V-ears stream back gracefully with speed, bounce on jumps & flutter in wind
    const windFlutter = this.weather === 'windy' ? 1.7 : 1.0;
    const earStream =
      0.16 +
      speedNorm * 0.36 +
      (this.weather === 'windy' ? 0.14 : 0) +
      Math.sin(this.elapsedTime * 18 * windFlutter) * 0.07 * windFlutter;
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

    // Fluttering Dhaka scarf tail (whips fast in Himalayan wind gusts)
    this.rabbitRig.scarfTail.rotation.x =
      Math.PI / 2 - 0.12 + Math.sin(this.elapsedTime * 24 * windFlutter) * 0.18 * windFlutter;
    this.rabbitRig.scarfTail.rotation.z =
      Math.cos(this.elapsedTime * 17 * windFlutter) * 0.22 * windFlutter - this.vx * 0.02;
  }

  private applyCameraTransform(dt: number): void {
    const aspect = this.camera.aspect || 1;
    const isPortrait = aspect < 0.85;
    const baseFov = this.getEffectiveBaseFov(isPortrait);
    const speedRatio = Math.max(0, (this.forwardSpeed - BASE_FORWARD_SPEED) / 34);
    const targetFov =
      baseFov +
      speedRatio * 10 +
      (this.rocketTimer > 0
        ? 10
        : this.overdriveTimer > 0
        ? 8
        : this.boostTimer > 0
        ? 7
        : this.wingsTimer > 0
        ? 4
        : 0);
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.002) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.demonState === 'caught') {
      const p = Math.min(1, this.demonEatElapsed / DEMON_EAT_DURATION_SEC);
      const easeOrbit = 1 - Math.pow(1 - Math.min(1, p * 1.2), 3);
      // Smooth dramatic low-angle slow-mo shot framing full dragon wings, roaring flame torrent & charring hero!
      const orbitAngle = THREE.MathUtils.lerp(0.92, Math.PI * 0.64, easeOrbit);
      const blastZoom = Math.sin(Math.min(1, Math.max(0, (p - 0.14) / 0.62)) * Math.PI) * 0.45;
      const dist = (isPortrait ? 11.4 : 9.85) - p * 0.40 - blastZoom;
      const demonZ = this.pz + this.demonOffsetZ;
      _v3A.set(
        this.demonX + Math.sin(orbitAngle) * dist,
        4.15 - easeOrbit * 0.45 - blastZoom * 0.18,
        demonZ - 1.85 + Math.cos(orbitAngle) * dist
      );
      this.camPos.lerp(_v3A, 1 - Math.exp(-5.5 * dt));
      _v3B.set(this.demonX, 2.55 + Math.max(0, this.py * 0.22), demonZ - 2.05);
      this.camLook.lerp(_v3B, 1 - Math.exp(-7.5 * dt));
    } else {
      const camY = isPortrait ? 5.15 : 4.7;
      const camZOffset = isPortrait ? 8.9 : 8.6;
      const altitudeLift = this.rocketTimer > 0 ? this.py * 0.92 : Math.max(0, this.py * 0.55);
      _v3A.set(this.px * 0.65, camY + altitudeLift, this.pz + camZOffset);
      this.camPos.lerp(_v3A, 1 - Math.exp(-9 * dt));

      _v3B.set(
        this.px * 0.45,
        1.45 + (this.rocketTimer > 0 ? this.py * 0.78 : this.py * 0.45),
        this.pz - (isPortrait ? 15.5 : 14)
      );
      this.camLook.lerp(_v3B, 1 - Math.exp(-12 * dt));
    }

    this.camera.position.copy(this.camPos);
    if (this.settings.cameraShake && this.cameraTrauma > 0) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.65;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.lookAt(this.camLook);
    this.camera.rotation.z += -this.rollAngle * 0.22;
  }

  private emitPrompt(tone: GamePromptTone, title: string, detail: string, durationMs = 2200): void {
    this.promptSeq += 1;
    this.callbacks.onGamePrompt?.({
      id: this.promptSeq,
      tone,
      title,
      detail,
      durationMs,
    });
  }

  private triggerGameOver(cause: 'obstacles' | 'chasm' | 'demon'): void {
    if (cause === 'chasm') {
      const impactKmh = Math.round(this.forwardSpeed * 3.1);
      this.lastHitSpeedKmh = impactKmh;
      this.emitPrompt(
        'danger',
        'FELL INTO RIVER CHASM!',
        `Missed the wooden bridge at ${impactKmh} km/h · Jump early before gaps.`,
        2800
      );
    }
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
      diamonds: this.diamonds,
      score,
      bestScore: this.bestScore,
      maxCombo: this.maxCombo,
      nearMissCount: this.nearMissCount,
      isNewBest: dist > prevBestDist && dist > 0,
      causeOfEnd: cause,
      lastHitObstacleKind: cause === 'obstacles' || cause === 'demon' ? this.lastHitObstacleKind : null,
      lastHitSpeedKmh: this.lastHitSpeedKmh || Math.round(this.forwardSpeed * 3.1),
      topSpeedKmh: Math.max(this.topSpeedKmh, Math.round(this.forwardSpeed * 3.1)),
    };

    if (cause === 'demon') {
      this.endBeatTimer = DEMON_EAT_DURATION_SEC;
      this.cameraTrauma = 1.0;
      this.audio.setMusicMode('gameover');
      this.audio.playDemonCatchEat();
    } else {
      this.endBeatTimer = 0.48;
      this.cameraTrauma = 0.9;
      this.audio.setMusicMode('gameover');
      this.audio.playGameOver();
    }
    this.emitHud();
  }

  private emitHud(): void {
    const dist = Math.max(0, Math.round(-this.pz));
    const score = computeScore(dist, this.coins, this.nearMissCount);
    const charPower = getCharacterPowerProfile(this.selectedCharacter);
    const equipMult = charPower.equipmentDurationMultiplier;
    const hazardWarning =
      this.gameState === 'playing'
        ? detectUpcomingHazardWarning(
            this.px,
            this.py,
            this.pz,
            this.forwardSpeed,
            this.scratchSegs,
            this.scratchObstacles,
            this.rocketTimer > 0 || this.overdriveTimer > 0
          )
        : null;
    this.callbacks.onHudUpdate({
      distance: dist,
      bestDistance: Math.max(this.bestDistance, dist),
      coins: this.coins,
      diamonds: this.diamonds,
      combo: this.combo,
      hearts: this.demonState === 'close' ? 1 : this.demonState === 'caught' ? 0 : 2,
      maxHearts: 2,
      demonState: this.demonState,
      demonCloseSec: this.demonCloseTimer,
      demonCloseDurationSec: this.demonCloseDuration,
      demonIntroActive: this.demonIntroTimer > 0,
      boostCharge: this.boostCharge,
      isBoosting: this.boostTimer > 0,
      boostRemainingSec: this.boostTimer,
      boostDurationSec: TURBO_BOOST_DURATION_SEC * charPower.boostDurationMultiplier,
      isRocketFlying: this.rocketTimer > 0,
      rocketRemainingSec: this.rocketTimer,
      rocketDurationSec: ROCKET_FLIGHT_DURATION_SEC * equipMult,
      isMagnetActive: this.magnetTimer > 0,
      magnetRemainingSec: this.magnetTimer,
      magnetDurationSec: MAGNET_DURATION_SEC * equipMult,
      hasShield: this.shieldTimer > 0,
      shieldRemainingSec: this.shieldTimer,
      shieldDurationSec: SHIELD_DURATION_SEC * Math.max(charPower.shieldDurationMultiplier, equipMult),
      isWingsActive: this.wingsTimer > 0,
      wingsRemainingSec: this.wingsTimer,
      wingsDurationSec: WINGS_DURATION_SEC * equipMult,
      isOverdriveActive: this.overdriveTimer > 0,
      overdriveRemainingSec: this.overdriveTimer,
      overdriveDurationSec: OVERDRIVE_DURATION_SEC * equipMult,
      biome: this.currentBiome,
      characterId: this.selectedCharacter,
      weather: this.weather,
      score,
      bestScore: Math.max(this.bestScore, score),
      nearMissCount: this.nearMissCount,
      speedKmh: Math.round(this.forwardSpeed * 3.1),
      hazardWarning,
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
    for (const seg of this.builtSegments) {
      this.scene.remove(seg.group);
      this.disposeObjectTree(seg.group);
    }
    this.builtSegments = [];
    this.flushDisposeQueue();
    this.bankHillGeos.clear();
    this.groundSlabGeo = null;
    this.curbSlabGeo = null;
    this.disposeObjectTree(this.rabbitRig.root);
    invalidateModelTextureCaches();
    resetProgressiveLodCache();
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.scene.environment = null;
    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    this.contactShadow.geometry.dispose();
    (this.contactShadow.material as THREE.Material).dispose();
    this.textures.dispose();
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
    this.trailGeo.dispose();
    this.trailMat.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.weatherMesh.geometry.dispose();
    this.weatherMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
