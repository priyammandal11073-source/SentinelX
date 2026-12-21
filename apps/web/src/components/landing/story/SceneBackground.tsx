import React from 'react';
import { MotionValue, motion, useTransform } from 'motion/react';
import { SceneConfig } from './storyboard';

import { useTheme } from '../../../context/ThemeContext';
import { BeatScrollRange } from './CinematicCamera';

export type SceneRange = BeatScrollRange;

export interface SceneBackgroundProps {
  scene: SceneConfig;
  index: number;
  totalScenes: number;
  range: SceneRange;
  progress: MotionValue<number>;
  isReduced: boolean;
  isFirst?: boolean;
  eagerLoad?: boolean;
}

/**
 * SceneBackground — Renders one full-bleed photographic layer inside the pinned sticky stage.
 * Uses real DOM-measured scroll ranges so incoming scenes crossfade cleanly over outgoing
 * scenes without dark dips, ghosting, or permanent will-change hints.
 */
export const SceneBackground: React.FC<SceneBackgroundProps> = ({
  scene,
  index,
  totalScenes,
  range,
  progress,
  isReduced,
  isFirst = false,
  eagerLoad = false,
}) => {
  const isLast = index === totalScenes - 1;

  const enterStart = Math.max(0, range.enterStart);
  const enterEnd = Math.max(enterStart + 0.0001, range.enterEnd);
  const exitEnd = Math.min(1, Math.max(enterEnd + 0.0002, range.exitEnd));

  const opacityInput = isFirst ? [0, 1] : [enterStart, enterEnd, 1];
  const opacityOutput = isFirst ? [1, 1] : [0, 1, 1];
  const opacity = useTransform(progress, opacityInput, opacityOutput);

  const localMid = isFirst
    ? Math.min(exitEnd * 0.5, 0.08)
    : isLast
    ? Math.min(1, enterEnd + (1 - enterEnd) * 0.5)
    : (enterEnd + exitEnd) / 2;

  const camStart = isFirst ? 0 : enterStart;
  const camMid = Math.max(camStart + 0.0001, localMid);
  const camEnd = isLast ? 1 : Math.max(camMid + 0.0001, exitEnd);

  const scale = useTransform(progress, [camStart, camMid, camEnd], scene.camera.scale);
  const x = useTransform(progress, [camStart, camMid, camEnd], scene.camera.x);
  const y = useTransform(progress, [camStart, camMid, camEnd], scene.camera.y);

  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const scrimBase = isDark ? '23,20,22' : '247,241,232';
  const scrimTop = isDark ? 0.66 : 0.72;
  const scrimBottom = isDark ? 0.82 : 0.78;

  const desktopScrim =
    scene.scrimSide === 'right'
      ? `linear-gradient(270deg, rgba(${scrimBase},0.94) 0%, rgba(${scrimBase},0.78) 42%, rgba(${scrimBase},${isDark ? 0.18 : 0.22}) 74%, rgba(${scrimBase},0.32) 100%)`
      : scene.scrimSide === 'center'
      ? `radial-gradient(ellipse at center, rgba(${scrimBase},${isDark ? 0.62 : 0.72}) 0%, rgba(${scrimBase},${isDark ? 0.82 : 0.84}) 72%, rgba(${scrimBase},0.95) 100%)`
      : `linear-gradient(90deg, rgba(${scrimBase},0.94) 0%, rgba(${scrimBase},0.78) 42%, rgba(${scrimBase},${isDark ? 0.14 : 0.18}) 76%, rgba(${scrimBase},0.30) 100%)`;

  return (
    <motion.div
      aria-hidden="true"
      className="absolute inset-0"
      style={{ opacity, zIndex: index + 1 }}
    >
      {/* Full-bleed photograph with camera pan / zoom / parallax */}
      <motion.div
        className="absolute inset-[-3%]"
        style={isReduced ? undefined : { scale, x, y }}
      >
        <img
          src={scene.image}
          alt={scene.imageAlt}
          loading={isFirst || eagerLoad ? 'eager' : 'lazy'}
          decoding={isFirst ? 'sync' : 'async'}
          className="h-full w-full object-cover select-none"
          style={{ objectPosition: scene.camera.objectPosition }}
        />
      </motion.div>

      {/* Directional charcoal legibility scrim */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: desktopScrim }} />

      {/* Mobile / narrow viewport extra veil for sharp text contrast over subject */}
      <div
        className="absolute inset-0 pointer-events-none md:hidden"
        style={{
          background: `linear-gradient(180deg, rgba(${scrimBase},0.60) 0%, rgba(${scrimBase},0.72) 55%, rgba(${scrimBase},0.82) 100%)`,
        }}
      />

      {/* Top/Bottom vignette for calm header and chapter transition blending */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `linear-gradient(180deg, rgba(${scrimBase},${scrimTop}) 0%, transparent 18%, transparent 80%, rgba(${scrimBase},${scrimBottom}) 100%)`,
        }}
      />
    </motion.div>
  );
};
