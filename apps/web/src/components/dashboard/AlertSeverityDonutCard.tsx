import React, { useRef } from 'react';
import { ShieldAlert, ArrowRight } from '../icons';
import { useReducedMotionPreference } from '../../lib/motion';
import { gsap, useGSAP, GSAP_EASE } from '../../lib/gsap';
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
  const cardRef = useRef<HTMLDivElement>(null);

  const total = Math.max(
    totalAlerts ?? 0,
    counts.CRITICAL + counts.HIGH + counts.MEDIUM + counts.LOW + (counts.INFORMATIONAL ?? 0),
    1
  );

  const categories = [
    { label: 'Critical', key: 'CRITICAL', strokeClass: 'stroke-[#790B13]', dotClass: 'bg-[#790B13]', count: counts.CRITICAL },
    { label: 'High', key: 'HIGH', strokeClass: 'stroke-[#4A111A] dark:stroke-[#790B13]', dotClass: 'bg-[#4A111A] dark:bg-[#790B13]', count: counts.HIGH },
    { label: 'Medium', key: 'MEDIUM', strokeClass: 'stroke-[#2B090E] dark:stroke-[#FFF0DC]', dotClass: 'bg-[#2B090E] dark:bg-[#FFF0DC]', count: counts.MEDIUM },
    { label: 'Low', key: 'LOW', strokeClass: 'stroke-[#4A111A]/30 dark:stroke-[#FFF0DC]/30', dotClass: 'bg-[#4A111A]/30 dark:bg-[#FFF0DC]/30', count: counts.LOW },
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

  useGSAP(
    () => {
      if (isReduced || !cardRef.current) return;
      const arcs = cardRef.current.querySelectorAll<SVGCircleElement>('[data-donut-seg]');
      if (arcs.length > 0) {
        gsap.from(arcs, {
          strokeDashoffset: circumference,
          duration: 0.65,
          stagger: 0.06,
          ease: GSAP_EASE.emphasized,
        });
      }
      const legendRows = cardRef.current.querySelectorAll<HTMLElement>('[data-donut-legend]');
      if (legendRows.length > 0) {
        gsap.fromTo(
          legendRows,
          { x: -6, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 0.22,
            stagger: 0.035,
            delay: 0.06,
            ease: GSAP_EASE.standard,
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      }
    },
    { scope: cardRef, dependencies: [counts.CRITICAL, counts.HIGH, counts.MEDIUM, counts.LOW, isReduced] }
  );

  return (
    <div ref={cardRef} className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/60 dark:border-[#FFF0DC]/[0.06] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#790B13] dark:text-[#FFF0DC]" />
            <span>Alert Severity Breakdown</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Active triaged alerts grouped by risk tier
          </p>
        </div>

        {onViewAlerts && (
          <button
            type="button"
            onClick={onViewAlerts}
            className="h-7 px-3 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-xs font-mono font-medium text-foreground flex items-center gap-1.5 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <span>Triage</span>
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Middle: Donut Chart & Vertical Legend */}
      <div className="flex items-center justify-between gap-3 py-1">
        {/* Donut SVG with bold center total count */}
        <div className="relative w-[108px] h-[108px] xl:w-[120px] xl:h-[120px] shrink-0 flex items-center justify-center">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full rotate-[-90deg] overflow-visible"
          >
            {/* Background Track */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              className="text-[#4A111A]/[0.12] dark:text-[#FFF0DC]/[0.06]"
              strokeWidth={strokeWidth}
            />

            {/* Colored Segments */}
            {segments.map((seg) => {
              if (seg.count === 0) return null;
              return (
                <circle
                  key={seg.key}
                  data-donut-seg
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  className={seg.strokeClass}
                  strokeWidth={strokeWidth}
                  strokeDasharray={seg.strokeDasharray}
                  strokeDashoffset={seg.strokeDashoffset}
                  strokeLinecap="round"
                  style={{ transition: isReduced ? 'none' : 'stroke-dashoffset 0.25s cubic-bezier(0.22, 1, 0.36, 1)' }}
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
            <div key={s.key} data-donut-legend className="flex items-center justify-between gap-1.5 text-[11.5px] font-mono">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={cn('w-2 h-2 rounded-full shrink-0', s.dotClass)} />
                <span className="text-foreground whitespace-nowrap">{s.label}</span>
              </div>
              <div className="flex items-center gap-1 text-muted-foreground shrink-0 tabular-nums">
                <span className="font-semibold text-foreground">{s.count}</span>
                <span className="text-[10px]">({s.percent}%)</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Summary Bar */}
      <div className="pt-2 border-t border-border/60 dark:border-[#FFF0DC]/[0.06] flex items-center justify-between text-[11px] font-mono text-muted-foreground">
        <span>Combined Critical &amp; High:</span>
        <span className="font-bold text-[#790B13] dark:text-[#FFF0DC]">
          {counts.CRITICAL + counts.HIGH} alerts
        </span>
      </div>
    </div>
  );
};
