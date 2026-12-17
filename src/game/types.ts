export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type CharacterId =
  | 'rabbit'
  | 'mouse'
  | 'cat'
  | 'penguin'
  | 'dog'
  | 'cow'
  | 'red_panda';

export type BiomeType =
  | 'lake'
  | 'pokhara'
  | 'mustang'
  | 'kathmandu'
  | 'everest'
  | 'chitwan'
  | 'lumbini';

export type SurfaceType = 'water' | 'grass' | 'stone' | 'wood' | 'roof' | 'void';

export interface ShopCharacterItem {
  id: CharacterId;
  name: string;
  subtitle: string;
  cost: number;
  accent: string;
}

export interface ShopLocationItem {
  id: BiomeType;
  name: string;
  subtitle: string;
  cost: number;
  accent: string;
}

export interface PlayerProgress {
  bestDistance: number;
  bestScore: number;
  coinsBank: number;
  unlockedCharacters: CharacterId[];
  selectedCharacter: CharacterId;
  unlockedLocations: BiomeType[];
  selectedLocation: BiomeType;
}

export interface HudSnapshot {
  distance: number;
  bestDistance: number;
  coins: number;
  combo: number;
  hearts: number;
  maxHearts: number;
  boostCharge: number; // 0 to 1
  isBoosting: boolean;
  biome: BiomeType;
  score: number;
  bestScore: number;
  nearMissCount: number;
  speedKmh: number;
}

export interface RunSummary {
  distance: number;
  bestDistance: number;
  coins: number;
  score: number;
  bestScore: number;
  maxCombo: number;
  nearMissCount: number;
  isNewBest: boolean;
  causeOfEnd: 'obstacles' | 'chasm';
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

export interface CollectibleSpec {
  id: number;
  kind: 'coin' | 'heart' | 'crystal';
  x: number;
  y: number;
  z: number;
  radius: number;
  collected: boolean;
}
