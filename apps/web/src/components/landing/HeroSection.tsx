import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'motion/react';
import { ArrowRight, Terminal, Lock, Radio } from 'lucide-react';
import { HeroVisual } from './HeroVisual';
import { useRouter } from '../../context/RouterContext';
import { useReducedMotionPreference } from '../../lib/motion';

export const HeroSection: React.FC = () => {
  const { navigate } = useRouter();
  const isReducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement>(null);

  // High-precision scroll tracking across the hero viewport
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const smoothHeroProgress = useSpring(scrollYProgress, {
    stiffness: 85,
    damping: 26,
    restDelta: 0.001,
  });

  // =========================================================================
  // CINEMATIC DEPTH & APPROACH TRANSFORMS (ZOOM PARALLAX TOWARDS VIEWER)
  // =========================================================================

  // Far background ambient spotlight & network depth
  const farBgScale = useTransform(smoothHeroProgress, [0, 1], [1, isReducedMotion ? 1 : 1.15]);
  const farBgOpacity = useTransform(smoothHeroProgress, [0, 0.5, 1], [0.25, 0.45, 0.05]);
  const farBgY = useTransform(smoothHeroProgress, [0, 1], [0, isReducedMotion ? 0 : 90]);

  // Midground approaching geometric panels (Approaches camera, scales up, passes viewer)
  const midgroundZ = useTransform(smoothHeroProgress, [0, 1], [0, isReducedMotion ? 0 : 260]);
  const midgroundScale = useTransform(smoothHeroProgress, [0, 1], [1, isReducedMotion ? 1 : 1.32]);
  const midgroundOpacity = useTransform(smoothHeroProgress, [0, 0.6, 1], [0.75, 0.95, 0]);
  const midgroundRotate = useTransform(smoothHeroProgress, [0, 1], [0, isReducedMotion ? 0 : -8]);
  const midgroundY = useTransform(smoothHeroProgress, [0, 1], [0, isReducedMotion ? 0 : 70]);

  // Dedicated Background-to-Foreground Approaching Dimensional Construct
  const bgToFgZ = useTransform(smoothHeroProgress, [0, 0.45, 0.9], [isReducedMotion ? 0 : -320, isReducedMotion ? 0 : 40, isReducedMotion ? 0 : 360]);
  const bgToFgScale = useTransform(smoothHeroProgress, [0, 0.45, 0.9], [isReducedMotion ? 1 : 0.65, isReducedMotion ? 1 : 1.1, isReducedMotion ? 1 : 1.6]);
  const bgToFgOpacity = useTransform(smoothHeroProgress, [0, 0.25, 0.65, 0.95], [isReducedMotion ? 0.2 : 0.15, isReducedMotion ? 0.6 : 0.85, isReducedMotion ? 0.7 : 0.95, 0]);
  const bgToFgRotate = useTransform(smoothHeroProgress, [0, 1], [0, isReducedMotion ? 0 : 35]);

  // Foreground Security Visual — Grounded & Dimensional
  const visualScale = useTransform(smoothHeroProgress, [0, 1], [1, isReducedMotion ? 1 : 0.96]);
  const visualY = useTransform(smoothHeroProgress, [0, 1], [0, isReducedMotion ? 0 : 36]);
  const visualRotateX = useTransform(smoothHeroProgress, [0, 1], [0, isReducedMotion ? 0 : 6]);

  // Header content fade and slight upward drift on deep scroll
  const headerOpacity = useTransform(smoothHeroProgress, [0, 0.75], [1, isReducedMotion ? 1 : 0.15]);
  const headerY = useTransform(smoothHeroProgress, [0, 0.75], [0, isReducedMotion ? 0 : -28]);

  return (
    <section
      ref={sectionRef}
      id="overview"
      style={{ perspective: 1200 }}
      className="relative pt-28 pb-14 sm:pt-32 sm:pb-20 text-left overflow-hidden min-h-[95vh] flex flex-col justify-center"
    >
      {/* =========================================================================
          FAR BACKGROUND: DISTANT NETWORK STRUCTURES & AMBIENT ILLUMINATION
         ========================================================================= */}
      <motion.div
        style={{
          scale: farBgScale,
          opacity: farBgOpacity,
          y: farBgY,
        }}
        className="absolute inset-0 pointer-events-none -z-20 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute top-1/4 right-1/4 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-primary/20 via-indigo-600/15 to-transparent blur-[120px]" />
        <div className="absolute top-1/3 left-10 w-[450px] h-[450px] rounded-full bg-gradient-to-tr from-sky-500/12 via-blue-600/10 to-transparent blur-[100px]" />

        {/* Faint Distant Constellation Nodes */}
        <svg className="w-full h-full opacity-20 dark:opacity-30">
          <circle cx="15%" cy="25%" r="2" className="fill-primary" />
          <circle cx="35%" cy="18%" r="1.5" className="fill-indigo-400" />
          <circle cx="75%" cy="28%" r="2" className="fill-primary" />
          <circle cx="85%" cy="40%" r="2.5" className="fill-sky-400" />
          <line x1="15%" y1="25%" x2="35%" y2="18%" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 3" className="text-primary/40" />
          <line x1="75%" y1="28%" x2="85%" y2="40%" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3 3" className="text-primary/40" />
        </svg>
      </motion.div>

      {/* =========================================================================
          MIDGROUND: APPROACHING TELEMETRY CONDUITS & GEOMETRIC STRUCTURES
         ========================================================================= */}
      <motion.div
        style={{
          z: midgroundZ,
          scale: midgroundScale,
          opacity: midgroundOpacity,
          rotate: midgroundRotate,
          y: midgroundY,
          transformStyle: 'preserve-3d',
        }}
        className="absolute inset-0 pointer-events-none -z-10 hidden sm:block will-change-transform"
        aria-hidden="true"
      >
        {/* Floating Top-Right Security Telemetry Node */}
        <div className="absolute top-16 right-[12%] p-3 rounded-lg border border-white/10 dark:border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-md shadow-2xl text-xs font-mono text-muted-foreground flex items-center gap-2.5">
          <Radio className="h-4 w-4 text-emerald-500 animate-pulse" />
          <div>
            <div className="text-[10px] text-foreground font-semibold">ETW KERNEL HOOK</div>
            <div className="text-[9px] text-muted-foreground">LATENCY: 0.8ms • 0 SPOOL</div>
          </div>
        </div>

        {/* Floating Mid-Left Sovereign Cryptographic Anchor */}
        <div className="absolute top-[48%] left-[4%] p-2.5 rounded-lg border border-white/10 dark:border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-md shadow-2xl text-xs font-mono text-muted-foreground flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-primary" />
          <span className="text-[10px] text-foreground">SOVEREIGN AIR-GAP VALIDATED</span>
        </div>
      </motion.div>

      {/* =========================================================================
          BACKGROUND-TO-FOREGROUND: DIMENSIONAL RADAR CONSTRUCT THAT APPROACHES & CROSSES
         ========================================================================= */}
      <motion.div
        style={{
          z: bgToFgZ,
          scale: bgToFgScale,
          opacity: bgToFgOpacity,
          rotate: bgToFgRotate,
          transformStyle: 'preserve-3d',
        }}
        className="absolute inset-0 pointer-events-none -z-5 overflow-hidden flex items-center justify-center will-change-transform"
        aria-hidden="true"
      >
        <div className="relative w-[780px] h-[780px]">
          <svg className="w-full h-full" viewBox="0 0 780 780" fill="none">
            <circle cx="390" cy="390" r="360" stroke="currentColor" strokeWidth="1" strokeDasharray="4 8" className="text-primary/25" />
            <polygon points="390,40 730,215 730,565 390,740 50,565 50,215" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 6" className="text-indigo-400/30" />
            <circle cx="390" cy="390" r="240" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 4" className="text-sky-400/25" />
            <line x1="390" y1="20" x2="390" y2="760" stroke="currentColor" strokeWidth="0.8" strokeDasharray="4 6" className="text-primary/15" />
            <line x1="20" y1="390" x2="760" y2="390" stroke="currentColor" strokeWidth="0.8" strokeDasharray="4 6" className="text-primary/15" />
          </svg>
        </div>
      </motion.div>

      {/* =========================================================================
          FOREGROUND: EDITORIAL CONTENT & INTERACTIVE TOPOLOGY INSTRUMENT
         ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        {/* Editorial Narrative Header */}
        <motion.div
          style={{ opacity: headerOpacity, y: headerY }}
          className="max-w-3xl space-y-5"
        >
          {/* Status Meta Tag */}
          <div className="inline-flex flex-wrap items-center gap-2 text-[11px] sm:text-xs font-mono text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span>Air-gapped architecture • Windows telemetry • Zero cloud egress</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[54px] font-semibold tracking-tight text-foreground leading-[1.12]">
            Offline-first endpoint detection and incident triage for Windows infrastructure
          </h1>

          {/* Supporting Copy */}
          <p className="text-sm sm:text-base md:text-lg text-muted-foreground max-w-2xl leading-relaxed">
            Collect Windows kernel event telemetry, evaluate MITRE ATT&CK rules with sub-second latency,
            and contain compromised hosts—entirely on your sovereign private network.
          </p>

          {/* Dual Action CTAs */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2">
            <motion.button
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.08 }}
              onClick={() => navigate('#capabilities')}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs w-full sm:w-auto"
            >
              <span>Explore platform</span>
              <ArrowRight className="h-4 w-4" />
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.08 }}
              onClick={() => navigate('/login')}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg text-sm font-medium border border-white/10 bg-white/[0.04] dark:bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.08] text-foreground transition-colors shadow-xs w-full sm:w-auto"
            >
              <Terminal className="h-4 w-4 text-muted-foreground" />
              <span>Analyst sign in</span>
            </motion.button>
          </div>
        </motion.div>

        {/* Foreground 3D Interactive Topology Console */}
        <motion.div
          style={{
            scale: visualScale,
            y: visualY,
            rotateX: visualRotateX,
            transformStyle: 'preserve-3d',
          }}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.1 }}
          className="mt-12 sm:mt-14 will-change-transform"
        >
          <HeroVisual />
        </motion.div>
      </div>
    </section>
  );
};
