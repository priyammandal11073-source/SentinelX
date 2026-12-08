import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { DURATION, EASING, useReducedMotionPreference } from '../../lib/motion';
import { BrandLogo } from './BrandLogo';

interface TopProgressBarProps {
  /** Whether a loading or navigation sweep is currently active */
  active: boolean;
  /** Optional accent color override */
  colorClassName?: string;
}

/**
 * TopProgressBar — GPU-accelerated 2px hairline progress indicator.
 * Uses transform (scaleX) and opacity only; never animates width or layout.
 */
export const TopProgressBar: React.FC<TopProgressBarProps> = ({
  active,
  colorClassName = 'bg-[#E52D20] dark:bg-[#F05A60]',
}) => {
  const isReduced = useReducedMotionPreference();

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DURATION.fast, ease: EASING.exit }}
          className="fixed top-0 inset-x-0 z-50 h-[2px] pointer-events-none overflow-hidden"
        >
          <motion.div
            initial={isReduced ? { scaleX: 1, opacity: 0.7 } : { scaleX: 0.08, opacity: 0.9 }}
            animate={isReduced ? { scaleX: 1, opacity: 0.85 } : { scaleX: 0.92, opacity: 1 }}
            exit={{ scaleX: 1, opacity: 0 }}
            transition={{
              duration: isReduced ? DURATION.fast : DURATION.page,
              ease: EASING.enter,
            }}
            style={{ transformOrigin: 'left center' }}
            className={`h-full w-full ${colorClassName}`}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface PageTransitionProps {
  routeKey: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * PageTransition — Reusable route-keyed entrance/exit wrapper.
 * Replays once per route activation (forward, back, refresh, direct URL),
 * prevents overlapping content via AnimatePresence mode="wait", and
 * remains static on ordinary component/data re-renders.
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  routeKey,
  children,
  className = 'min-h-full max-w-[1536px] mx-auto w-full',
}) => {
  const isReduced = useReducedMotionPreference();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={routeKey}
        initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.99 }}
        animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.995 }}
        transition={{
          duration: isReduced ? DURATION.fast : 0.42,
          ease: EASING.enter,
        }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

interface SocPageTransitionProps {
  moduleKey: string;
  children: React.ReactNode;
}

/**
 * SocPageTransition — Unified entrance, exit, and top-bar loading sweep
 * for every authenticated SOC module rendered inside AppShell.
 */
export const SocPageTransition: React.FC<SocPageTransitionProps> = ({
  moduleKey,
  children,
}) => {
  const isReduced = useReducedMotionPreference();
  const [isSweeping, setIsSweeping] = useState(true);

  useEffect(() => {
    setIsSweeping(true);
    const timer = window.setTimeout(() => {
      setIsSweeping(false);
    }, isReduced ? 120 : 260);
    return () => window.clearTimeout(timer);
  }, [moduleKey, isReduced]);

  return (
    <>
      <TopProgressBar active={isSweeping} />
      <PageTransition routeKey={moduleKey}>
        {children}
      </PageTransition>
    </>
  );
};

interface SentinelLoadingEmblemProps {
  label?: string;
  style?: React.CSSProperties;
}

/**
 * SentinelLoadingEmblem — Restrained GPU-accelerated session loader
 * for ProtectedRoute and LoginPage initial session resolution.
 */
export const SentinelLoadingEmblem: React.FC<SentinelLoadingEmblemProps> = ({
  label = 'Resolving security session…',
  style,
}) => {
  const isReduced = useReducedMotionPreference();

  return (
    <div
      style={style}
      className="relative flex h-screen w-screen items-center justify-center bg-background text-foreground select-none"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <TopProgressBar active />
      <motion.div
        initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
        animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
        transition={{ duration: DURATION.standard, ease: EASING.enter }}
        className="flex flex-col items-center gap-3.5"
      >
        <div className="relative flex h-12 w-12 items-center justify-center">
          {!isReduced && (
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0.45, scale: 0.95 }}
              animate={{ opacity: [0.45, 0.12, 0.45], scale: [0.95, 1.18, 0.95] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-xl border border-[#E52D20]/40 dark:border-[#F05A60]/40"
            />
          )}
          <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--card)] border border-[var(--line)] shadow-xs">
            <BrandLogo variant="icon" size={24} className="shrink-0" priority />
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E52D20] dark:bg-[#F05A60]" aria-hidden="true" />
          <span>{label}</span>
        </div>
      </motion.div>
    </div>
  );
};

