import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Terminal, Shield } from '../icons';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { useReducedMotionPreference, EASING } from '../../lib/motion';
import { BrandLogo } from '../common/BrandLogo';

/**
 * HeroSection — SentinelX Landing Hero (#overview)
 *
 * Designed to frame the persistent 3D NetworkEnvironment in the center viewport
 * while presenting crisp branding, a distinctive headline, dual CTAs, and
 * a grounded 4-column telemetry strip at the fold.
 */
export const HeroSection: React.FC = () => {
  const { navigate } = useRouter();
  const { isAuthenticated } = useAuth();
  const isReducedMotion = useReducedMotionPreference();

  const enterTransition = (delay = 0) =>
    isReducedMotion
      ? { duration: 0 }
      : { duration: 0.24, ease: EASING.enter, delay };

  return (
    <section
      id="overview"
      aria-label="SentinelX Overview"
      className="relative min-h-screen flex flex-col justify-between pt-24 pb-8 sm:pt-28 sm:pb-12 pointer-events-none"
    >
      {/* Top Editorial Tier: Brand Badge + Headline */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8 text-center flex flex-col items-center">
        <motion.div
          initial={isReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0)}
          className="pointer-events-auto inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] backdrop-blur-md text-xs font-mono text-muted-foreground mb-5"
        >
          <BrandLogo variant="icon" size={14} priority className="shrink-0" />
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
          <span className="tracking-wide uppercase">
            Sentinel<span className="text-[var(--red)] font-semibold">X</span> · Sovereign SOC &amp; SIEM
          </span>
        </motion.div>

        <motion.h1
          initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.05)}
          className="text-4xl sm:text-6xl lg:text-[68px] font-semibold tracking-[-0.035em] text-foreground leading-[1.04] max-w-4xl"
        >
          Real-time threat detection.
          <span className="block text-muted-foreground mt-1.5">
            Zero cloud egress.
          </span>
        </motion.h1>

        <motion.p
          initial={isReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.1)}
          className="mt-5 text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed px-4 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--card)]/85 backdrop-blur-md"
        >
          An offline-first security operations platform engineered for continuous host telemetry,
          deterministic MITRE ATT&amp;CK detection, and rapid incident containment.
        </motion.p>

        {/* Primary & Secondary CTAs */}
        <motion.div
          initial={isReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={enterTransition(0.14)}
          className="pointer-events-auto mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto"
        >
          <button
            type="button"
            onClick={() => navigate('#capabilities')}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-lg text-xs font-semibold bg-[var(--red)] hover:bg-[var(--red2)] text-[#FFF0DC] border border-transparent shadow-[0_8px_24px_-6px_rgba(121,11,19,0.45)] transition-[transform,background-color] duration-150 active:scale-[0.98] w-full sm:w-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Explore SentinelX</span>
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-lg text-xs font-semibold border border-[var(--line-strong)] bg-[var(--card)] hover:bg-[var(--card-elevated)] text-foreground backdrop-blur-md transition-[transform,background-color,border-color] duration-150 active:scale-[0.98] w-full sm:w-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" strokeWidth={1.75} />
            <span>{isAuthenticated ? 'Access Dashboard' : 'Access Dashboard / Login'}</span>
          </button>
        </motion.div>
      </div>

      {/* Center 3D Breathing Window — exposes PersistentWorld NetworkEnvironment */}
      <div className="flex-1 min-h-[140px] sm:min-h-[200px] flex items-end justify-center pb-4">
        <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--line)] bg-[var(--card)]/70 backdrop-blur-sm text-[11px] font-mono text-muted-foreground">
          <Shield className="h-3 w-3 text-[var(--red)]" strokeWidth={1.75} />
          <span>Interactive 3D topology active · Move cursor or click nodes</span>
        </span>
      </div>

      {/* Bottom Telemetry Strip (4-column single coherent surface) */}
      <motion.div
        initial={isReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={enterTransition(0.18)}
        className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pointer-events-auto"
      >
        <div className="w-full rounded-2xl border border-[var(--line)] bg-[var(--card)]/90 backdrop-blur-md grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--line)] text-left font-mono shadow-[var(--glass-shadow-subtle)]">
          <div className="p-4 sm:p-5">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Detection Engine</div>
            <div className="mt-1 text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
              <span>&lt; 5ms rule eval</span>
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#4A111A]" />
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Telemetry Schema</div>
            <div className="mt-1 text-sm sm:text-base font-semibold text-foreground">
              ECS Normalized
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Threat Coverage</div>
            <div className="mt-1 text-sm sm:text-base font-semibold text-foreground">
              MITRE ATT&amp;CK v15
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Deployment Mode</div>
            <div className="mt-1 text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
              <span>Air-Gapped Ready</span>
              {!isReducedMotion && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--red)] opacity-60" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--red)]" />
                </span>
              )}
              {isReducedMotion && (
                <span className="inline-flex rounded-full h-2 w-2 bg-[var(--red)]" />
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default HeroSection;
