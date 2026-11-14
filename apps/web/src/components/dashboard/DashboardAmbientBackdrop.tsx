import React from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { useReducedMotionPreference } from '../../lib/motion';

/**
 * DashboardAmbientBackdrop
 *
 * Restrained, non-interactive ambient Detection Core sphere & network constellation
 * positioned behind the top-right header & KPI area.
 * Features scroll-linked parallax (subtle translation & rotation) respecting prefers-reduced-motion.
 */
export const DashboardAmbientBackdrop: React.FC = () => {
  const isReduced = useReducedMotionPreference();
  const { scrollY } = useScroll();

  // Scroll-linked smooth parallax
  const translateY = useTransform(scrollY, [0, 1000], [0, isReduced ? 0 : 80]);
  const rotateAngle = useTransform(scrollY, [0, 1000], [0, isReduced ? 0 : 25]);
  const sphereScale = useTransform(scrollY, [0, 1000], [1, isReduced ? 1 : 1.05]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 right-0 w-full max-w-4xl h-[520px] overflow-hidden z-0 select-none opacity-20 dark:opacity-25 transition-opacity duration-300"
    >
      <motion.div
        style={{
          y: translateY,
          rotate: rotateAngle,
          scale: sphereScale,
          transformOrigin: '70% 30%',
        }}
        className="w-full h-full relative"
      >
        <svg
          viewBox="0 0 900 520"
          className="w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Dark Mode Crimson Ambient Glow */}
            <radialGradient id="socCoreGlowDark" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F04444" stopOpacity="0.35" />
              <stop offset="45%" stopColor="#F04444" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#F04444" stopOpacity="0" />
            </radialGradient>

            {/* Light Mode Delicate Vermilion Glow */}
            <radialGradient id="socCoreGlowLight" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E52D20" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#E52D20" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#E52D20" stopOpacity="0" />
            </radialGradient>

            {/* Hairline Node Gradients */}
            <linearGradient id="netLineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.4" />
              <stop offset="50%" stopColor="currentColor" stopOpacity="0.15" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Central Radial Atmospheric Glow */}
          <circle
            cx="680"
            cy="180"
            r="200"
            className="fill-[url(#socCoreGlowLight)] dark:fill-[url(#socCoreGlowDark)]"
          />

          {/* Geodesic Detection Core Sphere Wireframe Rings */}
          <g className="text-[#E52D20] dark:text-[#F04444]" stroke="currentColor">
            {/* Outer Equatorial Orbit Ring */}
            <ellipse
              cx="680"
              cy="180"
              rx="160"
              ry="75"
              strokeWidth="0.8"
              strokeDasharray="4 4"
              className="opacity-60"
            />
            {/* Tilted Polar Ring 1 */}
            <ellipse
              cx="680"
              cy="180"
              rx="75"
              ry="160"
              strokeWidth="0.8"
              transform="rotate(30 680 180)"
              className="opacity-50"
            />
            {/* Tilted Polar Ring 2 */}
            <ellipse
              cx="680"
              cy="180"
              rx="140"
              ry="55"
              strokeWidth="0.6"
              transform="rotate(-45 680 180)"
              className="opacity-40"
            />
            {/* Inner Concentric Core Boundary */}
            <circle
              cx="680"
              cy="180"
              r="68"
              strokeWidth="1"
              strokeDasharray="3 3"
              className="opacity-70 animate-spin"
              style={{ animationDuration: '60s' }}
            />
            <circle
              cx="680"
              cy="180"
              r="24"
              strokeWidth="1.2"
              className="opacity-80"
            />
            {/* Central Solid Threat Sensor Focal Dot */}
            <circle
              cx="680"
              cy="180"
              r="5"
              fill="currentColor"
              className="animate-pulse"
            />
          </g>

          {/* Geodesic Facet Connecting Spines */}
          <path
            d="M 680 20 L 760 120 L 820 180 L 760 240 L 680 340 L 600 240 L 540 180 L 600 120 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.5"
            className="text-[#4A5160] dark:text-[#F04444] opacity-35"
          />
          <path
            d="M 600 120 L 760 120 M 540 180 L 820 180 M 600 240 L 760 240"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.5"
            strokeDasharray="2 2"
            className="text-[#646C7B] dark:text-[#292E3A] opacity-50"
          />

          {/* Constellation Nodes & Telemetry Links */}
          <g className="text-[#20232B] dark:text-[#F4F5F8]">
            {/* Connecting Hairlines */}
            <line x1="680" y1="180" x2="480" y2="80" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.25" />
            <line x1="480" y1="80" x2="340" y2="140" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.2" />
            <line x1="680" y1="180" x2="520" y2="280" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.2" />
            <line x1="520" y1="280" x2="390" y2="250" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.15" />
            <line x1="680" y1="180" x2="790" y2="60" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.25" />
            <line x1="790" y1="60" x2="880" y2="110" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.15" />

            {/* Constellation Nodes with Target Coordinates */}
            <circle cx="480" cy="80" r="3" fill="#E52D20" className="dark:fill-[#F04444]" />
            <circle cx="340" cy="140" r="2" fill="currentColor" opacity="0.4" />
            <circle cx="520" cy="280" r="2.5" fill="currentColor" opacity="0.5" />
            <circle cx="390" cy="250" r="2" fill="currentColor" opacity="0.3" />
            <circle cx="790" cy="60" r="2.5" fill="#E52D20" className="dark:fill-[#F04444]" />
            <circle cx="880" cy="110" r="2" fill="currentColor" opacity="0.4" />
          </g>

          {/* Monospace Telemetry Grid Annotations */}
          <g className="font-mono text-[9px] fill-[#646C7B] dark:fill-[#A6AFBF] select-none opacity-40">
            <text x="495" y="78">NODE_ALPHA_01 [SEC-OK]</text>
            <text x="798" y="58">CORE_VECTOR_R7</text>
            <text x="535" y="284">RADIAL_INGEST [14.5 EPS]</text>
          </g>
        </svg>
      </motion.div>
    </div>
  );
};
