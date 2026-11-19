import React, { useRef, useState, useEffect } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'motion/react';
import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { useRouter } from '../../context/RouterContext';
import { useReducedMotionPreference, DURATION, EASING } from '../../lib/motion';

/**
 * HeroSection — Cinematic Hero (Scene 01)
 *
 * Implements a full-screen, Kage-inspired cinematic cybersecurity hero:
 * - Direct visual integration with the persistent 3D Security Core and WebGL canvas.
 * - Confident editorial typography: "SEE EVERYTHING. STOP THREATS."
 * - Minimal, quiet chrome adhering to Emil Kowalski's design engineering principles.
 * - Interactive pointer parallax & smooth introductory stagger animation.
 * - Dual CTAs: "Explore SentinelX" & "View GitHub".
 * - Monospace telemetry indicators and vertical scroll invitation.
 */
export const HeroSection: React.FC = () => {
  const { navigate } = useRouter();
  const isReducedMotion = useReducedMotionPreference();
  const containerRef = useRef<HTMLElement>(null);

  // Mouse position tracking for subtle interactive parallax
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (isReducedMotion) return;
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      setMousePos({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isReducedMotion]);

  const { scrollY } = useScroll();
  const smoothScrollY = useSpring(scrollY, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.5,
  });

  // Smooth departure upon scrolling into Scene 2 (Observe)
  const contentOpacity = useTransform(smoothScrollY, [0, 450], [1, 0]);
  const contentY = useTransform(smoothScrollY, [0, 450], [0, isReducedMotion ? 0 : -60]);
  const contentScale = useTransform(smoothScrollY, [0, 450], [1, isReducedMotion ? 1 : 0.96]);

  const handleExplore = () => {
    navigate('#observe');
  };

  return (
    <section
      ref={containerRef}
      id="overview"
      className="relative min-h-screen flex flex-col justify-between pt-28 pb-12 sm:pt-36 sm:pb-16 text-center overflow-hidden select-none"
    >
      {/* Top Spacer / Positioning Buffer */}
      <div className="w-full h-2" aria-hidden="true" />

      {/* Main Hero Editorial Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full flex flex-col justify-between flex-1 my-auto pt-4 sm:pt-8">
        {/* Top Editorial Tier: Eyebrow + Cinematic Headline */}
        <motion.div
          style={{
            opacity: contentOpacity,
            y: contentY,
            scale: contentScale,
            x: isReducedMotion ? 0 : mousePos.x * 10,
          }}
          className="flex flex-col items-center space-y-4 sm:space-y-5 will-change-transform text-center"
        >
          {/* Eyebrow Metadata Badge */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DURATION.standard, ease: EASING.enter, delay: 0.05 }}
            className="inline-flex items-center"
          >
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-[#0c0c10]/75 backdrop-blur-md shadow-xs text-xs font-mono text-muted-foreground">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              <span className="tracking-wide">
                <span className="text-foreground font-semibold">SENTINELX</span> // SOVEREIGN SECURITY ARCHITECTURE
              </span>
            </div>
          </motion.div>

          {/* Main Cinematic Headline */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DURATION.standard, ease: EASING.enter, delay: 0.12 }}
            className="space-y-1"
          >
            <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-[76px] font-extrabold tracking-[-0.035em] text-foreground leading-[1.04] uppercase">
              SEE EVERYTHING.
              <span className="block mt-1 sm:mt-2 text-primary drop-shadow-[0_0_20px_rgba(255,51,34,0.3)]">
                STOP THREATS.
              </span>
            </h1>
          </motion.div>
        </motion.div>

        {/* Center Spatial Breathing Window: Dedicated 3D Core Amphitheater */}
        <div className="w-full h-32 sm:h-44 md:h-52 pointer-events-none select-none" aria-hidden="true" />

        {/* Lower Editorial Tier: Supporting Copy + Action Row */}
        <motion.div
          style={{
            opacity: contentOpacity,
            y: contentY,
            x: isReducedMotion ? 0 : mousePos.x * 6,
          }}
          className="flex flex-col items-center space-y-4 sm:space-y-5 will-change-transform text-center max-w-2xl mx-auto"
        >
          {/* Supporting Copy with crisp contrast */}
          <motion.p
            initial={isReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DURATION.standard, ease: EASING.enter, delay: 0.18 }}
            className="text-sm sm:text-base md:text-lg text-muted-foreground leading-relaxed font-normal px-4 py-1.5 rounded-lg bg-background/50 dark:bg-black/40 backdrop-blur-xs border border-border/40 dark:border-white/[0.04]"
          >
            An intelligent security monitoring and threat detection platform designed to give you
            visibility, context and control over your infrastructure.
          </motion.p>

          {/* Action Button Row */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DURATION.standard, ease: EASING.enter, delay: 0.24 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-1 w-full sm:w-auto"
          >
            {/* Primary CTA: Explore SentinelX */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
              onClick={handleExplore}
              className="inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-lg text-sm font-semibold bg-[#dc2626] hover:bg-[#b91c1c] text-white shadow-lg shadow-red-600/25 transition-[background-color,box-shadow] w-full sm:w-auto group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <span>Explore SentinelX</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </motion.button>

            {/* Secondary CTA: View GitHub */}
            <motion.a
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
              href="https://github.com/priyam11073/SentinelX"
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center justify-center gap-2.5 h-12 px-7 rounded-lg text-sm font-medium border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-[#121217]/75 backdrop-blur-md hover:bg-surface dark:hover:bg-[#1a1a22] text-foreground hover:border-border dark:hover:border-white/20 transition-all shadow-xs w-full sm:w-auto cursor-pointer"
            >
              <svg className="h-4 w-4 fill-current text-muted-foreground group-hover:text-foreground transition-colors" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
              <span>View GitHub</span>
            </motion.a>
          </motion.div>
        </motion.div>
      </div>

      {/* Bottom Telemetry HUD Ribbon & Scroll Invitation */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pt-8 sm:pt-12">
        <motion.div
          style={{ opacity: contentOpacity }}
          className="flex flex-col items-center space-y-6"
        >
          {/* Tactical Telemetry Strip */}
          <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4 border-t border-border/80 dark:border-white/[0.08] pt-6 sm:pt-8 text-left font-mono">
            <div className="p-2.5 sm:p-3 rounded-lg border border-border/60 dark:border-white/[0.05] bg-surface/50 dark:bg-white/[0.02] backdrop-blur-xs">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Detection Engine</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>Deterministic AST</span>
              </div>
            </div>

            <div className="p-2.5 sm:p-3 rounded-lg border border-border/60 dark:border-white/[0.05] bg-surface/50 dark:bg-white/[0.02] backdrop-blur-xs">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Kernel Latency</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>&lt; 4ms Sub-kernel</span>
              </div>
            </div>

            <div className="p-2.5 sm:p-3 rounded-lg border border-border/60 dark:border-white/[0.05] bg-surface/50 dark:bg-white/[0.02] backdrop-blur-xs">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">MITRE ATT&CK</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-0.5">
                <CheckCircle2 className="h-3 w-3 text-primary shrink-0" />
                <span>Behavioral Coverage</span>
              </div>
            </div>

            <div className="p-2.5 sm:p-3 rounded-lg border border-border/60 dark:border-white/[0.05] bg-surface/50 dark:bg-white/[0.02] backdrop-blur-xs">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider">WAN Egress</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-0.5">
                <Lock className="h-3 w-3 text-emerald-500 shrink-0" />
                <span>Zero Packets / Air-Gap</span>
              </div>
            </div>
          </div>

          {/* Interactive Scroll Cue */}
          <button
            onClick={handleExplore}
            className="group flex flex-col items-center gap-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-lg p-1"
            aria-label="Scroll to observe network telemetry"
          >
            <span className="tracking-widest uppercase text-[10px]">SCROLL TO OBSERVE</span>
            <div className="w-4 h-7 rounded-lg border border-border/80 dark:border-white/20 flex items-start justify-center p-1">
              <motion.div
                animate={isReducedMotion ? {} : { y: [0, 8, 0] }}
                transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
                className="w-1 h-1.5 rounded-sm bg-primary"
              />
            </div>
          </button>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
