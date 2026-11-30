import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'motion/react';
import { ArrowRight, Shield } from 'lucide-react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { useReducedMotionPreference } from '../../lib/motion';

export const CtaSection: React.FC = () => {
  const { navigate } = useRouter();
  const { isAuthenticated } = useAuth();
  const isReducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement>(null);

  // Track scroll progress as the final CTA enters and settles in view
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 75,
    damping: 25,
    restDelta: 0.001,
  });

  // Slowly moving background shifts as visitor reaches the final section
  const orbLeftShift = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : -45, 0]);
  const orbRightShift = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 45, 0]);

  // Continuous scroll perspective and elevation transforms as final card glides into place
  const cardRotateX = useTransform(smoothProgress, [0, 0.6, 1], [isReducedMotion ? 0 : 7, isReducedMotion ? 0 : 2, 0]);
  const cardY = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 45, 0]);
  const cardScale = useTransform(smoothProgress, [0, 0.7, 1], [0.94, 0.98, 1.0]);
  const contentOpacity = useTransform(smoothProgress, [0, 0.35, 1], [0.6, 0.9, 1.0]);

  return (
    <section
      ref={sectionRef}
      id="deploy"
      data-sx-scene="respond"
      style={{ perspective: 1200 }}
      className="py-20 md:py-28 relative overflow-hidden text-center"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div
          style={{
            rotateX: cardRotateX,
            y: cardY,
            scale: cardScale,
            transformStyle: 'preserve-3d',
          }}
          className="relative rounded-2xl border border-[var(--line)] bg-[var(--card)] p-8 sm:p-14 text-center overflow-hidden shadow-[var(--glass-shadow-regular)] will-change-transform"
        >
          {/* Subtle Static Architecture Schematic */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <svg className="absolute inset-0 w-full h-full opacity-10" viewBox="0 0 800 400" fill="none">
              <motion.path
                style={{ x: orbLeftShift }}
                d="M 50 200 L 250 200 L 350 200"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 6"
                className="text-muted-foreground"
              />
              <motion.path
                style={{ x: orbRightShift }}
                d="M 750 200 L 550 200 L 450 200"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 6"
                className="text-muted-foreground"
              />
              <path d="M 400 40 L 400 150" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 6" className="text-muted-foreground/50" />
              <path d="M 400 360 L 400 250" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 6" className="text-muted-foreground/50" />
              <circle cx="400" cy="200" r="120" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 6" className="text-muted-foreground/30" />
              <circle cx="400" cy="200" r="60" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" className="text-muted-foreground/40" />
            </svg>
          </div>

          <motion.div style={{ opacity: contentOpacity }} className="relative z-10 max-w-2xl mx-auto">
            {/* Kicker Label */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-medium border border-[var(--line)] bg-[var(--card-elevated)] text-muted-foreground mb-6 select-none">
              <Shield className="h-4 w-4 text-foreground" strokeWidth={1.75} />
              <span>Sovereign security platform</span>
            </div>

            {/* Headline */}
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold text-foreground tracking-tight leading-tight">
              Your security operations. Under your control
            </h2>

            {/* Subtitle */}
            <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto mt-4 leading-relaxed">
              Deploy SentinelX on premises. Monitor Windows endpoints, detect advanced threats with sub-second
              latency, and investigate security incidents without transmitting sensitive telemetry outside your boundary.
            </p>

            {/* Action CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
              <button
                type="button"
                onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
                className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 border border-transparent transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] w-full sm:w-auto cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{isAuthenticated ? 'Enter SOC console' : 'Get Started'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-lg text-xs font-medium border border-[var(--line)] bg-[var(--card-elevated)] hover:bg-[var(--card-subtle)] hover:border-[var(--line-strong)] text-foreground transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] w-full sm:w-auto cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Sign In</span>
              </button>
            </div>

            {/* Operational Invariant Indicator (Quiet Single Line, No Slop Chips) */}
            <div className="mt-8 pt-8 border-t border-border/70 dark:border-white/10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-mono text-muted-foreground">
              <span>Air-gap validated</span>
              <span className="text-border">•</span>
              <span>Zero mandatory cloud telemetry</span>
              <span className="text-border">•</span>
              <span>Sub-second deterministic rule evaluation</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
