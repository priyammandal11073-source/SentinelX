import React from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';
import { AnimatedCounter } from '../common';
import { cn } from '../../lib/utils';

export interface SeverityCounts {
  CRITICAL: number;
  HIGH: number;
  MEDIUM: number;
  LOW: number;
  INFORMATIONAL?: number;
}

interface AlertSeverityDonutCardProps {
  counts: SeverityCounts;
  totalAlerts?: number;
  onViewAlerts?: () => void;
  className?: string;
}

export const AlertSeverityDonutCard: React.FC<AlertSeverityDonutCardProps> = ({
  counts,
  totalAlerts,
  onViewAlerts,
  className,
}) => {
  const isReduced = useReducedMotionPreference();

  const total = Math.max(
    totalAlerts ?? 0,
    counts.CRITICAL + counts.HIGH + counts.MEDIUM + counts.LOW + (counts.INFORMATIONAL ?? 0),
    1
  );

  const categories = [
    { label: 'Critical', key: 'CRITICAL', color: '#FF4545', count: counts.CRITICAL },
    { label: 'High', key: 'HIGH', color: '#FF762E', count: counts.HIGH },
    { label: 'Medium', key: 'MEDIUM', color: '#F5B83D', count: counts.MEDIUM },
    { label: 'Low', key: 'LOW', color: '#4C9BFF', count: counts.LOW },
  ];

  // Circle dimensions
  const size = 120;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;
  const segments = categories.map((cat) => {
    const percent = cat.count > 0 ? cat.count / total : 0;
    const strokeDasharray = `${percent * circumference} ${circumference}`;
    const strokeDashoffset = -accumulatedPercent * circumference;
    accumulatedPercent += percent;
    return {
      ...cat,
      percent: Math.round(percent * 100),
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <div className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/60 dark:border-white/[0.06] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#FF4545]" />
            <span>Alert Severity Breakdown</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Active triaged alerts grouped by risk tier
          </p>
        </div>

        {onViewAlerts && (
          <button
            onClick={onViewAlerts}
            className="text-xs font-mono font-medium text-[#E52D20] dark:text-[#F04444] hover:underline flex items-center gap-1 shrink-0"
          >
            <span>Triage</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Middle: Donut Chart & Vertical Legend */}
      <div className="flex items-center justify-between gap-4 py-1">
        {/* Donut SVG with bold center total count */}
        <div className="relative w-[120px] h-[120px] shrink-0 flex items-center justify-center">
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

            {/* Colored Segments */}
            {segments.map((seg) => {
              if (seg.count === 0) return null;
              return (
                <motion.circle
                  key={seg.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={seg.strokeDasharray}
                  strokeDashoffset={seg.strokeDashoffset}
                  strokeLinecap="round"
                  initial={isReduced ? { strokeDashoffset: seg.strokeDashoffset } : { strokeDashoffset: circumference }}
                  whileInView={{ strokeDashoffset: seg.strokeDashoffset }}
                  viewport={{ once: false }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                />
              );
            })}
          </svg>

          {/* Center Count */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold font-mono tracking-tight text-foreground">
              <AnimatedCounter value={totalAlerts ?? total} />
            </span>
            <span className="text-[9px] font-mono text-muted-foreground uppercase">
              Total
            </span>
          </div>
        </div>

        {/* Vertical Legend with counts and percentages */}
        <div className="space-y-2 flex-1 min-w-0">
          {segments.map((s) => (
            <div key={s.key} className="flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-2 truncate">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-foreground truncate">{s.label}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground shrink-0">
                <span className="font-semibold text-foreground">{s.count}</span>
                <span className="text-[10px]">({s.percent}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Summary Bar */}
      <div className="pt-2 border-t border-border/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-muted-foreground">
        <span>Combined Critical &amp; High:</span>
        <span className="font-bold text-[#FF4545]">
          {counts.CRITICAL + counts.HIGH} alerts
        </span>
      </div>
    </div>
  );
};
