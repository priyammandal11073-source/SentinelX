import * as THREE from 'three';

export type InfiniteEnvironmentTheme = 'dark' | 'light';

export interface EnvironmentPalette {
  /** Base canvas backdrop color (hex) */
  background: number;
  /** Exponential fog color (hex) */
  fog: number;
  /** Exponential fog density */
  fogDensity: number;
  /** Restrained crimson primary accent */
  redPrimary: number;
  /** Deeper crimson secondary accent */
  redDeep: number;
  /** Subtle grid line base color */
  gridMinor: number;
  /** Grid major subdivision line color */
  gridMajor: number;
  /** Neutral cool slate node/link accent */
  slateAccent: number;
  /** Data stream packet core color */
  streamCore: number;
  /** Opacity multiplier calibrated for contrast */
  gridOpacity: number;
  particleOpacity: number;
  nodeLinkOpacity: number;
  streamOpacity: number;
}

export interface QualityProfile {
  isMobile: boolean;
  isLowTier: boolean;
  maxPixelRatio: number;
  particleCount: number;
  networkNodeCount: number;
  dataStreamCount: number;
}

export interface EnvironmentSubsystem {
  readonly group: THREE.Group;
  update(delta: number, elapsed: number, isReducedMotion: boolean): void;
  setTheme(palette: EnvironmentPalette, isDark: boolean): void;
  dispose(): void;
}

export interface SentinelXInfiniteEnvironmentProps {
  /** Optional extra CSS classes for outer container */
  className?: string;
  /** Intensity scalar (0.0 to 1.5, default 1.0) */
  intensity?: number;
  /** Scroll/flow speed multiplier (default 1.0) */
  speedMultiplier?: number;
  /** Disable animation loop externally if needed */
  paused?: boolean;
}

export const DARK_ENVIRONMENT_PALETTE: EnvironmentPalette = {
  background: 0x050609,
  fog: 0x06060b,
  fogDensity: 0.0115,
  redPrimary: 0xff2d2d,
  redDeep: 0x991b22,
  gridMinor: 0x3b4866,
  gridMajor: 0xd92626,
  slateAccent: 0x64748b,
  streamCore: 0xff453a,
  gridOpacity: 0.92,
  particleOpacity: 0.92,
  nodeLinkOpacity: 0.78,
  streamOpacity: 0.90,
};

export const LIGHT_ENVIRONMENT_PALETTE: EnvironmentPalette = {
  background: 0xf7f6f2,
  fog: 0xf7f6f2,
  fogDensity: 0.0125,
  redPrimary: 0xd72517,
  redDeep: 0xa3261d,
  gridMinor: 0xc2bfb4,
  gridMajor: 0xd72517,
  slateAccent: 0x64748b,
  streamCore: 0xe52d20,
  gridOpacity: 0.48,
  particleOpacity: 0.55,
  nodeLinkOpacity: 0.42,
  streamOpacity: 0.52,
};

export function resolveQualityProfile(viewportWidth: number): QualityProfile {
  const isMobile = viewportWidth < 768;
  const hwThreads = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 8) : 8;
  const isLowTier = isMobile || hwThreads <= 4;

  return {
    isMobile,
    isLowTier,
    maxPixelRatio: isMobile ? 1.25 : 1.75,
    particleCount: isMobile ? 140 : isLowTier ? 210 : 320,
    networkNodeCount: isMobile ? 22 : isLowTier ? 30 : 42,
    dataStreamCount: isMobile ? 24 : isLowTier ? 36 : 52,
  };
}
