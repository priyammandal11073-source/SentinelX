import React, { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from '../../../lib/gsap';

export type IllustrationVariant =
  | 'hero'
  | 'dashboard'
  | 'alerts'
  | 'incidents'
  | 'events'
  | 'endpoints'
  | 'log-sources'
  | 'threat-intel'
  | 'detection-rules'
  | 'mitre-attack'
  | 'playbooks'
  | 'reports'
  | 'admin'
  | 'ui-audit'
  | 'settings';

interface SceneIllustrationProps {
  variant: IllustrationVariant;
  isDark: boolean;
  className?: string;
}

interface Palette {
  skyTop: string;
  skyBottom: string;
  farCity: string;
  midBuilding: string;
  wall: string;
  wallAlt: string;
  floor: string;
  desk: string;
  deskDark: string;
  chair: string;
  monitorFrame: string;
  screenBg: string;
  crimson: string;
  crimsonLight: string;
  ivory: string;
  teal: string;
  amber: string;
  emerald: string;
  sky: string;
  skinA: string;
  skinB: string;
  skinC: string;
  hair: string;
  line: string;
}

function getPalette(isDark: boolean): Palette {
  if (isDark) {
    return {
      skyTop: '#171416',
      skyBottom: '#171416',
      farCity: '#171416',
      midBuilding: '#171416',
      wall: '#171416',
      wallAlt: '#171416',
      floor: '#171416',
      desk: '#2B090E',
      deskDark: '#2B090E',
      chair: '#2B090E',
      monitorFrame: '#171416',
      screenBg: '#171416',
      crimson: '#790B13',
      crimsonLight: '#790B13',
      ivory: '#FFF0DC',
      teal: '#4A111A',
      amber: '#790B13',
      emerald: '#4A111A',
      sky: '#4A111A',
      skinA: '#4A111A',
      skinB: '#790B13',
      skinC: '#FFF0DC',
      hair: '#171416',
      line: 'rgba(255,240,220,0.16)',
    };
  }
  return {
    skyTop: '#FFF0DC',
    skyBottom: '#FFF0DC',
    farCity: '#FFF0DC',
    midBuilding: '#FFF0DC',
    wall: '#FFF0DC',
    wallAlt: '#FFF0DC',
    floor: '#FFF0DC',
    desk: '#4A111A',
    deskDark: '#4A111A',
    chair: '#4A111A',
    monitorFrame: '#171416',
    screenBg: '#4A111A',
    crimson: '#790B13',
    crimsonLight: '#790B13',
    ivory: '#FFF0DC',
    teal: '#4A111A',
    amber: '#790B13',
    emerald: '#4A111A',
    sky: '#4A111A',
    skinA: '#4A111A',
    skinB: '#790B13',
    skinC: '#FFF0DC',
    hair: '#171416',
    line: 'rgba(23,20,22,0.15)',
  };
}

/** Reusable subtle human analyst silhouette/figure */
const Analyst: React.FC<{
  x: number;
  y: number;
  shirt: string;
  skin: string;
  p: Palette;
  flip?: boolean;
  scale?: number;
}> = ({ x, y, shirt, skin, p, flip = false, scale = 1 }) => (
  <g transform={`translate(${x}, ${y}) scale(${flip ? -scale : scale}, ${scale})`}>
    {/* Chair back */}
    <rect x="-24" y="18" width="10" height="44" rx="4" fill={p.chair} />
    {/* Torso */}
    <path d="M-12 24 C-12 10, 12 10, 14 24 L18 62 L-16 62 Z" fill={shirt} />
    {/* Subtle head group */}
    <g className="il-head">
      <circle cx="2" cy="-2" r="13" fill={skin} />
      <path d="M-11 -4 C-11 -18, 15 -18, 15 -4 C10 -10, -4 -10, -11 -4 Z" fill={p.hair} />
      <circle cx="8" cy="-2" r="1.6" fill={p.hair} />
    </g>
    {/* Typing arm */}
    <g className="il-arm">
      <path d="M8 28 L34 42 L34 49 L4 36 Z" fill={shirt} />
      <circle cx="36" cy="46" r="4" fill={skin} />
    </g>
  </g>
);

/** Reusable server rack */
const ServerRack: React.FC<{ x: number; y: number; h?: number; p: Palette }> = ({
  x,
  y,
  h = 220,
  p,
}) => (
  <g transform={`translate(${x}, ${y})`}>
    <rect x="0" y="0" width="76" height={h} rx="6" fill={p.monitorFrame} stroke={p.line} strokeWidth="2" />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const sy = 16 + i * 32;
      if (sy + 20 > h) return null;
      return (
        <g key={i} transform={`translate(10, ${sy})`}>
          <rect x="0" y="0" width="56" height="22" rx="3" fill={p.wallAlt} />
          <circle
            className="il-blink"
            cx="10"
            cy="11"
            r="3"
            fill={i % 3 === 0 ? p.emerald : i % 2 === 0 ? p.sky : p.crimsonLight}
          />
          <circle className="il-blink" cx="20" cy="11" r="2.5" fill={p.amber} />
          <rect x="30" y="8" width="20" height="6" rx="1.5" fill={p.screenBg} />
        </g>
      );
    })}
  </g>
);

