import React from 'react';

export interface SentinelIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
  className?: string;
  filled?: boolean;
}

export type SentinelIcon = React.FC<SentinelIconProps>;
export type LucideIcon = SentinelIcon;

export function createSentinelIcon(
  displayName: string,
  paths: React.ReactNode,
  filledPaths?: React.ReactNode
): SentinelIcon {
  const IconComponent: SentinelIcon = ({
    size = 24,
    strokeWidth = 1.75,
    className = '',
    filled = false,
    ...props
  }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {filled && filledPaths ? filledPaths : paths}
    </svg>
  );
  IconComponent.displayName = displayName;
  return IconComponent;
}

/**
 * Sample 1 — Adaptive Segmented Color-Blocking Icon
 * Uses currentColor with stepped planar opacities (1.0 / 0.68 / 0.45) and
 * transparent evenodd cutouts so every icon maintains the bold chamfered
 * two-tone SentinelX geometry with guaranteed contrast on any surface
 * (light/dark cards, glass, solid crimson/ivory CTAs, and status badges).
 */
export function createAdaptiveSegmentedIcon(
  displayName: string,
  glyph: React.ReactNode
): SentinelIcon {
  const IconComponent: SentinelIcon = ({
    size = 24,
    className = '',
    filled: _filled,
    strokeWidth: _strokeWidth,
    ...props
  }: SentinelIconProps) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <g transform="translate(128 128) scale(1.52) translate(-128 -128)">{glyph}</g>
    </svg>
  );
  IconComponent.displayName = displayName;
  return IconComponent;
}
