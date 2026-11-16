import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotionPreference } from '../../lib/motion';

export type AegisVariant = 'hero' | 'compact' | 'loader' | 'badge';

export interface AegisCharacterProps {
  variant?: AegisVariant;
  theme?: 'dark' | 'light';
  className?: string;
  showRings?: boolean;
  showTelemetry?: boolean;
}

export const AegisCharacter: React.FC<AegisCharacterProps> = ({
  variant = 'hero',
  theme = 'dark',
  className = '',
  showRings = true,
  showTelemetry = true,
}) => {
  const isReduced = useReducedMotionPreference();
  const isDark = theme === 'dark';

  // SentinelX SOC Color Scheme
  const crimsonAccent = '#F43F5E';
  const emeraldAccent = '#10B981';
  const amberAccent = '#F59E0B';

  const isLoader = variant === 'loader';
  const isBadge = variant === 'badge';

  return (
    <div
      className={`relative flex items-center justify-center select-none pointer-events-none ${className}`}
      aria-label="AEGIS — SentinelX Digital Guardian"
    >
      <svg
        viewBox={isLoader || isBadge ? '160 50 180 200' : '0 0 500 560'}
        className="w-full h-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          {/* Narrow Visor Crimson Beam Glow */}
          <radialGradient id="aegis-visor-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={crimsonAccent} stopOpacity="1" />
            <stop offset="30%" stopColor={crimsonAccent} stopOpacity="0.8" />
            <stop offset="60%" stopColor={amberAccent} stopOpacity="0.3" />
            <stop offset="100%" stopColor={crimsonAccent} stopOpacity="0" />
          </radialGradient>

          {/* Core Telemetry Reactor Radial */}
          <radialGradient id="aegis-core-radial" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={crimsonAccent} stopOpacity="0.9" />
            <stop offset="50%" stopColor={crimsonAccent} stopOpacity="0.3" />
            <stop offset="100%" stopColor={crimsonAccent} stopOpacity="0" />
          </radialGradient>

          {/* Matte Graphite Armor Plates Gradient */}
          <linearGradient id="armor-plate-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isDark ? '#222838' : '#2A3040'} />
            <stop offset="45%" stopColor={isDark ? '#141824' : '#1C202C'} />
            <stop offset="100%" stopColor={isDark ? '#0C0E15' : '#10131B'} />
          </linearGradient>

          {/* Secondary Armor Gradient for Inset Panels */}
          <linearGradient id="armor-inset-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isDark ? '#181E2B' : '#222736'} />
            <stop offset="100%" stopColor={isDark ? '#090B10' : '#11141D'} />
          </linearGradient>

          {/* Beveled Chamfer Edge Highlight */}
          <linearGradient id="armor-edge-highlight" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.25)" />
            <stop offset="50%" stopColor="rgba(244, 63, 94, 0.45)" />
            <stop offset="100%" stopColor="rgba(255, 255, 255, 0.12)" />
          </linearGradient>

          {/* Chest Shield Emblem Gradient */}
          <linearGradient id="shield-emblem-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E2330" />
            <stop offset="50%" stopColor="#0B0D14" />
            <stop offset="100%" stopColor="#181C26" />
          </linearGradient>

          {/* Visor Glare Shadow Filter */}
          <filter id="aegis-visor-filter" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow
              dx="0"
              dy="0"
              stdDeviation="8"
              floodColor={crimsonAccent}
              floodOpacity="0.85"
            />
          </filter>

          {/* Guardian Drop Shadow Filter */}
          <filter id="aegis-body-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow
              dx="0"
              dy="16"
              stdDeviation="24"
              floodColor={crimsonAccent}
              floodOpacity={isDark ? '0.22' : '0.12'}
            />
          </filter>
        </defs>

        {/* =========================================================================
            LAYER 1: 3D PERSPECTIVE ORBITAL DEFENSE LATTICE RINGS
            ========================================================================= */}
        {showRings && !isLoader && !isBadge && (
          <g transform="translate(250, 270)" opacity={isDark ? 0.75 : 0.6}>
            {/* Outer Concentric Tilted Ring (60s rotation) */}
            {!isReduced ? (
              <motion.g
                animate={{ rotate: 360 }}
                transition={{ duration: 54, repeat: Infinity, ease: 'linear' }}
              >
                <ellipse
                  rx="220"
                  ry="78"
                  transform="rotate(-28)"
                  fill="none"
                  stroke={crimsonAccent}
                  strokeWidth="1.2"
                  strokeOpacity={0.25}
                  strokeDasharray="14 18 36 12"
                />
                <circle cx="220" cy="0" r="3" fill={crimsonAccent} />
                <circle cx="-220" cy="0" r="2" fill={emeraldAccent} />
              </motion.g>
            ) : (
              <ellipse
                rx="220"
                ry="78"
                transform="rotate(-28)"
                fill="none"
                stroke={crimsonAccent}
                strokeWidth="1.2"
                strokeOpacity={0.25}
                strokeDasharray="14 18 36 12"
              />
            )}

            {/* Middle Counter-Rotating Ring */}
            {!isReduced ? (
              <motion.g
                animate={{ rotate: -360 }}
                transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
              >
                <ellipse
                  rx="185"
                  ry="64"
                  transform="rotate(38)"
                  fill="none"
                  stroke={emeraldAccent}
                  strokeWidth="1.2"
                  strokeOpacity={0.3}
                  strokeDasharray="22 16 48 14"
                />
                <circle cx="185" cy="0" r="2.5" fill={emeraldAccent} />
              </motion.g>
            ) : (
              <ellipse
                rx="185"
                ry="64"
                transform="rotate(38)"
                fill="none"
                stroke={emeraldAccent}
                strokeWidth="1.2"
                strokeOpacity={0.3}
                strokeDasharray="22 16 48 14"
              />
            )}

            {/* Inner Fast Telemetry Compass */}
            <circle
              r="140"
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="0.8"
              strokeDasharray="3 6"
            />
          </g>
        )}

        {/* =========================================================================
            LAYER 2: AMBIENT TELEMETRY DATA PARTICLES & NODES
            ========================================================================= */}
        {showTelemetry && !isLoader && !isBadge && (
          <g opacity={0.65}>
            <circle cx="85" cy="180" r="2" fill={crimsonAccent} opacity="0.6" />
            <circle cx="415" cy="160" r="2" fill={emeraldAccent} opacity="0.7" />
            <circle cx="110" cy="380" r="1.5" fill={emeraldAccent} opacity="0.5" />
            <circle cx="390" cy="390" r="2" fill={crimsonAccent} opacity="0.6" />
            <circle cx="250" cy="485" r="1.5" fill={crimsonAccent} opacity="0.7" />
          </g>
        )}

        {/* =========================================================================
            LAYER 3: AEGIS CHARACTER CHASSIS & ARMOR (Smooth Infinite Levitating Float)
            ========================================================================= */}
        <motion.g
          animate={isReduced ? {} : { y: [-7, 7, -7] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
          filter="url(#aegis-body-shadow)"
        >
          {/* Ambient Core Backlight Radiance */}
          <circle cx="250" cy="270" r="110" fill="url(#aegis-core-radial)" opacity={0.35} />

          {/* -------------------------------------------------------------
              A. ARTICULATED MATTE GRAPHITE SHOULDER PAULDRONS
              ------------------------------------------------------------- */}
          {!isLoader && !isBadge && (
            <g id="aegis-shoulders">
              {/* Left Pauldron (Viewer's Left) */}
              <polygon
                points="110,240 185,210 180,290 95,310 90,260"
                fill="url(#armor-plate-grad)"
                stroke="url(#armor-edge-highlight)"
                strokeWidth="1.5"
              />
              <polygon
                points="120,245 175,222 170,280 105,296"
                fill="url(#armor-inset-grad)"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="1"
              />
              {/* Hydraulic joint bolts */}
              <circle cx="108" cy="275" r="3.5" fill="#141822" stroke={crimsonAccent} strokeWidth="1" />
              <line x1="125" y1="235" x2="165" y2="280" stroke={crimsonAccent} strokeWidth="1" strokeOpacity="0.4" strokeDasharray="3 3" />

              {/* Right Pauldron (Viewer's Right) */}
              <polygon
                points="390,240 315,210 320,290 405,310 410,260"
                fill="url(#armor-plate-grad)"
                stroke="url(#armor-edge-highlight)"
                strokeWidth="1.5"
              />
              <polygon
                points="380,245 325,222 330,280 395,296"
                fill="url(#armor-inset-grad)"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="1"
              />
              {/* Hydraulic joint bolts */}
              <circle cx="392" cy="275" r="3.5" fill="#141822" stroke={crimsonAccent} strokeWidth="1" />
              <line x1="375" y1="235" x2="335" y2="280" stroke={crimsonAccent} strokeWidth="1" strokeOpacity="0.4" strokeDasharray="3 3" />
            </g>
          )}

          {/* -------------------------------------------------------------
              B. HEAVY REINFORCED TORSO & CHEST AEGIS CHASSIS
              ------------------------------------------------------------- */}
          {!isLoader && !isBadge && (
            <g id="aegis-torso">
              {/* Outer Heavy Torso Silhouette */}
              <polygon
                points="170,220 330,220 345,340 320,430 250,470 180,430 155,340"
                fill="url(#armor-plate-grad)"
                stroke="url(#armor-edge-highlight)"
                strokeWidth="2"
              />

              {/* Left Pectoral Armor Plate */}
              <polygon
                points="178,230 242,230 242,320 185,345 168,285"
                fill="url(#armor-inset-grad)"
                stroke="rgba(255, 255, 255, 0.12)"
                strokeWidth="1"
              />
              {/* Left Armor Panel Seams */}
              <line x1="185" y1="250" x2="235" y2="295" stroke={crimsonAccent} strokeWidth="1.2" strokeOpacity="0.5" strokeDasharray="4 3" />
              <circle cx="215" cy="275" r="2" fill={emeraldAccent} />

              {/* Right Pectoral Armor Plate */}
              <polygon
                points="322,230 258,230 258,320 315,345 332,285"
                fill="url(#armor-inset-grad)"
                stroke="rgba(255, 255, 255, 0.12)"
                strokeWidth="1"
              />
              {/* Right Armor Panel Seams */}
              <line x1="315" y1="250" x2="265" y2="295" stroke={crimsonAccent} strokeWidth="1.2" strokeOpacity="0.5" strokeDasharray="4 3" />
              <circle cx="285" cy="275" r="2" fill={emeraldAccent} />

              {/* Abdominal Articulation Plates */}
              <polygon
                points="200,355 250,345 300,355 292,395 250,410 208,395"
                fill="#0A0D13"
                stroke="rgba(255, 255, 255, 0.08)"
                strokeWidth="1"
              />
              <line x1="210" y1="375" x2="290" y2="375" stroke={crimsonAccent} strokeWidth="1" strokeOpacity="0.3" strokeDasharray="3 4" />

              {/* ---------------------------------------------------------
                  C. CENTRAL SENTINELX CHEST SHIELD EMBLEM
                  --------------------------------------------------------- */}
              <g id="aegis-chest-shield" transform="translate(0, 10)">
                {/* Shield Outer Bezel Frame */}
                <path
                  d="M 250 255 L 285 268 C 285 306, 268 326, 250 334 C 232 326, 215 306, 215 268 Z"
                  fill="url(#shield-emblem-grad)"
                  stroke={crimsonAccent}
                  strokeWidth="2"
                  filter="url(#aegis-visor-filter)"
                />

                {/* Inner Shield Bevel */}
                <path
                  d="M 250 262 L 278 273 C 278 302, 264 318, 250 325 C 236 318, 222 302, 222 273 Z"
                  fill="#0E121B"
                  stroke="rgba(255, 255, 255, 0.15)"
                  strokeWidth="1"
                />

                {/* SentinelX "X" Precision Laser-Cut Emblem */}
                <g transform="translate(250, 292)">
                  <path
                    d="M -12 -12 L -6 -12 L 0 -3 L 6 -12 L 12 -12 L 3 0 L 12 12 L 6 12 L 0 3 L -6 12 L -12 12 L -3 0 Z"
                    fill={crimsonAccent}
                  />
                  <circle cx="0" cy="0" r="2.5" fill="#FFFFFF" />
                </g>
              </g>

              {/* Lower Sovereign Reactor Core Hexagon */}
              <polygon
                points="250,420 268,432 268,452 250,464 232,452 232,432"
                fill="#07090D"
                stroke={emeraldAccent}
                strokeWidth="1.2"
                strokeOpacity="0.8"
              />
              <circle cx="250" cy="442" r="4.5" fill={emeraldAccent} />
            </g>
          )}

          {/* -------------------------------------------------------------
              D. CYBERNETIC HEAVY COMPOSITE NECK & TRACHEA RING
              ------------------------------------------------------------- */}
          <g id="aegis-neck">
            <polygon
              points="218,195 282,195 292,230 208,230"
              fill="#0E121A"
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth="1.2"
            />
            {/* Neck Hydraulic Ring Piston Lines */}
            <line x1="228" y1="202" x2="228" y2="224" stroke={crimsonAccent} strokeWidth="1.5" strokeOpacity="0.6" />
            <line x1="242" y1="200" x2="242" y2="226" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.3" />
            <line x1="258" y1="200" x2="258" y2="226" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.3" />
            <line x1="272" y1="202" x2="272" y2="224" stroke={crimsonAccent} strokeWidth="1.5" strokeOpacity="0.6" />
          </g>

          {/* -------------------------------------------------------------
              E. SIGNATURE GUARDIAN HELMET (Graphite Facets & Crest)
              ------------------------------------------------------------- */}
          <g id="aegis-helmet">
            {/* Top Aerodynamic Cybernetic Crest */}
            <polygon
              points="250,55 264,88 260,118 240,118 236,88"
              fill="url(#armor-plate-grad)"
              stroke="url(#armor-edge-highlight)"
              strokeWidth="1.5"
            />
            {/* Crest Laser Conduit */}
            <line x1="250" y1="62" x2="250" y2="114" stroke={crimsonAccent} strokeWidth="1.5" />

            {/* Cranium / Brow Main Armor Shell */}
            <polygon
              points="236,88 264,88 296,104 316,134 312,175 290,205 250,222 210,205 188,175 184,134 204,104"
              fill="url(#armor-plate-grad)"
              stroke="url(#armor-edge-highlight)"
              strokeWidth="2"
            />

            {/* Left Temple Plate with Neural Circuitry Traces */}
            <polygon
              points="194,115 230,105 220,132 188,136"
              fill="url(#armor-inset-grad)"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="1"
            />
            <line x1="198" y1="122" x2="216" y2="120" stroke={crimsonAccent} strokeWidth="1" strokeOpacity="0.6" />
            <circle cx="218" cy="120" r="1.5" fill={emeraldAccent} />

            {/* Right Temple Plate with Neural Circuitry Traces */}
            <polygon
              points="306,115 270,105 280,132 312,136"
              fill="url(#armor-inset-grad)"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="1"
            />
            <line x1="302" y1="122" x2="284" y2="120" stroke={crimsonAccent} strokeWidth="1" strokeOpacity="0.6" />
            <circle cx="282" cy="120" r="1.5" fill={emeraldAccent} />

            {/* Angular Heavy Brow Plate */}
            <polygon
              points="200,134 250,126 300,134 294,142 250,136 206,142"
              fill="#0D1017"
              stroke={crimsonAccent}
              strokeWidth="1"
              strokeOpacity="0.7"
            />

            {/* ---------------------------------------------------------
                F. THE SIGNATURE NARROW GLOWING RED VISOR
                --------------------------------------------------------- */}
            <g id="aegis-visor">
              {/* Visor Recessed Cavity Background */}
              <polygon
                points="198,142 240,138 260,138 302,142 296,156 258,152 242,152 204,156"
                fill="#000000"
                stroke="#181C26"
                strokeWidth="1"
              />

              {/* Razor-Sharp Glowing Crimson Optic Slit */}
              <polygon
                points="202,144 240,140 260,140 298,144 294,153 258,150 242,150 206,153"
                fill="url(#aegis-visor-glow)"
                filter="url(#aegis-visor-filter)"
              />

              {/* Core Hot White/Crimson Laser Filament */}
              <path
                d="M 205 148 L 241 145 L 259 145 L 295 148"
                stroke="#FFFFFF"
                strokeWidth="1.4"
                strokeLinecap="round"
                opacity={0.9}
              />

              {/* Dynamic Horizontal Scanning Laser Glare (Respects Reduced Motion) */}
              {!isReduced && (
                <motion.rect
                  x="200"
                  y="142"
                  width="20"
                  height="12"
                  rx="4"
                  fill="#FFFFFF"
                  opacity={0.8}
                  filter="url(#aegis-visor-filter)"
                  animate={{
                    x: [200, 280, 200],
                    opacity: [0.3, 0.9, 0.3],
                  }}
                  transition={{
                    duration: 3.6,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
              )}
            </g>

            {/* Rebreather Faceplate & Tactical Jawline */}
            <polygon
              points="212,165 240,160 260,160 288,165 278,212 250,222 222,212"
              fill="#0A0C12"
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth="1.2"
            />

            {/* Rebreather Micro Acoustic Vents */}
            <g opacity={0.65}>
              <line x1="234" y1="178" x2="266" y2="178" stroke={crimsonAccent} strokeWidth="1.2" />
              <line x1="236" y1="186" x2="264" y2="186" stroke="rgba(255, 255, 255, 0.3)" strokeWidth="1" />
              <line x1="239" y1="194" x2="261" y2="194" stroke={emeraldAccent} strokeWidth="1.2" />
              <line x1="243" y1="202" x2="257" y2="202" stroke={crimsonAccent} strokeWidth="1" />
            </g>

            {/* Chin Anchor Point */}
            <polygon
              points="245,216 255,216 252,224 248,224"
              fill={crimsonAccent}
            />
          </g>
        </motion.g>

        {/* =========================================================================
            LAYER 4: HUD STATUS TELEMETRY LABELS
            ========================================================================= */}
        {showTelemetry && !isLoader && !isBadge && (
          <g transform="translate(250, 520)">
            <text
              x="0"
              y="0"
              textAnchor="middle"
              fill={crimsonAccent}
              fontSize="10"
              fontFamily="ui-monospace, monospace"
              fontWeight="700"
              letterSpacing="0.16em"
            >
              AEGIS // DIGITAL GUARDIAN
            </text>
            <text
              x="0"
              y="14"
              textAnchor="middle"
              fill={emeraldAccent}
              fontSize="8.5"
              fontFamily="ui-monospace, monospace"
              fontWeight="600"
              letterSpacing="0.1em"
            >
              AUTONOMOUS THREAT INTERCEPTION: ARMED
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
