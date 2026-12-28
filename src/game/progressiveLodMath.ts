export type LodLevel = 'far2d' | 'mid25d' | 'close3d';

export type AdaptiveQualityTier = 'low' | 'medium' | 'high';

export type LodAssetKind =
  | 'conifer'
  | 'broadleaf'
  | 'palm'
  | 'nepaliHouse'
  | 'stupa'
  | 'pagoda'
  | 'tajPavilion'
  | 'tower';

export interface LodThresholds {
  /** Distance below which full Level 3 realistic 3D is shown exclusively. */
  closeEnd: number;
  /** Distance above which Level 2 (2.5D depth parallax) finishes fading in over close3d. */
  midStart: number;
  /** Distance below which Level 2 (2.5D depth parallax) is shown exclusively. */
  midEnd: number;
  /** Distance above which Level 1 (2D photo card) finishes taking over exclusively. */
  farStart: number;
  /** Hard distance occlusion cutoff beyond fog horizon. */
  cullDist: number;
}

export interface LodBlendState {
  level: LodLevel;
  culledByDistance: boolean;
  showFar2d: boolean;
  showMid25d: boolean;
  showClose3d: boolean;
  far2dOpacity: number;
  mid25dOpacity: number;
  /** Normalized 0..1 intensity of 2.5D depth-map parallax relief. */
  depthStrength: number;
  enableCloseShadows: boolean;
}

export const DEFAULT_LOD_THRESHOLDS: Record<LodAssetKind, LodThresholds> = {
  conifer: { closeEnd: 52, midStart: 70, midEnd: 102, farStart: 132, cullDist: 280 },
  broadleaf: { closeEnd: 52, midStart: 70, midEnd: 102, farStart: 132, cullDist: 280 },
  palm: { closeEnd: 50, midStart: 68, midEnd: 100, farStart: 128, cullDist: 280 },
  nepaliHouse: { closeEnd: 62, midStart: 82, midEnd: 118, farStart: 148, cullDist: 300 },
  stupa: { closeEnd: 66, midStart: 88, midEnd: 124, farStart: 154, cullDist: 310 },
  pagoda: { closeEnd: 66, midStart: 88, midEnd: 124, farStart: 154, cullDist: 310 },
  tajPavilion: { closeEnd: 68, midStart: 90, midEnd: 126, farStart: 156, cullDist: 310 },
  tower: { closeEnd: 68, midStart: 92, midEnd: 132, farStart: 164, cullDist: 330 },
};

export const QUALITY_TIER_SCALE: Record<AdaptiveQualityTier, number> = {
  low: 0.68,
  medium: 0.85,
  high: 1.0,
};

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

export function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Computes seamless progressive 2D -> 2.5D depth parallax -> 3D blend weights.
 * Uses overlay dissolve (mid25d dissolves over close3d; far2d dissolves over mid25d)
 * so multi-material 3D objects never need per-instance material cloning or cause flicker.
 */
