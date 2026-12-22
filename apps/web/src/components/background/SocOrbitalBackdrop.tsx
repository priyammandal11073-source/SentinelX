import React, { useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';

interface TickLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  major: boolean;
}

function buildCompassTicks(
  center: number,
  radius: number,
  count: number,
  minorLen: number,
  majorLen: number,
  majorEvery: number,
): TickLine[] {
  const ticks: TickLine[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i * 360) / count;
    const rad = (angle * Math.PI) / 180;
    const major = i % majorEvery === 0;
    const len = major ? majorLen : minorLen;
    const r1 = radius - len;
    const r2 = radius;
    ticks.push({
      x1: Number((center + r1 * Math.cos(rad)).toFixed(2)),
      y1: Number((center + r1 * Math.sin(rad)).toFixed(2)),
      x2: Number((center + r2 * Math.cos(rad)).toFixed(2)),
      y2: Number((center + r2 * Math.sin(rad)).toFixed(2)),
      major,
    });
  }
  return ticks;
}

/**
 * SentinelX SOC Animated Backdrop — Sample 4 (Compositor-Only 60/120fps)
 * Animated Tactical Orbital Radar & Compass Arcs across both Dark & Light modes.
 *
 * Performance architecture:
 * - Zero SVG <mask> (eliminates per-frame CPU rasterization of full-screen masks).
 * - Zero main-thread JS / pointermove / requestAnimationFrame loops.
 * - Each rotating ring is an isolated, square SVG promoted to its own GPU texture
 *   so Blink/WebKit composites all rotations 100% off the main thread.
 * - Wrapped in React.memo so AppShell telemetry/scroll updates never re-render it.
 *
 * Strict 6-color palette (#0B090A | #171416 | #2B090E | #4A111A | #790B13 | #FFF0DC).
 */
