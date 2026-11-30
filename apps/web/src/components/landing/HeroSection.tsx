import React, { useRef, useEffect } from 'react';
import { motion, useScroll, useTransform, useSpring, useMotionValue } from 'motion/react';
import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { useRouter } from '../../context/RouterContext';
import { useReducedMotionPreference, EASING } from '../../lib/motion';
import { useLiquidGlassRef } from '../glass/LiquidGlassProvider';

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
  const badgeGlassRef = useLiquidGlassRef<HTMLDivElement>('ios');
  const subtitleGlassRef = useLiquidGlassRef<HTMLParagraphElement>('ios');

  // Pointer parallax via MotionValues (zero React re-renders during scroll/mouse movement)
  const rawMouseX = useMotionValue(0);
  const smoothMouseX = useSpring(rawMouseX, { stiffness: 110, damping: 24, restDelta: 0.001 });
  const topParallaxX = useTransform(smoothMouseX, (v) => (isReducedMotion ? 0 : v * 10));
  const bottomParallaxX = useTransform(smoothMouseX, (v) => (isReducedMotion ? 0 : v * 6));

  useEffect(() => {
    if (isReducedMotion) {
      rawMouseX.set(0);
      return;
    }
    const handleMouseMove = (e: MouseEvent) => {
      rawMouseX.set((e.clientX / window.innerWidth - 0.5) * 2);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isReducedMotion, rawMouseX]);

  const { scrollY } = useScroll();
  const smoothScrollY = useSpring(scrollY, {
    stiffness: 90,
    damping: 24,
    mass: 0.8,
    restDelta: 0.1,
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
      data-sx-scene="core"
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
            x: topParallaxX,
          }}
          className="flex flex-col items-center space-y-4 sm:space-y-5 will-change-transform text-center"
        >
          {/* Eyebrow Metadata */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASING.enter }}
            className="inline-flex items-center"
          >
            <div
              ref={badgeGlassRef}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs font-mono text-muted-foreground"
            >
              <span className="inline-flex rounded-full h-2 w-2 bg-[var(--red)]" />
              <span>
                <span className="text-foreground font-semibold">Sentinel<span className="text-[var(--red)]">X</span></span> Sovereign Security Architecture
              </span>
            </div>
          </motion.div>

          {/* Main Editorial Headline */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASING.enter, delay: 0.06 }}
            className="space-y-1"
          >
            <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-[72px] font-semibold tracking-[-0.03em] text-foreground leading-[1.05]">
              See everything
              <span className="block mt-1 sm:mt-2 text-muted-foreground">
                Stop threats
              </span>
            </h1>
          </motion.div>
        </motion.div>

        {/* Center Spatial Breathing Window */}
        <div className="w-full h-24 sm:h-32 pointer-events-none select-none" aria-hidden="true" />

        {/* Lower Editorial Tier: Supporting Copy + Action Row */}
        <motion.div
          style={{
            opacity: contentOpacity,
            y: contentY,
            x: bottomParallaxX,
          }}
          className="flex flex-col items-center space-y-5 will-change-transform text-center max-w-2xl mx-auto"
        >
          {/* Supporting Copy */}
          <motion.p
            ref={subtitleGlassRef}
            initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASING.enter, delay: 0.1 }}
            className="text-sm sm:text-base md:text-lg text-muted-foreground leading-relaxed font-normal px-5 py-3 rounded-xl border border-[var(--line)] bg-[var(--card)]"
          >
            An intelligent security monitoring and threat detection platform designed to give you
            visibility, context and control over your infrastructure.
          </motion.p>

          {/* Action Button Row */}
          <motion.div
            initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASING.enter, delay: 0.14 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1 w-full sm:w-auto"
          >
            {/* Primary CTA: Explore SentinelX */}
            <button
              type="button"
              onClick={handleExplore}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-lg text-xs font-medium bg-primary hover:bg-primary/90 text-primary-foreground border border-transparent transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] w-full sm:w-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring select-none"
            >
              <span>Explore SentinelX</span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            </button>

            {/* Secondary CTA: View GitHub */}
            <a
              href="https://github.com/priyam11073/SentinelX"
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-lg text-xs font-medium border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-elevated)] hover:border-[var(--line-strong)] text-foreground transition-colors duration-150 w-full sm:w-auto cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <svg className="h-4 w-4 shrink-0 fill-current text-muted-foreground" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
              <span>View GitHub</span>
            </a>
          </motion.div>
        </motion.div>
      </div>

      {/* Bottom Telemetry Strip (Single coherent surface divided into 4 columns, zero nested cards) */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 pt-8 sm:pt-12">
        <div className="flex flex-col items-center space-y-6">
          <div className="w-full rounded-2xl border border-[var(--line)] bg-[var(--card)] grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--line)] text-left font-mono">
            <div className="p-4">
              <div className="text-[11px] text-muted-foreground">Detection engine</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-1">
                <span className="h-1.5 w-1.5 rounded-full bg-status-online shrink-0" />
                <span>Deterministic AST</span>
              </div>
            </div>

            <div className="p-4">
              <div className="text-[11px] text-muted-foreground">Kernel latency</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-1">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground shrink-0" />
                <span>&lt; 4ms Sub-kernel</span>
              </div>
            </div>

            <div className="p-4">
              <div className="text-[11px] text-muted-foreground">MITRE ATT&amp;CK</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-1">
                <CheckCircle2 className="h-4 w-4 text-status-online shrink-0" strokeWidth={1.75} />
                <span>Behavioral Coverage</span>
              </div>
            </div>

            <div className="p-4">
              <div className="text-[11px] text-muted-foreground">WAN egress</div>
              <div className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 mt-1">
                <Lock className="h-4 w-4 text-status-online shrink-0" strokeWidth={1.75} />
                <span>Zero Packets / Air-Gap</span>
              </div>
            </div>
          </div>

          {/* Static Scroll Invitation (zero infinite loop) */}
          <button
            type="button"
            onClick={handleExplore}
            className="flex items-center gap-2 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg px-3 py-1.5 active:scale-95"
            aria-label="Scroll to observe network telemetry"
          >
            <span>Scroll to observe</span>
            <ArrowRight className="h-3.5 w-3.5 rotate-90" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