export function computeLodBlendState(
  distance: number,
  thresholds: LodThresholds,
  qualityScale = 1.0,
  allowShadows = true
): LodBlendState {
  const s = Math.max(0.45, Math.min(1.4, qualityScale));
  const closeEnd = thresholds.closeEnd * s;
  const midStart = Math.max(closeEnd + 4, thresholds.midStart * s);
  const midEnd = Math.max(midStart + 4, thresholds.midEnd * s);
  const farStart = Math.max(midEnd + 4, thresholds.farStart * s);
  const cullDist = Math.max(farStart + 20, thresholds.cullDist);

  if (distance > cullDist) {
    return {
      level: 'far2d',
      culledByDistance: true,
      showFar2d: false,
      showMid25d: false,
      showClose3d: false,
      far2dOpacity: 0,
      mid25dOpacity: 0,
      depthStrength: 0,
      enableCloseShadows: false,
    };
  }

  if (distance <= closeEnd) {
    return {
      level: 'close3d',
      culledByDistance: false,
      showFar2d: false,
      showMid25d: false,
      showClose3d: true,
      far2dOpacity: 0,
      mid25dOpacity: 0,
      depthStrength: 1,
      enableCloseShadows: allowShadows,
    };
  }

  if (distance < midStart) {
    const t = smoothstep01((distance - closeEnd) / (midStart - closeEnd));
    return {
      level: t > 0.5 ? 'mid25d' : 'close3d',
      culledByDistance: false,
      showFar2d: false,
      showMid25d: t > 0.02,
      showClose3d: true,
      far2dOpacity: 0,
      mid25dOpacity: t,
      depthStrength: 1.0 - t * 0.12,
      enableCloseShadows: allowShadows && t < 0.35,
    };
  }

  if (distance <= midEnd) {
    // Gradually increase 2.5D depth parallax strength as player moves closer across mid-range
    const closeness = 1 - clamp01((distance - midStart) / Math.max(1, midEnd - midStart));
    return {
      level: 'mid25d',
      culledByDistance: false,
      showFar2d: false,
      showMid25d: true,
      showClose3d: false,
      far2dOpacity: 0,
      mid25dOpacity: 1,
      depthStrength: 0.45 + closeness * 0.45,
      enableCloseShadows: false,
    };
  }

  if (distance < farStart) {
    const t = smoothstep01((distance - midEnd) / (farStart - midEnd));
    return {
      level: t > 0.5 ? 'far2d' : 'mid25d',
      culledByDistance: false,
      showFar2d: t > 0.02,
      showMid25d: true,
      showClose3d: false,
      far2dOpacity: t,
      mid25dOpacity: 1,
      depthStrength: (1 - t) * 0.45,
      enableCloseShadows: false,
    };
  }

  return {
    level: 'far2d',
    culledByDistance: false,
    showFar2d: true,
    showMid25d: false,
    showClose3d: false,
    far2dOpacity: 1,
    mid25dOpacity: 0,
    depthStrength: 0,
    enableCloseShadows: false,
  };
}

/**
 * Automatically adjusts rendering LOD tier based on rolling frame-time EMA.
 * Uses asymmetric thresholds and cooldown hysteresis to prevent flickering between tiers.
 */
export class AdaptiveQualityController {
  private emaFrameMs = 16.6;
  private cooldownSec = 0;
  private tier: AdaptiveQualityTier;

  constructor(initialTier: AdaptiveQualityTier = 'high') {
    this.tier = initialTier;
  }

  public getTier(): AdaptiveQualityTier {
    return this.tier;
  }

  public getThresholdScale(): number {
    return QUALITY_TIER_SCALE[this.tier];
  }

  public getSmoothedFrameMs(): number {
    return this.emaFrameMs;
  }

  public setTier(tier: AdaptiveQualityTier): void {
    this.tier = tier;
    this.cooldownSec = 1.5;
  }

  public update(dtSec: number): AdaptiveQualityTier {
    if (!Number.isFinite(dtSec) || dtSec <= 0 || dtSec > 0.5) return this.tier;
    const frameMs = dtSec * 1000;
    this.emaFrameMs = this.emaFrameMs * 0.92 + frameMs * 0.08;

    if (this.cooldownSec > 0) {
      this.cooldownSec = Math.max(0, this.cooldownSec - dtSec);
      return this.tier;
    }

    if (this.emaFrameMs > 28 && this.tier === 'high') {
      this.tier = 'medium';
      this.cooldownSec = 2.0;
    } else if (this.emaFrameMs > 38 && this.tier === 'medium') {
      this.tier = 'low';
      this.cooldownSec = 2.5;
    } else if (this.emaFrameMs < 21 && this.tier === 'low') {
      this.tier = 'medium';
      this.cooldownSec = 3.0;
    } else if (this.emaFrameMs < 18.2 && this.tier === 'medium') {
      this.tier = 'high';
      this.cooldownSec = 3.5;
    }

    return this.tier;
  }
}

export interface LodFrameStats {
  total: number;
  visible: number;
  culled: number;
  far2d: number;
  mid25d: number;
  close3d: number;
  tier: AdaptiveQualityTier;
  thresholdScale: number;
}
