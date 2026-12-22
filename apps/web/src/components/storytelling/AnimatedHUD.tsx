import React, { useRef } from 'react';
import { gsap, useGSAP, prefersReducedMotion } from '../../lib/gsap';
import type { HudVariant } from './data/sceneConfig';

interface AnimatedHUDProps {
  variant: HudVariant;
  isDark: boolean;
  isHero?: boolean;
  className?: string;
}

export const AnimatedHUD: React.FC<AnimatedHUDProps> = ({
  variant,
  isDark,
  isHero = false,
  className = '',
}) => {
  const hudRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      if (!hudRef.current || prefersReducedMotion()) return;

      // Rotating radar sweep
      gsap.to('.hud-radar-sweep', {
        rotation: 360,
        transformOrigin: 'center center',
        duration: isHero ? 14 : 18,
        repeat: -1,
        ease: 'none',
      });

      // Counter-rotating segmented ring
      gsap.to('.hud-ring-spin', {
        rotation: -360,
        transformOrigin: 'center center',
        duration: 28,
        repeat: -1,
        ease: 'none',
      });

      // Pulsing network nodes
      gsap.to('.hud-node-pulse', {
        scale: 1.45,
        opacity: 0.25,
        transformOrigin: 'center center',
        duration: 2.2,
        stagger: 0.38,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      // Flowing telemetry dashed lines
      gsap.to('.hud-flow-line', {
        strokeDashoffset: -120,
        duration: 6,
        repeat: -1,
        ease: 'none',
      });

      // Travelling data packet dots along horizontal wave/bus
      gsap.to('.hud-packet', {
        x: 260,
        opacity: 0.95,
        duration: 4.5,
        stagger: 0.9,
        repeat: -1,
        ease: 'power1.inOut',
      });

      // Waveform subtle breathing
      gsap.to('.hud-wave', {
        strokeDashoffset: -80,
        duration: 7.5,
        repeat: -1,
        ease: 'none',
      });
    },
    { scope: hudRef }
  );

  const strokePrimary = isDark ? 'rgba(255, 240, 220, 0.28)' : 'rgba(121, 11, 19, 0.26)';
  const strokeAccent = isDark ? 'rgba(121, 11, 19, 0.65)' : 'rgba(121, 11, 19, 0.55)';
  const strokeSoft = isDark ? 'rgba(255, 240, 220, 0.12)' : 'rgba(23, 20, 22, 0.12)';
  const fillAccent = isDark ? 'rgba(121, 11, 19, 0.22)' : 'rgba(121, 11, 19, 0.12)';

  const isLeftRadar =
    variant === 'alerts' ||
    variant === 'events' ||
    variant === 'ingestion' ||
    variant === 'rules' ||
    variant === 'playbooks' ||
    variant === 'admin' ||
    variant === 'settings';

  const radarCx = isLeftRadar ? 160 : 1280;
  const radarCy = isHero ? 260 : 210;

  return (
    <svg
      ref={hudRef}
      viewBox="0 0 1440 900"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
    >
      {/* Subtle architectural coordinate hairlines */}
      <line x1="0" y1="140" x2="1440" y2="140" stroke={strokeSoft} strokeWidth="1" strokeDasharray="4 10" />
      <line x1="0" y1="760" x2="1440" y2="760" stroke={strokeSoft} strokeWidth="1" strokeDasharray="4 10" />

      {/* Rotating Radar & Segmented Gauge */}
      <g transform={`translate(${radarCx}, ${radarCy})`} opacity={isHero ? 0.9 : 0.72}>
        <circle r="118" stroke={strokeSoft} strokeWidth="1" />
        <circle r="84" stroke={strokePrimary} strokeWidth="1" strokeDasharray="6 6" />
        <circle
          className="hud-ring-spin"
          r="102"
          stroke={strokeAccent}
          strokeWidth="1.5"
          strokeDasharray="24 14 8 18 42 16"
        />
        <g className="hud-radar-sweep">
          <path d="M0,0 L0,-116 A116,116 0 0,1 82,-82 Z" fill={fillAccent} />
          <line x1="0" y1="0" x2="0" y2="-116" stroke={strokeAccent} strokeWidth="1.5" />
        </g>
        <circle r="4" fill={strokeAccent} />
        <circle className="hud-node-pulse" r="9" stroke={strokeAccent} strokeWidth="1.2" fill="none" />
      </g>

      {/* Network Mesh Connections & Pulsing Nodes */}
      <g opacity="0.78">
        <path
          className="hud-flow-line"
          d={
            isLeftRadar
              ? 'M 160 210 C 340 210, 420 340, 620 310 S 940 180, 1180 260'
              : 'M 1280 210 C 1090 210, 990 350, 810 310 S 480 180, 260 260'
          }
          stroke={strokePrimary}
          strokeWidth="1.25"
          strokeDasharray="10 10"
        />
        <path
          className="hud-flow-line"
          d="M 180 680 C 420 620, 640 720, 920 640 S 1220 580, 1340 620"
          stroke={strokeSoft}
          strokeWidth="1.2"
          strokeDasharray="8 12"
        />

        {[
          { x: isLeftRadar ? 620 : 810, y: 310 },
          { x: isLeftRadar ? 940 : 480, y: 225 },
          { x: isLeftRadar ? 1180 : 260, y: 260 },
          { x: 420, y: 650 },
          { x: 920, y: 640 },
        ].map((pt, i) => (
          <g key={i} transform={`translate(${pt.x}, ${pt.y})`}>
            <circle className="hud-node-pulse" r="10" stroke={strokeAccent} strokeWidth="1" fill="none" />
            <circle r="3.2" fill={strokeAccent} />
          </g>
        ))}
      </g>

      {/* Dual Flowing Telemetry Waveforms (bottom edge) */}
      <g transform="translate(0, 790)" opacity="0.62">
        <path
          className="hud-wave"
          d="M0 40 Q 90 10, 180 40 T 360 40 T 540 40 T 720 40 T 900 40 T 1080 40 T 1260 40 T 1440 40"
          stroke={strokeAccent}
          strokeWidth="1.5"
          strokeDasharray="14 8"
        />
        <path
          className="hud-wave"
          d="M0 54 Q 110 78, 220 54 T 440 54 T 660 54 T 880 54 T 1100 54 T 1320 54 T 1440 54"
          stroke={strokePrimary}
          strokeWidth="1.1"
          strokeDasharray="10 10"
        />
      </g>

      {/* Travelling Data Packets */}
      <g opacity="0.85">
        <circle className="hud-packet" cx="220" cy="760" r="3" fill={strokeAccent} />
        <circle className="hud-packet" cx="540" cy="760" r="2.6" fill={strokePrimary} />
        <circle className="hud-packet" cx="860" cy="760" r="3" fill={strokeAccent} />
        <circle className="hud-packet" cx="1100" cy="140" r="2.4" fill={strokePrimary} />
      </g>

      {/* Scene-specific micro corner reticle */}
      {variant === 'mitre' && (
        <g transform="translate(1060, 620)" opacity="0.55">
          {[0, 1, 2, 3, 4].map((col) =>
            [0, 1, 2].map((row) => (
              <rect
                key={`${col}-${row}`}
                x={col * 22}
                y={row * 16}
                width="16"
                height="10"
                rx="2"
                stroke={strokePrimary}
                fill={(col + row) % 3 === 0 ? fillAccent : 'none'}
                strokeWidth="1"
              />
            ))
          )}
        </g>
      )}
    </svg>
  );
};
