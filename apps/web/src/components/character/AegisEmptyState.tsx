import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { AegisCharacter } from './AegisCharacter';
import {
  socSectionVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';

export interface AegisEmptyStateProps {
  title?: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  badge?: string;
  theme?: 'dark' | 'light';
  className?: string;
}

export const AegisEmptyState: React.FC<AegisEmptyStateProps> = ({
  title = 'Perimeter Secure — No Active Threats',
  description = 'AEGIS is monitoring incoming telemetry streams. All connected endpoints report normal baseline status.',
  action,
  badge = 'AEGIS · Standby Monitoring',
  theme = 'dark',
  className = '',
}) => {
  const isReduced = useReducedMotionPreference();
  const variants = getAccessibleVariants(socSectionVariants, isReduced);

  return (
    <motion.div
      variants={variants}
      initial={isReduced ? false : 'hidden'}
      animate="visible"
      custom={0.04}
      className={`soc-card rounded-2xl bg-[var(--card)] p-8 text-center max-w-lg mx-auto flex flex-col items-center justify-center select-none ${className}`}
    >
      {/* AEGIS Graphic Container */}
      <div className="relative w-40 h-44 mb-3 flex items-center justify-center">
        <AegisCharacter variant="compact" theme={theme} showRings={true} showTelemetry={false} />
      </div>

      {/* Security Status Tag */}
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-status-online/10 text-status-online text-[11px] font-mono font-medium mb-2">
        <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        <span>{badge}</span>
      </div>

      {/* Title */}
      <h3 className="text-base sm:text-lg font-semibold tracking-tight text-foreground mb-1.5">
        {title}
      </h3>

      {/* Description */}
      <p className="text-xs font-mono text-muted-foreground max-w-sm mb-5 leading-relaxed">
        {description}
      </p>

      {/* Optional Action Button */}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>{action.label}</span>
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        </button>
      )}
    </motion.div>
  );
};
