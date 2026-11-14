import React from 'react';
import { motion, MotionValue, useTransform } from 'motion/react';
import { useReducedMotionPreference } from '../../../lib/motion';

export interface DepthGraphicProps {
  progress: MotionValue<number>;
  className?: string;
}

/**
 * DepthGraphic — Dimensional SVG security graphics with multi-depth vector nodes
 * Visual elements approach the camera and rotate in 3D perspective as user scrolls
 */
export const DepthGraphic: React.FC<DepthGraphicProps> = ({
  progress,
  className = '',
}) => {
  const isReducedMotion = useReducedMotionPreference();

  // Multi-tier depth transforms
  const backgroundRotate = useTransform(progress, [0, 1], [0, isReducedMotion ? 0 : 45]);
  const foregroundScale = useTransform(progress, [0, 1], [1, isReducedMotion ? 1 : 1.4]);
  const foregroundZ = useTransform(progress, [0, 1], [0, isReducedMotion ? 0 : 180]);
  const foregroundOpacity = useTransform(progress, [0, 0.7, 1], [0.85, 1, 0.1]);

  return (
    <div
      style={{ perspective: 1000, transformStyle: 'preserve-3d' }}
      className={`relative select-none pointer-events-none overflow-visible ${className}`}
      aria-hidden="true"
    >
      {/* Background Rotating Technical Perimeter */}
      <motion.svg
        style={{ rotate: backgroundRotate }}
        viewBox="0 0 600 600"
        className="w-full h-full opacity-30 dark:opacity-40"
      >
        <circle
          cx="300"
          cy="300"
          r="260"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 8"
          className="text-primary/40"
        />
        <circle
          cx="300"
          cy="300"
          r="190"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeDasharray="2 6"
          className="text-indigo-400/30"
        />
        {/* Cardinal tick marks */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
          const rad = (angle * Math.PI) / 180;
          const x1 = 300 + Math.cos(rad) * 250;
          const y1 = 300 + Math.sin(rad) * 250;
          const x2 = 300 + Math.cos(rad) * 270;
          const y2 = 300 + Math.sin(rad) * 270;
          return (
            <line
              key={angle}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-primary/60"
            />
          );
        })}
      </motion.svg>

      {/* Midground Approaching Vector Network */}
      <motion.div
        style={{
          scale: foregroundScale,
          z: foregroundZ,
          opacity: foregroundOpacity,
        }}
        className="absolute inset-0 flex items-center justify-center will-change-transform"
      >
        <svg viewBox="0 0 400 400" className="w-[85%] h-[85%]">
          {/* Constellation pathways */}
          <path
            d="M 80 120 L 200 70 L 320 140 L 280 280 L 120 290 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            className="text-primary/50"
          />
          <path
            d="M 200 70 L 200 200 L 80 120 M 200 200 L 320 140 M 200 200 L 280 280 M 200 200 L 120 290"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeDasharray="3 3"
            className="text-sky-400/40"
          />

          {/* Node hubs */}
          <circle cx="80" cy="120" r="4.5" className="fill-primary" />
          <circle cx="200" cy="70" r="4.5" className="fill-primary" />
          <circle cx="320" cy="140" r="4.5" className="fill-indigo-500" />
          <circle cx="280" cy="280" r="4.5" className="fill-primary" />
          <circle cx="120" cy="290" r="4.5" className="fill-indigo-500" />
          <circle cx="200" cy="200" r="6" className="fill-primary ring-2 ring-primary/30" />
        </svg>
      </motion.div>
    </div>
  );
};