/**
 * SocSkeletonBlock — Reusable GPU-shimmering skeleton bar using SentinelX's .skeleton-box.
 */
export const SocSkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`skeleton-box ${className}`} aria-hidden="true" />
);

interface SocTableSkeletonProps {
  rows?: number;
  label?: string;
  /** Pass colSpan when rendering inside a <tbody> */
  colSpan?: number;
}

/**
 * SocTableSkeleton — Structured SOC table skeleton preserving row height and preventing layout shift.
 */
export const SocTableSkeleton: React.FC<SocTableSkeletonProps> = ({
  rows = 6,
  label = 'Synchronizing SOC telemetry…',
  colSpan,
}) => {
  const isReduced = useReducedMotionPreference();

  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DURATION.fast, ease: EASING.enter }}
      role="status"
      aria-live="polite"
      className="p-4 sm:p-5 space-y-3 text-left"
    >
      <div className="flex items-center gap-2 pb-1 text-xs font-mono text-muted-foreground">
        <span
          className={
            isReduced
              ? 'h-1.5 w-1.5 rounded-full bg-[#E52D20] dark:bg-[#F05A60]'
              : 'h-1.5 w-1.5 rounded-full bg-[#E52D20] dark:bg-[#F05A60] animate-pulse'
          }
          aria-hidden="true"
        />
        <span>{label}</span>
      </div>
      <div className="divide-y divide-[var(--line)]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="py-3 flex items-center gap-3 sm:gap-4">
            <SocSkeletonBlock className="h-5 w-16 shrink-0 rounded-md" />
            <SocSkeletonBlock className="h-4 flex-1 max-w-[240px]" />
            <SocSkeletonBlock className="hidden sm:block h-4 w-28 shrink-0" />
            <SocSkeletonBlock className="hidden md:block h-4 w-24 shrink-0" />
            <SocSkeletonBlock className="h-6 w-20 ml-auto shrink-0 rounded-md" />
          </div>
        ))}
      </div>
    </motion.div>
  );

  if (colSpan !== undefined) {
    return (
      <tr>
        <td colSpan={colSpan} className="p-0">
          {content}
        </td>
      </tr>
    );
  }

  return content;
};

interface SocCardGridSkeletonProps {
  cards?: number;
  label?: string;
  columnsClassName?: string;
}

/**
 * SocCardGridSkeleton — Structured card-grid skeleton for MITRE matrix, audit overview, etc.
 */
export const SocCardGridSkeleton: React.FC<SocCardGridSkeletonProps> = ({
  cards = 6,
  label = 'Compiling SOC intelligence matrix…',
  columnsClassName = 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
}) => {
  const isReduced = useReducedMotionPreference();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: DURATION.fast, ease: EASING.enter }}
      role="status"
      aria-live="polite"
      className="space-y-3"
    >
      <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground px-1">
        <span
          className={
            isReduced
              ? 'h-1.5 w-1.5 rounded-full bg-[#E52D20] dark:bg-[#F05A60]'
              : 'h-1.5 w-1.5 rounded-full bg-[#E52D20] dark:bg-[#F05A60] animate-pulse'
          }
          aria-hidden="true"
        />
        <span>{label}</span>
      </div>
      <div className={`grid gap-4 ${columnsClassName}`}>
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <SocSkeletonBlock className="h-4 w-24" />
              <SocSkeletonBlock className="h-5 w-16 rounded-md" />
            </div>
            <SocSkeletonBlock className="h-5 w-3/4" />
            <SocSkeletonBlock className="h-3.5 w-full" />
            <SocSkeletonBlock className="h-3.5 w-2/3" />
          </div>
        ))}
      </div>
    </motion.div>
  );
};
