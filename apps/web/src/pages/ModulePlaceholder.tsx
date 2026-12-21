import React from 'react';
import { motion } from 'motion/react';
import { NAV_ITEMS } from '../components/layout/Sidebar';
import { Shield, ArrowRight } from '../components/icons';
import { AegisCharacter } from '../components/character';
import {
  socSectionVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../lib/motion';

interface ModulePlaceholderProps {
  moduleId: string;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({ moduleId }) => {
  const item = NAV_ITEMS.find((n) => n.id === moduleId);
  const Icon = item?.icon || Shield;
  const title = item?.label || 'Module';
  const isReduced = useReducedMotionPreference();
  const variants = getAccessibleVariants(socSectionVariants, isReduced);

  return (
    <div
      data-sx-scene="core"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      {/* Module Header */}
      <motion.div
        variants={variants}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        custom={0}
        className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1"
      >
        <div className="space-y-1.5">
          {/* Eyebrow label */}
          <div className="text-xs font-mono font-medium text-muted-foreground">
            Platform module &bull; {moduleId.replace(/-/g, ' ')}
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-[var(--card-subtle)] text-foreground shrink-0">
              <Icon className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <span>{title}</span>
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-muted-foreground font-mono">
            SentinelX Core Security Operations Engine — {moduleId}
          </p>
        </div>
      </motion.div>

      {/* Scaffolding Card */}
      <motion.div
        variants={variants}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        custom={0.05}
        className="soc-card relative z-10 p-8 sm:p-10 text-center max-w-2xl mx-auto my-8 space-y-4 select-none"
      >
        <div className="relative mx-auto w-32 h-36 flex items-center justify-center">
          <AegisCharacter variant="compact" showRings={false} showTelemetry={false} />
        </div>

        <h2 className="text-lg font-bold text-foreground">
          SentinelX Guardian — {title} Standby
        </h2>

        <p className="text-xs sm:text-sm text-muted-foreground font-mono max-w-md mx-auto leading-relaxed">
          The sovereign navigation shell, real-time telemetry bus, and dual-theme styling tokens are fully synchronized. Operational controls will bind to incoming pipeline data.
        </p>

        <div className="pt-2 flex flex-wrap justify-center gap-2">
          <span className="rounded-lg inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono font-medium border border-[var(--line)] bg-[var(--card-subtle)] text-muted-foreground">
            Module: <code className="text-foreground font-semibold">{moduleId}</code>
          </span>
          <span className="rounded-lg inline-flex items-center gap-1.5 border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Shell: Active
          </span>
        </div>

        <div className="border-t border-[var(--line)] pt-4 text-xs text-muted-foreground font-mono inline-flex items-center justify-center gap-2 leading-none w-full">
          <span>Architecture specification in</span>
          <code className="font-mono font-semibold text-foreground bg-[var(--card-subtle)] px-2 py-0.5 rounded-lg">
            docs/architecture/
          </code>
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
        </div>
      </motion.div>
    </div>
  );
};