export const SocOrbitalBackdrop: React.FC = React.memo(() => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Precompute compass tick coordinates once per isolated layer center
  const outerTicks = useMemo(() => buildCompassTicks(520, 490, 72, 7, 16, 6), []);
  const midTicks = useMemo(() => buildCompassTicks(360, 330, 48, 5, 12, 4), []);
  const innerTicks = useMemo(() => buildCompassTicks(210, 195, 24, 4, 10, 3), []);

  // Theme-calibrated strict 6-color editorial palette:
  // Dark Mode  -> Warm Ivory Cream (#FFF0DC) primary structure with restrained Burgundy (#790B13) focal touches
  // Light Mode -> Deep Burgundy (#790B13 / #4A111A) primary structure with delicate Warm Ivory (#FFF0DC) specular highlights
  const ringPrimary = isDark ? 'rgba(255, 240, 220, 0.14)' : 'rgba(74, 17, 26, 0.24)';
  const ringSecondary = isDark ? 'rgba(255, 240, 220, 0.085)' : 'rgba(74, 17, 26, 0.15)';
  const ringFaint = isDark ? 'rgba(255, 240, 220, 0.045)' : 'rgba(43, 9, 14, 0.09)';
  const tickMinor = isDark ? 'rgba(255, 240, 220, 0.12)' : 'rgba(74, 17, 26, 0.19)';
  const tickMajor = isDark ? 'rgba(121, 11, 19, 0.85)' : 'rgba(121, 11, 19, 0.52)';
  const sightline = isDark ? 'rgba(255, 240, 220, 0.055)' : 'rgba(74, 17, 26, 0.10)';
  const accentArc = isDark ? 'rgba(255, 240, 220, 0.24)' : 'rgba(121, 11, 19, 0.42)';
  const contrastTouch = isDark ? 'rgba(121, 11, 19, 0.72)' : 'rgba(255, 240, 220, 0.92)';
  const nodeFill = isDark ? '#FFF0DC' : '#790B13';
  const sweepGradId = isDark ? 'sx-radar-sweep-grad-dark' : 'sx-radar-sweep-grad-light';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      style={{ contain: 'strict' }}
    >
      {/* 1. Ambient Focal Sector Glow (static GPU-friendly gradient — zero per-frame full-screen opacity re-blend) */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(circle 680px at 74% 28%, rgba(121, 11, 19, 0.22) 0%, rgba(74, 17, 26, 0.11) 36%, rgba(43, 9, 14, 0.04) 58%, rgba(11, 9, 10, 0) 76%), radial-gradient(circle 560px at 10% 92%, rgba(121, 11, 19, 0.14) 0%, rgba(74, 17, 26, 0.08) 44%, rgba(11, 9, 10, 0) 74%)'
            : 'radial-gradient(circle 640px at 74% 28%, rgba(255, 240, 220, 0.82) 0%, rgba(121, 11, 19, 0.13) 38%, rgba(74, 17, 26, 0.04) 58%, rgba(121, 11, 19, 0) 76%), radial-gradient(circle 520px at 10% 92%, rgba(255, 240, 220, 0.65) 0%, rgba(121, 11, 19, 0.07) 44%, rgba(74, 17, 26, 0) 72%)',
        }}
      />

      {/* 2. Primary Orbital Anchor (74% X, 28% Y) — all concentric layers share exact pixel origin */}
      <div className="absolute left-[74%] top-[28%] h-0 w-0">
        {/* STATIC COMPOSITE LAYER: Sightlines, Concentric Rings, Compass Ticks & Echo Nodes (painted once, zero per-frame cost) */}
        <svg
          width="1160"
          height="1160"
          viewBox="0 0 1160 1160"
          fill="none"
          className="absolute"
          style={{ left: -580, top: -580 }}
        >
          <defs>
            <linearGradient id={sweepGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isDark ? '#FFF0DC' : '#790B13'} stopOpacity={isDark ? '0.11' : '0.15'} />
              <stop offset="52%" stopColor={isDark ? '#790B13' : '#4A111A'} stopOpacity={isDark ? '0.08' : '0.06'} />
              <stop offset="100%" stopColor={isDark ? '#2B090E' : '#FFF0DC'} stopOpacity="0" />
            </linearGradient>
          </defs>
          <g stroke={sightline} strokeWidth="0.9">
            <line x1="0" y1="580" x2="1160" y2="580" />
            <line x1="580" y1="0" x2="580" y2="1160" />
            <line x1="80" y1="80" x2="1080" y2="1080" strokeDasharray="4 10" />
            <line x1="80" y1="1080" x2="1080" y2="80" strokeDasharray="4 10" />
          </g>
          {/* Ambient radar sector */}
          <path
            d="M 580 580 L 1110 580 A 530 530 0 0 1 912 992 Z"
            fill={`url(#${sweepGradId})`}
          />
          <line x1="580" y1="580" x2="1110" y2="580" stroke={accentArc} strokeWidth="1.2" />
          {/* Concentric rings */}
          <circle cx="580" cy="580" r="560" stroke={ringFaint} strokeWidth="1" />
          <circle cx="580" cy="580" r="530" stroke={ringSecondary} strokeWidth="1" />
          <circle cx="580" cy="580" r="508" stroke={accentArc} strokeWidth="1.35" strokeDasharray="110 210 60 280" strokeLinecap="round" />
          <circle cx="580" cy="580" r="490" stroke={ringPrimary} strokeWidth="1.1" />
          <circle cx="580" cy="580" r="420" stroke={ringFaint} strokeWidth="0.9" />
          <circle cx="580" cy="580" r="352" stroke={ringSecondary} strokeWidth="1.2" strokeDasharray="48 24 14 24" />
          <circle cx="580" cy="580" r="330" stroke={ringPrimary} strokeWidth="1" />
          <circle cx="580" cy="580" r="306" stroke={accentArc} strokeWidth="1.4" strokeDasharray="85 260 45 220" strokeLinecap="round" />
          <circle cx="580" cy="580" r="250" stroke={ringSecondary} strokeWidth="1" />
          <circle cx="580" cy="580" r="195" stroke={ringPrimary} strokeWidth="1" strokeDasharray="18 10" />
          <circle cx="580" cy="580" r="135" stroke={ringPrimary} strokeWidth="1" />
          <circle cx="580" cy="580" r="72" stroke={accentArc} strokeWidth="1.2" strokeDasharray="24 18" />
          {/* Compass ticks baked once into the static layer */}
          <g transform="translate(60, 60)">
            {outerTicks.map((t, idx) => (
              <line
                key={`ot-${idx}`}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.major ? tickMajor : tickMinor}
                strokeWidth={t.major ? '1.35' : '0.85'}
              />
            ))}
          </g>
          <g transform="translate(220, 220)">
            {midTicks.map((t, idx) => (
              <line
                key={`mt-${idx}`}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.major ? tickMajor : tickMinor}
                strokeWidth={t.major ? '1.2' : '0.75'}
              />
            ))}
          </g>
          <g transform="translate(370, 370)">
            {innerTicks.map((t, idx) => (
              <line
                key={`it-${idx}`}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.major ? tickMajor : tickMinor}
                strokeWidth={t.major ? '1.1' : '0.75'}
              />
            ))}
          </g>
          {/* Telemetry anchor nodes */}
          <circle cx="1070" cy="580" r="2.5" fill={nodeFill} fillOpacity={isDark ? '0.78' : '0.65'} />
          <circle cx="385" cy="580" r="3" fill={nodeFill} fillOpacity={isDark ? '0.84' : '0.68'} />
          <circle cx="385" cy="580" r="8" stroke={contrastTouch} strokeWidth={isDark ? '1.15' : '1.35'} />
          <circle cx="718" cy="718" r="2.5" fill={nodeFill} fillOpacity={isDark ? '0.76' : '0.60'} />
          <circle cx="718" cy="718" r="7" stroke={contrastTouch} strokeWidth={isDark ? '1' : '1.2'} />
        </svg>

        {/* Single compact GPU-animated inner core ring (220px — ~28× fewer composited pixels than the old 5 full-screen layers) */}
        <svg
          width="220"
          height="220"
          viewBox="0 0 220 220"
          fill="none"
          className="absolute sx-orbital-sweep"
          style={{ left: -110, top: -110, contain: 'strict' }}
        >
          <circle
            cx="110"
            cy="110"
            r="96"
            stroke={accentArc}
            strokeWidth="1.25"
            strokeDasharray="60 120 24 100"
            strokeLinecap="round"
          />
          <line x1="110" y1="110" x2="206" y2="110" stroke={contrastTouch} strokeWidth="1.2" />
          <circle cx="206" cy="110" r="2.5" fill={nodeFill} fillOpacity={isDark ? '0.86' : '0.70'} />
        </svg>
      </div>

      {/* 3. Lower-Left Echo Arc (static — zero per-frame compositing cost) */}
      <div className="absolute left-[10%] top-[92%] h-0 w-0">
        <svg
          width="500"
          height="500"
          viewBox="0 0 500 500"
          fill="none"
          className="absolute"
          style={{ left: -250, top: -250 }}
        >
          <circle cx="250" cy="250" r="240" stroke={ringFaint} strokeWidth="1" strokeDasharray="6 12" />
          <circle cx="250" cy="250" r="168" stroke={ringSecondary} strokeWidth="1" strokeDasharray="64 140" />
        </svg>
      </div>
    </div>
  );
});

SocOrbitalBackdrop.displayName = 'SocOrbitalBackdrop';
