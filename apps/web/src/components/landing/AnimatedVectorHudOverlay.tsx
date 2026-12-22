import React, { useRef } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';

interface AnimatedVectorHudOverlayProps {
  isDark: boolean;
  /** Subtle horizontal position shift per scene so elements feel unique */
  variant?: number;
}

/**
 * Live 2D Vector HUD Motion Overlay
 *
 * Renders crisp, resolution-independent (4K-ready) animated vector elements
 * inspired by the SOC illustration:
 * - Rotating radar sweep beam
 * - Pulsing network graph nodes
 * - Traveling data-packet strokes along connecting lines
 * - Flowing telemetry waveform
 * - Rotating segmented ring gauge
 */
export const AnimatedVectorHudOverlay: React.FC<AnimatedVectorHudOverlayProps> = ({
  isDark,
  variant = 0,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      gsap.to('.hud-radar-sweep', {
        rotation: 360,
        transformOrigin: '0px 0px',
        duration: 7,
        repeat: -1,
        ease: 'none',
      });

      gsap.to('.hud-ring-spin', {
        rotation: -360,
        transformOrigin: '0px 0px',
        duration: 18,
        repeat: -1,
        ease: 'none',
      });

      gsap.to('.hud-node-pulse', {
        scale: 1.55,
        opacity: 0.25,
        transformOrigin: 'center center',
        duration: 2.2,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        stagger: 0.45,
      });

      gsap.to('.hud-flow-line', {
        strokeDashoffset: -120,
        duration: 3.6,
        repeat: -1,
        ease: 'none',
      });

      gsap.to('.hud-wave-path', {
        x: -24,
        duration: 4.5,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    },
    { scope: svgRef }
  );

  const lineStroke = isDark ? 'rgba(255, 240, 220, 0.26)' : 'rgba(121, 11, 19, 0.22)';
  const accentStroke = isDark ? 'rgba(121, 11, 19, 0.65)' : 'rgba(121, 11, 19, 0.55)';
  const nodeFill = isDark ? '#FFF0DC' : '#790B13';
  const offsetX = (variant % 3) * 18 - 18;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="hud-sweep-grad" cx="0%" cy="0%" r="100%">
          <stop offset="0%" stopColor={isDark ? 'rgba(255,240,220,0.28)' : 'rgba(121,11,19,0.22)'} />
          <stop offset="100%" stopColor="rgba(121,11,19,0)" />
        </radialGradient>
      </defs>

      {/* Radar Sweep Assembly */}
      <g transform={`translate(${1080 + offsetX}, 340)`}>
        <circle r="110" fill="none" stroke={lineStroke} strokeWidth="1.2" />
        <circle r="76" fill="none" stroke={lineStroke} strokeWidth="1" strokeDasharray="5 6" />
        <circle r="42" fill="none" stroke={lineStroke} strokeWidth="1" />
        <line x1="-118" y1="0" x2="118" y2="0" stroke={lineStroke} strokeWidth="0.9" />
        <line x1="0" y1="-118" x2="0" y2="118" stroke={lineStroke} strokeWidth="0.9" />
        <g className="hud-radar-sweep">
          <path d="M 0 0 L 0 -110 A 110 110 0 0 1 78 -78 Z" fill="url(#hud-sweep-grad)" />
          <line x1="0" y1="0" x2="0" y2="-110" stroke={accentStroke} strokeWidth="2" />
        </g>
        <circle className="hud-node-pulse" cx="46" cy="-40" r="4.5" fill={nodeFill} />
        <circle className="hud-node-pulse" cx="-54" cy="36" r="3.5" fill="#790B13" />
      </g>

      {/* Rotating Segmented Ring Gauge */}
      <g transform={`translate(${220 - offsetX}, 290)`}>
        <circle r="58" fill="none" stroke={lineStroke} strokeWidth="1.2" />
        <g className="hud-ring-spin">
          <circle
            r="46"
            fill="none"
            stroke={accentStroke}
            strokeWidth="5"
            strokeDasharray="65 35 28 30"
            strokeLinecap="round"
          />
          <circle
            r="32"
            fill="none"
            stroke={lineStroke}
            strokeWidth="3"
            strokeDasharray="40 24"
          />
        </g>
      </g>

      {/* Connected Network Graph with Traveling Data Packets */}
      <g transform={`translate(${260 + offsetX}, 610)`}>
        <path
          className="hud-flow-line"
          d="M 0 0 L 70 -45 L 155 -10 L 210 -60 M 70 -45 L 110 35 L 155 -10"
          fill="none"
          stroke={accentStroke}
          strokeWidth="1.6"
          strokeDasharray="8 12"
        />
        {[
          [0, 0],
          [70, -45],
          [155, -10],
          [210, -60],
          [110, 35],
        ].map(([cx, cy], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r="5" fill={nodeFill} opacity="0.85" />
            <circle className="hud-node-pulse" cx={cx} cy={cy} r="9" fill="none" stroke={accentStroke} strokeWidth="1.2" />
          </g>
        ))}
      </g>

      {/* Flowing Telemetry Waveform */}
      <g transform={`translate(${940 - offsetX}, 615)`}>
        <path
          className="hud-wave-path"
          d="M 0 20 C 35 -20, 75 55, 115 15 C 155 -25, 195 45, 240 10 C 275 -15, 305 25, 340 5"
          fill="none"
          stroke={accentStroke}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          className="hud-wave-path"
          d="M 0 38 C 40 10, 80 62, 120 30 C 160 -2, 200 50, 245 24 C 280 5, 310 35, 340 20"
          fill="none"
          stroke={lineStroke}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
};
