import React from 'react';
import { motion } from 'motion/react';
import { AnimatedCounter } from '../common';
import { DURATION, EASING, useReducedMotionPreference } from '../../lib/motion';

export interface SeverityCounts {
  CRITICAL: number;
  HIGH: number;
  MEDIUM: number;
  LOW: number;
}

interface SeverityDonutChartProps {
  counts: SeverityCounts;
  totalAlerts: number;
}

export const SeverityDonutChart: React.FC<SeverityDonutChartProps> = ({
  counts,
  totalAlerts,
}) => {
  const isReduced = useReducedMotionPreference();
  const total = Math.max(
    totalAlerts,
    counts.CRITICAL + counts.HIGH + counts.MEDIUM + counts.LOW,
    1
  );

  const categories = [
    { label: 'Critical', key: 'CRITICAL' as const, color: '#790B13', count: counts.CRITICAL },
    { label: 'High', key: 'HIGH' as const, color: '#4A111A', count: counts.HIGH },
    { label: 'Medium', key: 'MEDIUM' as const, color: '#4A111A', count: counts.MEDIUM },
    { label: 'Low', key: 'Low' as const, color: '#2B090E', count: counts.LOW },
  ];

  // Circle dimensions
  const size = 180;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2; // 80
  const circumference = 2 * Math.PI * radius; // ~502.65

  // Calculate segment offsets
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
    <div className="flex flex-col items-center justify-between h-full space-y-4">
      {/* Centered Donut SVG */}
      <div className="relative flex items-center justify-center my-auto">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="rotate-[-90deg] transition-all"
        >
          {/* Background Track Ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-[#FFF0DC] dark:text-[#FFF0DC]/5"
            strokeWidth={strokeWidth}
          />

          {/* Active Colored Segments */}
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
                initial={isReduced ? false : { strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: seg.strokeDashoffset }}
                transition={isReduced ? { duration: 0 } : { duration: DURATION.drawer, ease: EASING.enter }}
                className="transition-opacity duration-150 hover:opacity-90"
              />
            );
          })}
        </svg>

        {/* Center Text Ring */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pointer-events-none">
          <span className="text-2xl sm:text-3xl font-bold font-mono text-foreground tracking-tight">
            <AnimatedCounter value={totalAlerts} />
          </span>
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#4A111A]/80 dark:text-[#FFF0DC]/70 font-semibold mt-0.5">
            Total Alerts
          </span>
        </div>
      </div>

      {/* 2-Column Compact Legend */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 w-full pt-3 border-t border-[#4A111A]/25 dark:border-[#FFF0DC]/5 text-xs font-mono">
        {segments.map((seg) => (
          <div key={seg.key} className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              <span className="text-[#4A111A]/80 dark:text-[#FFF0DC] truncate">
                {seg.label}
              </span>
            </div>
            <div className="text-right flex items-center gap-1.5 shrink-0 ml-2">
              <span className="font-semibold text-foreground">{seg.count}</span>
              <span className="text-[10px] text-[#4A111A]/60 dark:text-[#FFF0DC]/70">
                ({seg.percent}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
