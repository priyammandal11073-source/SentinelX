import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Layers } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

interface MitreCoverageCardProps {
  coveragePercent?: number; // e.g. 74
  coveredTechniques?: number; // e.g. 28
  totalTechniques?: number; // e.g. 38
  onViewDetails?: () => void;
  className?: string;
}

export const MitreCoverageCard: React.FC<MitreCoverageCardProps> = ({
  coveragePercent = 74,
  coveredTechniques = 28,
  totalTechniques = 38,
  onViewDetails,
  className,
}) => {
  const isReduced = useReducedMotionPreference();

  // Circle SVG dimensions
  const size = 110;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (coveragePercent / 100) * circumference;

  const topTactics = [
    { name: 'Credential Access', count: 8, color: '#FF4545' },
    { name: 'Privilege Escalation', count: 6, color: '#FF762E' },
    { name: 'Execution', count: 5, color: '#F5B83D' },
    { name: 'Command & Control', count: 4, color: '#4C9BFF' },
  ];

  return (
    <div className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/60 dark:border-white/[0.06] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#E52D20] dark:text-[#F04444]" />
            <span>MITRE ATT&amp;CK Coverage</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Enterprise matrix detection rule telemetry
          </p>
        </div>

        {onViewDetails && (
          <button
            onClick={onViewDetails}
            className="text-xs font-mono font-medium text-[#E52D20] dark:text-[#F04444] hover:underline flex items-center gap-1 shrink-0"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Middle: Gauge Ring & Core Stats */}
      <div className="flex items-center justify-between gap-4 py-1">
        {/* Ring Gauge SVG */}
        <div className="relative w-[110px] h-[110px] shrink-0 flex items-center justify-center">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="rotate-[-90deg] overflow-visible"
          >
            {/* Background Track */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              className="text-muted/50 dark:text-white/[0.06]"
              strokeWidth={strokeWidth}
            />

            {/* Coverage Fill Arc */}
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#F04444"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              initial={isReduced ? { strokeDashoffset } : { strokeDashoffset: circumference }}
              whileInView={{ strokeDashoffset }}
              viewport={{ once: false }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              strokeLinecap="round"
            />
          </svg>

          {/* Center Percentage Display */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold font-mono tracking-tight text-foreground">
              {coveragePercent}%
            </span>
            <span className="text-[9px] font-mono text-muted-foreground uppercase">
              Coverage
            </span>
          </div>
        </div>

        {/* Coverage Context Ratio */}
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="text-xs font-mono text-muted-foreground">
            Techniques Tested:
          </div>
          <div className="text-base font-bold font-mono text-foreground">
            <span className="text-[#E52D20] dark:text-[#F04444]">{coveredTechniques}</span>
            <span className="text-muted-foreground"> / {totalTechniques}</span>
          </div>
          <p className="text-[11px] font-mono text-muted-foreground leading-snug">
            High-fidelity correlation mapped against active enterprise threats.
          </p>
        </div>
      </div>

      {/* Bottom Tactics Pill Cloud */}
      <div className="pt-2 border-t border-border/60 dark:border-white/[0.06] space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          Top Covered Tactics
        </div>
        <div className="flex flex-wrap gap-1.5">
          {topTactics.map((t) => (
            <span
              key={t.name}
              className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-border/80 dark:border-white/10 bg-surface-elevated/70 dark:bg-white/[0.03] text-foreground flex items-center gap-1.5"
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.color }} />
              <span>{t.name}</span>
              <span className="text-muted-foreground font-semibold">({t.count})</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
