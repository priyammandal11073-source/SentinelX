import React from 'react';
import { motion, MotionValue, useTransform } from 'motion/react';
import { useReducedMotionPreference } from '../../../lib/motion';

export interface ParallaxLayerProps {
  progress: MotionValue<number>;
  speed?: number; // e.g. 0.2 (slow background), 1.0 (normal), 1.5 (fast foreground)
  direction?: 'up' | 'down' | 'approach';
  scaleRange?: [number, number];
  opacityRange?: [number, number];
  rotateRange?: [number, number];
  zRange?: [number, number];
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * ParallaxLayer — GPU-accelerated spatial depth layer
 * Supports standard vertical parallax and "approach" zoom parallax (moving towards the viewer)
 */
export const ParallaxLayer: React.FC<ParallaxLayerProps> = ({
  progress,
  speed = 0.5,
  direction = 'up',
  scaleRange,
  opacityRange,
  rotateRange,
  zRange,
  className = '',
  style = {},
  children,
}) => {
  const isReducedMotion = useReducedMotionPreference();

  // Vertical displacement based on speed factor
  const yDistance = 200 * speed * (direction === 'down' ? 1 : -1);
  const y = useTransform(progress, [0, 1], [0, isReducedMotion ? 0 : yDistance]);

  // Optional Scale transform (e.g. approaching viewer)
  const defaultScale: [number, number] = direction === 'approach' ? [0.9, 1.35] : [1, 1];
  const scale = useTransform(
    progress,
    [0, 1],
    isReducedMotion ? [1, 1] : (scaleRange || defaultScale)
  );

  // Optional Opacity fade
  const defaultOpacity: [number, number] = direction === 'approach' ? [0.7, 0] : [1, 1];
  const opacity = useTransform(
    progress,
    [0, 1],
    isReducedMotion ? [1, 1] : (opacityRange || defaultOpacity)
  );

  // Optional Rotation
  const rotate = useTransform(
    progress,
    [0, 1],
    isReducedMotion ? [0, 0] : (rotateRange || [0, 0])
  );

  // Optional 3D Z translation
  const z = useTransform(
    progress,
    [0, 1],
    isReducedMotion ? [0, 0] : (zRange || [0, 0])
  );

  return (
    <motion.div
      style={{
        y,
        scale,
        opacity,
        rotate,
        z,
        transformStyle: 'preserve-3d',
        ...style,
      }}
      className={`pointer-events-none will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
};