export const SceneIllustration: React.FC<SceneIllustrationProps> = ({
  variant,
  isDark,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const p = getPalette(isDark);

  useGSAP(
    () => {
      const el = svgRef.current;
      if (!el || prefersReducedMotion()) return;

      const tl = gsap.timeline({ repeat: -1 });

      // Subtle character head motion
      gsap.to('.il-head', {
        rotation: 3.5,
        transformOrigin: 'center bottom',
        duration: 2.8,
        stagger: 0.4,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      // Subtle typing / arm interaction
      gsap.to('.il-arm', {
        y: -2.5,
        rotation: -2,
        transformOrigin: 'left center',
        duration: 1.4,
        stagger: 0.25,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      // Server & status indicator blinks
      gsap.to('.il-blink', {
        opacity: 0.25,
        duration: 0.9,
        stagger: { each: 0.22, from: 'random' },
        repeat: -1,
        yoyo: true,
        ease: 'steps(2)',
      });

      // Radar rotation
      gsap.to('.il-radar', {
        rotation: 360,
        transformOrigin: 'center center',
        duration: 10,
        repeat: -1,
        ease: 'none',
      });

      // Travelling data packets
      gsap.to('.il-packet', {
        x: 180,
        opacity: 0.95,
        duration: 3.8,
        stagger: 0.7,
        repeat: -1,
        ease: 'power1.inOut',
      });

      // Flowing telemetry / cable lines
      gsap.to('.il-flow', {
        strokeDashoffset: -100,
        duration: 4.5,
        repeat: -1,
        ease: 'none',
      });

      // Floating subtle badge / vehicle motion
      gsap.to('.il-vehicle', {
        x: 420,
        duration: 16,
        repeat: -1,
        ease: 'none',
      });

      // Scan beam (UI Audit / Alerts)
      gsap.to('.il-scan', {
        y: 120,
        duration: 2.6,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });

      // Pause/resume via ScrollTrigger for off-screen performance
      if (variant !== 'hero') {
        const anims = gsap.getTweensOf(el.querySelectorAll('*'));
        anims.forEach((a) => a.pause());
        ScrollTrigger.create({
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          onEnter: () => anims.forEach((a) => a.play()),
          onEnterBack: () => anims.forEach((a) => a.play()),
          onLeave: () => anims.forEach((a) => a.pause()),
          onLeaveBack: () => anims.forEach((a) => a.pause()),
        });
      }

      return () => {
        tl.kill();
      };
    },
    { scope: svgRef, dependencies: [variant] }
  );

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1440 900"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none h-full w-full ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sky-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.skyTop} />
          <stop offset="100%" stopColor={p.skyBottom} />
        </linearGradient>
      </defs>

      {/* Layer 1: Backdrop Sky / Wall */}
      <rect width="1440" height="900" fill={`url(#sky-${variant})`} />

      {/* =======================================================
          HERO: SENTINELX CYBERSECURITY CITY
         ======================================================= */}
      {variant === 'hero' && (
        <g>
          {/* Distant skyline */}
          <path
            d="M0 640 V420 H110 V360 H200 V460 H290 V310 H390 V480 H500 V390 H610 V520 H830 V350 H940 V430 H1060 V280 H1180 V390 H1290 V320 H1440 V640 Z"
            fill={p.farCity}
          />
          {/* Communication Tower */}
          <g transform="translate(1210, 140)">
            <path d="M24 0 L0 190 M24 0 L48 190 M8 60 H40 M4 110 H44 M0 155 H48" stroke={p.line} strokeWidth="3" />
            <circle className="il-blink" cx="24" cy="0" r="6" fill={p.crimsonLight} />
            <circle className="il-blink" cx="24" cy="0" r="14" stroke={p.crimsonLight} strokeWidth="1.5" fill="none" />
          </g>
          {/* Main SentinelX HQ Building */}
          <g transform="translate(690, 210)">
            <rect x="0" y="0" width="440" height="440" rx="10" fill={p.midBuilding} stroke={p.line} strokeWidth="2" />
            <rect x="0" y="0" width="440" height="30" rx="10" fill={p.crimson} />
            {/* Visible office floors */}
            {[60, 180, 300].map((fy, fi) => (
              <g key={fy} transform={`translate(28, ${fy})`}>
                <rect x="0" y="0" width="384" height="92" rx="6" fill={p.screenBg} />
                {/* Desk + monitor per floor */}
                <rect x="26" y="54" width="120" height="8" rx="2" fill={p.desk} />
                <rect x="44" y="22" width="60" height="32" rx="3" fill={p.monitorFrame} stroke={p.teal} strokeWidth="1.5" />
                <rect x="230" y="20" width="126" height="44" rx="4" fill={p.monitorFrame} stroke={fi === 1 ? p.crimsonLight : p.sky} strokeWidth="1.5" />
                <rect className="il-blink" x="242" y="30" width="44" height="6" rx="2" fill={p.emerald} />
                <rect x="242" y="42" width="76" height="5" rx="2" fill={p.sky} opacity="0.7" />
                <Analyst x={164} y={24} shirt={fi === 0 ? p.teal : fi === 1 ? p.crimson : p.sky} skin={fi % 2 === 0 ? p.skinA : p.skinB} p={p} scale={0.78} flip />
              </g>
            ))}
          </g>
          {/* Left Campus Building */}
          <g transform="translate(110, 360)">
            <rect x="0" y="0" width="260" height="290" rx="8" fill={p.midBuilding} stroke={p.line} strokeWidth="2" />
            {[36, 110, 184].map((wy) => (
              <g key={wy}>
                <rect x="30" y={wy} width="84" height="46" rx="4" fill={p.screenBg} />
                <rect x="142" y={wy} width="84" height="46" rx="4" fill={p.screenBg} />
              </g>
            ))}
          </g>
          {/* Network connections between buildings */}
          <path className="il-flow" d="M 370 430 C 480 340, 580 360, 690 320" stroke={p.teal} strokeWidth="2.5" strokeDasharray="10 8" />
          <path className="il-flow" d="M 1130 290 C 1170 220, 1200 180, 1234 140" stroke={p.crimsonLight} strokeWidth="2" strokeDasharray="8 8" />
          <circle className="il-packet" cx="420" cy="390" r="4.5" fill={p.teal} />
          <circle className="il-packet" cx="520" cy="350" r="4" fill={p.amber} />
          {/* Road & moving vehicle */}
          <rect x="0" y="650" width="1440" height="250" fill={p.floor} />
          <line x1="0" y1="710" x2="1440" y2="710" stroke={p.line} strokeWidth="3" strokeDasharray="28 24" />
          <g className="il-vehicle" transform="translate(180, 672)">
            <rect x="0" y="8" width="84" height="24" rx="8" fill={p.crimson} />
            <rect x="14" y="0" width="44" height="16" rx="5" fill={p.ivory} opacity="0.85" />
            <circle cx="18" cy="34" r="7" fill={p.monitorFrame} />
            <circle cx="66" cy="34" r="7" fill={p.monitorFrame} />
          </g>
          {/* Radar overlay on tower */}
          <g transform="translate(1234, 140)" opacity="0.7">
            <circle r="64" stroke={p.crimsonLight} strokeWidth="1" strokeDasharray="4 6" />
            <g className="il-radar">
              <path d="M0,0 L0,-62 A62,62 0 0,1 44,-44 Z" fill={p.crimsonLight} opacity="0.22" />
            </g>
          </g>
        </g>
      )}

      {/* =======================================================
          01 DASHBOARD: SECURITY COMMAND CENTRE
         ======================================================= */}
      {variant === 'dashboard' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Large Monitoring Wall */}
          <rect x="640" y="120" width="680" height="300" rx="12" fill={p.monitorFrame} stroke={p.line} strokeWidth="2" />
          <rect x="668" y="150" width="200" height="140" rx="6" fill={p.screenBg} />
          <g transform="translate(768, 220)">
            <circle r="48" stroke={p.teal} strokeWidth="1.5" strokeDasharray="5 5" />
            <g className="il-radar">
              <path d="M0,0 L0,-46 A46,46 0 0,1 32,-32 Z" fill={p.teal} opacity="0.32" />
            </g>
          </g>
          <rect x="892" y="150" width="400" height="140" rx="6" fill={p.screenBg} />
          <path className="il-flow" d="M910 250 L970 210 L1030 235 L1100 180 L1180 205 L1260 175" stroke={p.emerald} strokeWidth="3" strokeDasharray="10 6" />
          <rect x="668" y="310" width="624" height="82" rx="6" fill={p.screenBg} />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={i} className="il-blink" x={690 + i * 86} y={336} width="58" height="32" rx="4" fill={i % 3 === 0 ? p.crimson : p.teal} opacity="0.7" />
          ))}
          {/* Analysts & Desks */}
          <rect x="700" y="540" width="540" height="16" rx="4" fill={p.desk} />
          <rect x="720" y="556" width="16" height="80" fill={p.deskDark} />
          <rect x="1200" y="556" width="16" height="80" fill={p.deskDark} />
          <Analyst x={790} y={482} shirt={p.crimson} skin={p.skinA} p={p} />
          <Analyst x={990} y={482} shirt={p.teal} skin={p.skinB} p={p} />
          <Analyst x={1150} y={482} shirt={p.sky} skin={p.skinC} p={p} flip />
        </g>
      )}

      {/* =======================================================
          02 ALERTS: THREAT MONITORING FACILITY
         ======================================================= */}
      {variant === 'alerts' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Warning Wall */}
          <g transform="translate(120, 130)">
            <rect x="0" y="0" width="520" height="270" rx="12" fill={p.monitorFrame} stroke={p.crimsonLight} strokeWidth="2" />
            {[0, 1, 2].map((i) => (
              <g key={i} transform={`translate(28, ${30 + i * 74})`}>
                <rect x="0" y="0" width="464" height="58" rx="6" fill={p.screenBg} />
                <polygon className="il-blink" points="28,14 44,44 12,44" fill={i === 0 ? p.crimsonLight : p.amber} />
                <rect x="64" y="18" width="220" height="8" rx="3" fill={p.ivory} opacity="0.7" />
                <rect x="64" y="34" width="140" height="6" rx="2" fill={p.sky} opacity="0.5" />
                <rect className="il-blink" x="380" y="16" width="64" height="24" rx="12" fill={i === 0 ? p.crimson : p.amber} opacity="0.85" />
              </g>
            ))}
          </g>
          <rect x="140" y="540" width="420" height="16" rx="4" fill={p.desk} />
          <Analyst x={240} y={482} shirt={p.amber} skin={p.skinB} p={p} />
          <Analyst x={450} y={482} shirt={p.crimson} skin={p.skinA} p={p} flip />
          <path className="il-flow" d="M640 260 C 740 260, 780 340, 880 320" stroke={p.crimsonLight} strokeWidth="2.5" strokeDasharray="10 8" />
          <circle className="il-packet" cx="650" cy="260" r="5" fill={p.crimsonLight} />
        </g>
      )}

      {/* =======================================================
          03 INCIDENTS: INCIDENT RESPONSE OFFICE
         ======================================================= */}
      {variant === 'incidents' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Evidence Investigation Board */}
          <g transform="translate(740, 120)">
            <rect x="0" y="0" width="560" height="320" rx="10" fill={p.wallAlt} stroke={p.deskDark} strokeWidth="6" />
            <path className="il-flow" d="M100 90 L280 150 L450 85 M280 150 L180 245 M280 150 L410 235" stroke={p.crimsonLight} strokeWidth="2.5" strokeDasharray="8 6" />
            {[
              { x: 60, y: 50, c: p.ivory },
              { x: 240, y: 110, c: p.crimsonLight },
              { x: 410, y: 45, c: p.amber },
              { x: 140, y: 210, c: p.sky },
              { x: 370, y: 195, c: p.emerald },
            ].map((n, i) => (
              <g key={i} transform={`translate(${n.x}, ${n.y})`}>
                <rect width="84" height="64" rx="4" fill={p.screenBg} stroke={n.c} strokeWidth="2" />
                <circle className="il-blink" cx="42" cy="0" r="4.5" fill={p.crimsonLight} />
              </g>
            ))}
          </g>
          <rect x="760" y="545" width="480" height="16" rx="4" fill={p.desk} />
          <Analyst x={860} y={486} shirt={p.sky} skin={p.skinC} p={p} />
          <Analyst x={1090} y={486} shirt={p.emerald} skin={p.skinA} p={p} flip />
        </g>
      )}

      {/* =======================================================
          04 EVENTS: SECURITY EVENT MONITORING FACILITY
         ======================================================= */}
      {variant === 'events' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Streaming Data Wall */}
          <g transform="translate(100, 140)">
            <rect width="580" height="290" rx="10" fill={p.monitorFrame} stroke={p.line} strokeWidth="2" />
            {[0, 1, 2, 3, 4].map((row) => (
              <g key={row} transform={`translate(24, ${36 + row * 48})`}>
                <path
                  className="il-flow"
                  d="M0 16 Q 70 -6, 140 16 T 280 16 T 420 16 T 532 16"
                  stroke={row % 2 === 0 ? p.sky : p.teal}
                  strokeWidth="2.5"
                  strokeDasharray="16 8"
                />
                <circle className="il-packet" cx="20" cy="16" r="4" fill={row % 2 === 0 ? p.amber : p.emerald} />
              </g>
            ))}
          </g>
          <rect x="140" y="540" width="440" height="16" rx="4" fill={p.desk} />
          <Analyst x={230} y={482} shirt={p.teal} skin={p.skinA} p={p} />
          <Analyst x={430} y={482} shirt={p.sky} skin={p.skinB} p={p} flip />
        </g>
      )}

      {/* =======================================================
          05 ENDPOINTS: CONNECTED DEVICE ENVIRONMENT
         ======================================================= */}
      {variant === 'endpoints' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Connected Devices Hub */}
          <path className="il-flow" d="M780 280 L980 200 M780 280 L980 360 M980 200 L1220 260 M980 360 L1220 260" stroke={p.emerald} strokeWidth="2.5" strokeDasharray="8 6" />
          {[
            { x: 720, y: 240, label: 'WS' },
            { x: 940, y: 155, label: 'SRV' },
            { x: 940, y: 315, label: 'LAP' },
            { x: 1180, y: 220, label: 'MAC' },
          ].map((d, i) => (
            <g key={i} transform={`translate(${d.x}, ${d.y})`}>
              <rect width="108" height="72" rx="6" fill={p.monitorFrame} stroke={i === 0 ? p.crimsonLight : p.emerald} strokeWidth="2" />
              <rect x="10" y="10" width="88" height="44" rx="3" fill={p.screenBg} />
              <circle className="il-blink" cx="94" cy="14" r="3.5" fill={i === 0 ? p.crimsonLight : p.emerald} />
              <rect x="30" y="72" width="48" height="8" rx="2" fill={p.deskDark} />
            </g>
          ))}
          <rect x="820" y="540" width="380" height="16" rx="4" fill={p.desk} />
          <Analyst x={960} y={482} shirt={p.emerald} skin={p.skinB} p={p} />
        </g>
      )}

      {/* =======================================================
          06 LOG SOURCES: SERVER & DATA INGESTION FACILITY
         ======================================================= */}
      {variant === 'log-sources' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          <ServerRack x={100} y={240} h={380} p={p} />
          <ServerRack x={210} y={220} h={400} p={p} />
          <ServerRack x={320} y={260} h={360} p={p} />
          <ServerRack x={430} y={230} h={390} p={p} />
          <path className="il-flow" d="M138 240 V160 H640 V310" stroke={p.sky} strokeWidth="3" strokeDasharray="12 8" />
          <path className="il-flow" d="M358 260 V190 H620 V350" stroke={p.emerald} strokeWidth="2.5" strokeDasharray="10 8" />
          <circle className="il-packet" cx="220" cy="160" r="5" fill={p.sky} />
          <circle className="il-packet" cx="380" cy="190" r="4.5" fill={p.emerald} />
          <Analyst x={570} y={505} shirt={p.sky} skin={p.skinA} p={p} flip />
        </g>
      )}

      {/* =======================================================
          07 THREAT INTELLIGENCE: INTELLIGENCE RESEARCH LAB
         ======================================================= */}
      {variant === 'threat-intel' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Globe & Intelligence Graph */}
          <g transform="translate(1030, 290)">
            <circle r="130" fill={p.screenBg} stroke={p.teal} strokeWidth="2" />
            <ellipse rx="130" ry="48" stroke={p.teal} strokeWidth="1" opacity="0.5" />
            <ellipse rx="56" ry="130" stroke={p.teal} strokeWidth="1" opacity="0.5" />
            <g className="il-radar">
              <path d="M0,0 L0,-126 A126,126 0 0,1 90,-90 Z" fill={p.crimsonLight} opacity="0.24" />
            </g>
            {[
              { x: -60, y: -35 },
              { x: 55, y: -50 },
              { x: 40, y: 55 },
              { x: -45, y: 40 },
            ].map((pt, i) => (
              <circle key={i} className="il-blink" cx={pt.x} cy={pt.y} r="6" fill={i % 2 === 0 ? p.crimsonLight : p.amber} />
            ))}
          </g>
          <rect x="780" y="540" width="440" height="16" rx="4" fill={p.desk} />
          <Analyst x={860} y={482} shirt={p.crimson} skin={p.skinC} p={p} />
          <Analyst x={1120} y={482} shirt={p.teal} skin={p.skinB} p={p} flip />
        </g>
      )}

      {/* =======================================================
          08 DETECTION RULES: DETECTION ENGINEERING LAB
         ======================================================= */}
      {variant === 'detection-rules' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Large Code Display */}
          <g transform="translate(110, 140)">
            <rect width="540" height="300" rx="10" fill={p.monitorFrame} stroke={p.sky} strokeWidth="2" />
            <rect x="20" y="20" width="500" height="260" rx="6" fill={p.screenBg} />
            {[0, 1, 2, 3, 4, 5, 6].map((line) => (
              <rect
                key={line}
                className={line % 3 === 0 ? 'il-blink' : undefined}
                x={46 + (line % 2) * 24}
                y={46 + line * 30}
                width={180 + ((line * 67) % 210)}
                height="10"
                rx="4"
                fill={line % 3 === 0 ? p.crimsonLight : line % 2 === 0 ? p.emerald : p.sky}
                opacity="0.75"
              />
            ))}
          </g>
          <rect x="160" y="540" width="420" height="16" rx="4" fill={p.desk} />
          <Analyst x={270} y={482} shirt={p.sky} skin={p.skinA} p={p} />
          <Analyst x={460} y={482} shirt={p.emerald} skin={p.skinC} p={p} flip />
        </g>
      )}

      {/* =======================================================
          09 MITRE ATT&CK: ADVERSARY ANALYSIS CENTRE
         ======================================================= */}
      {variant === 'mitre-attack' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          <g transform="translate(740, 130)">
            <rect width="580" height="300" rx="10" fill={p.monitorFrame} stroke={p.line} strokeWidth="2" />
            {[0, 1, 2, 3, 4, 5, 6].map((col) =>
              [0, 1, 2, 3].map((row) => (
                <rect
                  key={`${col}-${row}`}
                  className={(col + row) % 4 === 0 ? 'il-blink' : undefined}
                  x={28 + col * 76}
                  y={36 + row * 60}
                  width="64"
                  height="42"
                  rx="5"
                  fill={(col + row) % 4 === 0 ? p.crimson : (col + row) % 3 === 0 ? p.amber : p.screenBg}
                  stroke={p.line}
                  strokeWidth="1"
                  opacity="0.88"
                />
              ))
            )}
          </g>
          <rect x="780" y="540" width="440" height="16" rx="4" fill={p.desk} />
          <Analyst x={890} y={482} shirt={p.amber} skin={p.skinB} p={p} />
          <Analyst x={1120} y={482} shirt={p.crimson} skin={p.skinA} p={p} flip />
        </g>
      )}

      {/* =======================================================
          10 PLAYBOOKS: SECURITY AUTOMATION CENTRE
         ======================================================= */}
      {variant === 'playbooks' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          {/* Workflow Nodes */}
          <g transform="translate(110, 160)">
            <path className="il-flow" d="M80 120 H220 M310 120 H440 M265 160 V230 H440" stroke={p.emerald} strokeWidth="3" strokeDasharray="10 6" />
            {[
              { x: 0, y: 80, c: p.sky },
              { x: 220, y: 80, c: p.amber },
              { x: 440, y: 80, c: p.emerald },
              { x: 440, y: 190, c: p.crimsonLight },
            ].map((node, i) => (
              <g key={i} transform={`translate(${node.x}, ${node.y})`}>
                <rect width="120" height="72" rx="10" fill={p.monitorFrame} stroke={node.c} strokeWidth="2.5" />
                <circle className="il-blink" cx="24" cy="36" r="8" fill={node.c} />
                <rect x="44" y="26" width="58" height="8" rx="3" fill={p.ivory} opacity="0.7" />
                <rect x="44" y="42" width="40" height="6" rx="2" fill={p.ivory} opacity="0.4" />
              </g>
            ))}
          </g>
          <rect x="140" y="540" width="420" height="16" rx="4" fill={p.desk} />
          <Analyst x={280} y={482} shirt={p.emerald} skin={p.skinA} p={p} />
        </g>
      )}

      {/* =======================================================
          11 REPORTS & COMPLIANCE: ANALYTICS OFFICE
         ======================================================= */}
      {variant === 'reports' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          <g transform="translate(760, 140)">
            <rect width="540" height="290" rx="10" fill={p.monitorFrame} stroke={p.line} strokeWidth="2" />
            <rect x="24" y="24" width="492" height="242" rx="6" fill={p.screenBg} />
            {[110, 150, 130, 185, 200, 175, 220].map((bh, i) => (
              <rect
                key={i}
                className="il-blink"
                x={64 + i * 62}
                y={248 - bh}
                width="38"
                height={bh}
                rx="4"
                fill={i % 2 === 0 ? p.emerald : p.sky}
                opacity="0.82"
              />
            ))}
          </g>
          <rect x="780" y="540" width="440" height="16" rx="4" fill={p.desk} />
          <Analyst x={890} y={482} shirt={p.sky} skin={p.skinC} p={p} />
          <Analyst x={1100} y={482} shirt={p.crimson} skin={p.skinB} p={p} flip />
        </g>
      )}

      {/* =======================================================
          12 SYSTEM ADMIN: INFRASTRUCTURE CONTROL CENTRE
         ======================================================= */}
      {variant === 'admin' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          <ServerRack x={110} y={210} h={410} p={p} />
          <ServerRack x={220} y={210} h={410} p={p} />
          <rect x="350" y="230" width="260" height="180" rx="10" fill={p.monitorFrame} stroke={p.emerald} strokeWidth="2" />
          <circle className="il-blink" cx="480" cy="320" r="46" stroke={p.emerald} strokeWidth="4" fill="none" strokeDasharray="18 8" />
          <Analyst x={480} y={505} shirt={p.crimson} skin={p.skinA} p={p} />
        </g>
      )}

      {/* =======================================================
          13 UI AUDIT & REPAIR: ENGINEERING WORKSHOP
         ======================================================= */}
      {variant === 'ui-audit' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          <g transform="translate(760, 140)">
            <rect width="540" height="290" rx="10" fill={p.monitorFrame} stroke={p.amber} strokeWidth="2" />
            <rect x="24" y="24" width="492" height="242" rx="6" fill={p.screenBg} />
            {/* Wireframe UI blocks */}
            <rect x="52" y="54" width="120" height="180" rx="4" fill={p.wallAlt} opacity="0.5" />
            <rect x="196" y="54" width="290" height="44" rx="4" fill={p.sky} opacity="0.45" />
            <rect x="196" y="118" width="136" height="116" rx="4" fill={p.emerald} opacity="0.4" />
            <rect x="350" y="118" width="136" height="116" rx="4" fill={p.amber} opacity="0.4" />
            {/* Diagnostic scan beam */}
            <rect className="il-scan" x="24" y="34" width="492" height="6" fill={p.amber} opacity="0.85" />
          </g>
          <rect x="780" y="540" width="440" height="16" rx="4" fill={p.desk} />
          <Analyst x={960} y={482} shirt={p.amber} skin={p.skinC} p={p} />
        </g>
      )}

      {/* =======================================================
          14 SETTINGS: SENTINELX CONFIGURATION CENTRE
         ======================================================= */}
      {variant === 'settings' && (
        <g>
          <rect x="0" y="620" width="1440" height="280" fill={p.floor} />
          <g transform="translate(130, 150)">
            <rect width="500" height="280" rx="12" fill={p.monitorFrame} stroke={p.line} strokeWidth="2" />
            <g transform="translate(250, 140)">
              <circle r="78" stroke={p.teal} strokeWidth="6" strokeDasharray="24 14" className="il-radar" fill="none" />
              <circle r="44" stroke={p.crimsonLight} strokeWidth="3" fill={p.screenBg} />
              <circle className="il-blink" r="14" fill={p.emerald} />
            </g>
          </g>
          <rect x="160" y="540" width="420" height="16" rx="4" fill={p.desk} />
          <Analyst x={290} y={482} shirt={p.teal} skin={p.skinB} p={p} />
          <Analyst x={460} y={482} shirt={p.sky} skin={p.skinA} p={p} flip />
        </g>
      )}
    </svg>
  );
};
