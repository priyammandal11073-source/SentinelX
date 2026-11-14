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

  // Slowly moving gradient background that gently settles as the visitor reaches the final section
  const orbScale = useTransform(smoothProgress, [0, 0.7, 1], [isReducedMotion ? 1 : 0.88, isReducedMotion ? 1 : 1.10, 1.0]);
  const orbLeftShift = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : -45, 0]);
  const orbRightShift = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 45, 0]);
  const ambientGlowOpacity = useTransform(smoothProgress, [0, 0.5, 1], [0.15, 0.35, 0.25]);

  // Continuous scroll perspective and elevation transforms as final card glides into place
  const cardRotateX = useTransform(smoothProgress, [0, 0.6, 1], [isReducedMotion ? 0 : 7, isReducedMotion ? 0 : 2, 0]);
  const cardY = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 45, 0]);
  const cardScale = useTransform(smoothProgress, [0, 0.7, 1], [0.94, 0.98, 1.0]);
  const contentOpacity = useTransform(smoothProgress, [0, 0.35, 1], [0.6, 0.9, 1.0]);

  return (
    <section
      ref={sectionRef}
      id="deploy"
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
          className="relative rounded-xl border border-border/80 dark:border-white/10 bg-surface/85 dark:bg-white/[0.025] backdrop-blur-md p-8 sm:p-14 text-center overflow-hidden shadow-2xl will-change-transform before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-border/60 before:to-transparent dark:before:via-white/10"
        >
          {/* Restrained Vermilion Atmospheric Depth */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <motion.div
              style={{ scale: orbScale, opacity: ambientGlowOpacity }}
              className="absolute inset-0 m-auto w-[420px] h-[260px] rounded-full bg-primary/10 blur-[90px]"
            />

            {/* Converging Background Network Vector Paths with Animated Traveling Signals */}
            <svg className="absolute inset-0 w-full h-full opacity-15 dark:opacity-25" viewBox="0 0 800 400" fill="none">
              <motion.path
                style={{ x: orbLeftShift }}
                d="M 50 200 L 250 200 L 350 200"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 6"
                className="text-primary"
              />
              <motion.path
                style={{ x: orbRightShift }}
                d="M 750 200 L 550 200 L 450 200"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 6"
                className="text-primary"
              />
              <path d="M 400 40 L 400 150" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 6" className="text-muted-foreground/40" />
              <path d="M 400 360 L 400 250" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 6" className="text-muted-foreground/40" />
              <circle cx="400" cy="200" r="120" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 6" className="text-primary/30" />
              <circle cx="400" cy="200" r="60" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" className="text-primary/50" />
              {!isReducedMotion && (
                <>
                  <circle r="2.5" fill="currentColor" className="text-primary" opacity="0.9">
                    <animateMotion path="M 50 200 L 350 200" dur="2.4s" repeatCount="indefinite" />
                  </circle>
                  <circle r="2.5" fill="currentColor" className="text-primary" opacity="0.9">
                    <animateMotion path="M 750 200 L 450 200" dur="2.4s" repeatCount="indefinite" />
                  </circle>
                  <circle r="2" fill="currentColor" className="text-muted-foreground" opacity="0.8">
                    <animateMotion path="M 400 40 L 400 160" dur="2s" repeatCount="indefinite" />
                  </circle>
                </>
              )}
            </svg>
          </div>

          <motion.div style={{ opacity: contentOpacity }} className="relative z-10 max-w-2xl mx-auto">
            {/* Kicker Badge */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-medium border border-border/80 dark:border-white/10 bg-surface-elevated/80 dark:bg-white/[0.03] backdrop-blur-md text-secondary-foreground mb-6 select-none">
              <Shield className="h-3.5 w-3.5 text-primary" />
              <span>Sovereign security platform</span>
            </div>

            {/* Headline (Solid Text, Font-Semibold, Sentence Case) */}
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold text-foreground tracking-tight leading-tight">
              Your security operations. Under your control
            </h2>

            {/* Subtitle */}
            <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto mt-4 leading-relaxed">
              Deploy SentinelX on premises. Monitor Windows endpoints, detect advanced threats with sub-second
              latency, and investigate security incidents without transmitting sensitive telemetry outside your boundary.
            </p>

            {/* Action CTAs (Fixed 44px Height, Rounded-Lg, Clean Hover States) */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
              <motion.button
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.08 }}
                onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
                className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs w-full sm:w-auto"
              >
                <span>{isAuthenticated ? 'Enter SOC console' : 'Get Started'}</span>
                <ArrowRight className="h-4 w-4" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.08 }}
                onClick={() => navigate('/login')}
                className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-lg text-sm font-medium border border-border/80 dark:border-white/10 bg-surface-elevated/80 dark:bg-white/[0.03] backdrop-blur-md hover:bg-surface-elevated dark:hover:bg-white/[0.08] text-foreground transition-colors w-full sm:w-auto"
              >
                <span>Sign In</span>
              </motion.button>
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
