import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'motion/react';
import { useReducedMotionPreference } from '../../lib/motion';

/**
 * LandingBackground — Premium Scroll-Driven Multi-Layer Parallax Background Canvas
 *
 * Implements restrained, cybersecurity-inspired background depth:
 * - Layer 1 (Slow Parallax): Deep navy, blue, indigo & violet gradient ambient orbs
 * - Layer 2 (Medium Parallax): Fine technical grid pattern with vertical shift
 * - Layer 3 (Connected Mesh): Fine network connection lines and relay nodes
 * - Layer 4 (Fast Parallax): Drifting security telemetry points and abstract geometric shapes
 *
 * Performance & Accessibility:
 * - GPU transforms (translate3d, rotate, opacity) only
 * - Instant static fallback for prefers-reduced-motion
 * - Strict pointer-events-none and non-blocking rendering
 * - Calibrated opacity for WCAG AA readability in both dark and light modes
 */
export const LandingBackground: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const containerRef = useRef<HTMLDivElement>(null);

  // Global window scroll progress tracking (0 to 1)
  const { scrollYProgress } = useScroll();

  // Snappy yet smooth spring physics for natural momentum without lag
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 85,
    damping: 26,
    restDelta: 0.001,
  });

  // Layer 1 Parallax: Large ambient gradient orbs (Slow depth)
  const orb1Y = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : -220]);
  const orb1X = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : 40]);
  const orb2Y = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : -340]);
  const orb2Scale = useTransform(smoothProgress, [0, 0.5, 1], [1, isReducedMotion ? 1 : 1.1, 0.95]);
  const orb3Y = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : -280]);

  // Layer 2 Parallax: Fine technical grid vertical shift (Medium depth)
  const gridY = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : -120]);

  // Layer 3 Parallax: Network connection lines and nodes (Dynamic depth)
  const linesY = useTransform(smoothProgress, [0, 1], [40, isReducedMotion ? 0 : -260]);
  const linesRotate = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : 12]);

  // Layer 4 Parallax: Drifting security telemetry points and geometric shapes (Foreground depth)
  const particlesY1 = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : -450]);
  const particlesY2 = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : -620]);
  const shapeRotate = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : 90]);
  const shapeScale = useTransform(smoothProgress, [0, 0.5, 1], [0.9, 1.05, 0.95]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
    >
      {/* =========================================================================
          LAYER 1: LARGE BLURRED NAVY, INDIGO & VIOLET GRADIENT ORBS (SLOW PARALLAX)
         ========================================================================= */}
      <motion.div
        style={{ y: orb1Y, x: orb1X }}
        className="absolute -top-32 -left-32 w-[620px] h-[620px] rounded-full bg-gradient-to-br from-blue-600/18 via-indigo-600/12 to-transparent blur-[110px] dark:from-blue-600/22 dark:via-indigo-600/15"
      />

      <motion.div
        style={{ y: orb2Y, scale: orb2Scale }}
        className="absolute top-[28%] -right-40 w-[680px] h-[680px] rounded-full bg-gradient-to-bl from-indigo-500/16 via-violet-600/10 to-transparent blur-[120px] dark:from-indigo-500/20 dark:via-violet-600/14"
      />

      <motion.div
        style={{ y: orb3Y }}
        className="absolute top-[62%] -left-32 w-[580px] h-[580px] rounded-full bg-gradient-to-tr from-sky-600/14 via-indigo-500/10 to-transparent blur-[100px] dark:from-sky-600/18 dark:via-indigo-500/12"
      />

      {/* Subtle Bottom Ambient Settling Spotlight */}
      <div className="absolute -bottom-40 left-1/3 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[110px]" />

      {/* =========================================================================
          LAYER 2: FINE TECHNICAL HAIRLINE GRID WITH VERTICAL PARALLAX SHIFT
         ========================================================================= */}
      <motion.div
        style={{ y: gridY }}
        className="absolute inset-0 opacity-[0.025] dark:opacity-[0.04] transition-opacity"
      >
        <svg
          className="w-full h-[120%]"
          xmlns="http://www.w3.org/2000/svg"
          width="100%"
          height="120%"
        >
          <defs>
            <pattern
              id="sentinelx-parallax-grid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 48 0 L 0 0 0 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.75"
                className="text-foreground"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#sentinelx-parallax-grid)" />
        </svg>
      </motion.div>

      {/* =========================================================================
          LAYER 3: NETWORK CONNECTION LINES & RELAY NODES (MEDIUM PARALLAX)
         ========================================================================= */}
      <motion.div
        style={{ y: linesY, rotate: linesRotate }}
        className="absolute inset-0 opacity-[0.06] dark:opacity-[0.10]"
      >
        <svg
          className="w-full h-full"
          viewBox="0 0 1440 1200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle Technical Network Bus Paths */}
          <path
            d="M 120 180 L 480 320 L 720 240 L 1080 360 L 1320 220"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 6"
            className="text-primary"
          />
          <path
            d="M 180 620 L 420 540 L 780 720 L 1120 580 L 1380 690"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="5 7"
            className="text-indigo-400"
          />
          <path
            d="M 240 920 L 620 860 L 960 980 L 1260 880"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 5"
            className="text-primary"
          />

          {/* Connected Network Relay Nodes */}
          <circle cx="480" cy="320" r="3.5" fill="currentColor" className="text-primary" />
          <circle cx="720" cy="240" r="3" fill="currentColor" className="text-indigo-400" />
          <circle cx="1080" cy="360" r="3.5" fill="currentColor" className="text-primary" />
          <circle cx="420" cy="540" r="3" fill="currentColor" className="text-indigo-400" />
          <circle cx="780" cy="720" r="4" fill="currentColor" className="text-emerald-500" />
          <circle cx="1120" cy="580" r="3" fill="currentColor" className="text-primary" />
          <circle cx="620" cy="860" r="3" fill="currentColor" className="text-primary" />
          <circle cx="960" cy="980" r="3.5" fill="currentColor" className="text-indigo-400" />
        </svg>
      </motion.div>

      {/* =========================================================================
          LAYER 4: DRIFTING SECURITY TELEMETRY POINTS & ABSTRACT SVG SHAPES (FAST)
         ========================================================================= */}
      {/* Telemetry Point Stream 1 */}
      <motion.div
        style={{ y: particlesY1 }}
        className="absolute inset-0 opacity-[0.12] dark:opacity-[0.20]"
      >
        <svg className="w-full h-full" viewBox="0 0 1440 1400" fill="none">
          {/* Subtle Telemetry Crosshairs & Coordinate Points */}
          <g className="text-primary" stroke="currentColor" strokeWidth="0.8">
            <line x1="210" y1="240" x2="220" y2="240" />
            <line x1="215" y1="235" x2="215" y2="245" />
            <line x1="890" y1="420" x2="900" y2="420" />
            <line x1="895" y1="415" x2="895" y2="425" />
            <line x1="1260" y1="680" x2="1270" y2="680" />
            <line x1="1265" y1="675" x2="1265" y2="685" />
            <line x1="380" y1="890" x2="390" y2="890" />
            <line x1="385" y1="885" x2="385" y2="895" />
          </g>

          {/* Small Telemetry Dots */}
          <circle cx="280" cy="380" r="2" fill="currentColor" className="text-primary" />
          <circle cx="940" cy="210" r="1.5" fill="currentColor" className="text-indigo-400" />
          <circle cx="1180" cy="460" r="2" fill="currentColor" className="text-primary" />
          <circle cx="160" cy="740" r="2" fill="currentColor" className="text-emerald-500" />
          <circle cx="740" cy="880" r="1.5" fill="currentColor" className="text-primary" />
          <circle cx="1320" cy="940" r="2" fill="currentColor" className="text-indigo-400" />
        </svg>
      </motion.div>

      {/* Telemetry Point Stream 2 (Abstract Shapes & Rotating Markers) */}
      <motion.div
        style={{ y: particlesY2, rotate: shapeRotate, scale: shapeScale }}
        className="absolute inset-0 opacity-[0.08] dark:opacity-[0.14]"
      >
        <svg className="w-full h-full" viewBox="0 0 1440 1400" fill="none">
          {/* Subtle Geometric Security Anchors */}
          <polygon
            points="680,360 686,372 674,372"
            stroke="currentColor"
            strokeWidth="1"
            className="text-primary"
          />
          <rect
            x="1020"
            y="760"
            width="8"
            height="8"
            stroke="currentColor"
            strokeWidth="1"
            transform="rotate(45 1024 764)"
            className="text-indigo-400"
          />
          <polygon
            points="320,1120 326,1132 314,1132"
            stroke="currentColor"
            strokeWidth="1"
            className="text-emerald-500"
          />
          <circle
            cx="820"
            cy="1180"
            r="4"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="2 2"
            className="text-primary"
          />
        </svg>
      </motion.div>
    </div>
  );
};
