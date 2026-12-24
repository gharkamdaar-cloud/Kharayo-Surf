export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type WeatherType = 'sunny' | 'windy' | 'rainy';

export type CharacterId =
  | 'rabbit'
  | 'mouse'
  | 'cat'
  | 'penguin'
  | 'dog'
  | 'cow'
  | 'red_panda';

export type TubeId =
  | 'classic'
  | 'lotus'
  | 'tiger'
  | 'rainbow'
  | 'glacier'
  | 'dragon'
  | 'racing'
  | 'galaxy';

export type BiomeType =
  | 'lake'
  | 'city'
  | 'pokhara'
  | 'mustang'
  | 'kathmandu'
  | 'everest'
  | 'chitwan'
  | 'lumbini'
  | 'china'
  | 'america'
  | 'india';

export type SurfaceType = 'water' | 'grass' | 'stone' | 'wood' | 'roof' | 'void';

export interface ShopCharacterItem {
  id: CharacterId;
  name: string;
  subtitle: string;
  cost: number;
  accent: string;
}

export interface ShopTubeItem {
  id: TubeId;
  name: string;
  subtitle: string;
  detailSpec: string;
  tier: 'starter' | 'classic' | 'diamond';
  cost: number;
  diamondCost: number;
  accent: string;
  secondaryAccent: string;
}

export interface ShopLocationItem {
  id: BiomeType;
  name: string;
  subtitle: string;
  country: 'Nepal' | 'Metro' | 'China' | 'America' | 'India';
  cost: number;
  diamondCost: number;
  accent: string;
}

export interface DiamondPackItem {
  id: 'pouch' | 'bag' | 'chest' | 'vault';
  name: string;
  subtitle: string;
  diamonds: number;
  priceNpr: number;
  accent: string;
  bonusLabel?: string;
}

export type PaymentMethod = 'esewa' | 'bank_transfer';

export type PaymentOrderStatus = 'pending_verification' | 'approved' | 'rejected';

export interface PaymentOrderRecord {
  orderId: string;
  userId: string;
  userName: string;
  packId: DiamondPackItem['id'];
  packName: string;
  diamonds: number;
  amountNpr: number;
  paymentMethod: PaymentMethod;
  referenceId: string;
  senderInfo: string;
  status: PaymentOrderStatus;
  adminNote: string;
  reviewedBy: string;
  createdAtMs: number;
  reviewedAtMs: number;
}

export interface PaymentGatewayConfig {
  esewaGatewayEnabled: boolean;
  esewaEnv: 'uat' | 'prod';
  esewaDisplayId: string;
  esewaAccountName: string;
  bankConfigured: boolean;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankBranch: string;
}

export interface PlayerProgress {
  bestDistance: number;
  bestScore: number;
  coinsBank: number;
  diamondsBank: number;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  unlockedLocations: BiomeType[];
  selectedLocation: BiomeType;
  unlockedTubes: TubeId[];
  selectedTube: TubeId;
}

export type GamePromptTone = 'danger' | 'warning' | 'powerup' | 'info' | 'milestone';

export interface GamePromptEvent {
  id: number;
  tone: GamePromptTone;
  title: string;
  detail: string;
  durationMs: number;
}

export interface HazardWarningSpec {
  kind: 'obstacle' | 'chasm';
  obstacleKind?: ObstacleKind;
  label: string;
  action: string;
  distanceM: number;
}

export type DemonChaseState = 'far' | 'close' | 'caught';

export interface HudSnapshot {
  distance: number;
  bestDistance: number;
  coins: number;
  diamonds: number;
  combo: number;
  hearts: number;
  maxHearts: number;
  demonState: DemonChaseState;
  demonCloseSec: number;
  demonCloseDurationSec: number;
  demonIntroActive?: boolean;
  boostCharge: number; // 0 to 1
  isBoosting: boolean;
  boostRemainingSec: number;
  boostDurationSec: number;
  isRocketFlying: boolean;
  rocketRemainingSec: number;
  rocketDurationSec: number;
  isMagnetActive: boolean;
  magnetRemainingSec: number;
  magnetDurationSec: number;
  hasShield: boolean;
  shieldRemainingSec: number;
  shieldDurationSec: number;
  isWingsActive: boolean;
  wingsRemainingSec: number;
  wingsDurationSec: number;
  isOverdriveActive: boolean;
  overdriveRemainingSec: number;
  overdriveDurationSec: number;
  biome: BiomeType;
  characterId: CharacterId;
  weather: WeatherType;
  score: number;
  bestScore: number;
  nearMissCount: number;
  speedKmh: number;
  hazardWarning?: HazardWarningSpec | null;
}

export interface RunSummary {
  distance: number;
  bestDistance: number;
  coins: number;
  diamonds?: number;
  score: number;
  bestScore: number;
  maxCombo: number;
  nearMissCount: number;
  isNewBest: boolean;
  causeOfEnd: 'obstacles' | 'chasm' | 'demon';
  lastHitObstacleKind?: ObstacleKind | null;
  lastHitSpeedKmh?: number;
  topSpeedKmh?: number;
}

export interface TrackSegmentSpec {
  id: number;
  zStart: number; // world z (starts at 0 and goes negative as player moves forward along -Z)
  zEnd: number;   // zEnd < zStart
  length: number;
  biome: BiomeType;
  hasChasm: boolean;
  chasmZStart?: number;
  chasmZEnd?: number;
  bridgeX?: number;
  bridgeWidth?: number;
}

export interface RampSpec {
  id: number;
  x: number;
  y: number;
  z: number; // center Z
  width: number;
  length: number;
  height: number;
  isBoostPad: boolean;
}

export interface RoofPlatformSpec {
  id: number;
  x: number;
  y: number; // top surface height
  z: number; // center Z
  width: number;
  length: number;
}

export type ObstacleKind =
  | 'haystack'
  | 'boulder'
  | 'fence'
  | 'chicken'
  | 'goat'
  | 'yak'
  | 'bus'
  | 'car'
  | 'bike'
  | 'train'
  | 'stupa_pillar';

export interface ObstacleSpec {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  vx: number; // lateral velocity for roaming animals or crossing buses
  minX: number;
  maxX: number;
  hit: boolean;
  nearMissed: boolean;
  telegraphTriggered: boolean;
}

export type EquipmentKind = 'rocket' | 'nitro' | 'magnet' | 'shield' | 'wings' | 'lightning';

export interface CollectibleSpec {
  id: number;
  kind: 'coin' | 'heart' | 'crystal' | 'diamond' | EquipmentKind;
  x: number;
  y: number;
  z: number;
  radius: number;
  collected: boolean;
  milestoneDistance?: number;
}

export type MusicTrackId = 'coastal' | 'synth' | 'off';

export type GraphicsQuality = 'high' | 'balanced' | 'performance';

export interface GameSettings {
  muted: boolean;
  musicTrack: MusicTrackId;
  musicVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  graphicsQuality: GraphicsQuality;
  brightness: number;
  fov: number;
  cameraShake: boolean;
  autoWeather: boolean;
  showControlHints: boolean;
  steerSensitivity: number;
}

