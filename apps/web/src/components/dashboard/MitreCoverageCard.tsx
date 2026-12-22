import React, { useRef } from 'react';
import { ArrowRight, Layers } from '../icons';
import { useReducedMotionPreference } from '../../lib/motion';
import { gsap, useGSAP, GSAP_EASE } from '../../lib/gsap';
import { cn } from '../../lib/utils';

export interface MitreTacticSummary {
  name: string;
  count: number;
  color: string;
}

interface MitreCoverageCardProps {
  coveragePercent?: number;
  coveredTechniques?: number;
  totalTechniques?: number;
  topTactics?: MitreTacticSummary[];
  onViewDetails?: () => void;
  className?: string;
}

export const MitreCoverageCard: React.FC<MitreCoverageCardProps> = ({
  coveragePercent = 0,
  coveredTechniques = 0,
  totalTechniques = 0,
  topTactics = [],
  onViewDetails,
  className,
}) => {
  const isReduced = useReducedMotionPreference();
  const cardRef = useRef<HTMLDivElement>(null);

  // Circle SVG dimensions
  const size = 110;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safePercent = Math.max(0, Math.min(100, coveragePercent));
  const strokeDashoffset = circumference - (safePercent / 100) * circumference;

  useGSAP(
    () => {
      if (isReduced || !cardRef.current) return;
      const arc = cardRef.current.querySelector<SVGCircleElement>('[data-mitre-arc]');
      if (arc) {
        gsap.fromTo(
          arc,
          { strokeDashoffset: circumference },
          { strokeDashoffset, duration: 0.7, ease: GSAP_EASE.emphasized }
        );
      }
      const pills = cardRef.current.querySelectorAll<HTMLElement>('[data-mitre-pill]');
      if (pills.length > 0) {
        gsap.fromTo(
          pills,
          { y: 5, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.2,
            stagger: 0.025,
            delay: 0.08,
            ease: GSAP_EASE.standard,
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      }
    },
    { scope: cardRef, dependencies: [strokeDashoffset, topTactics.length, isReduced] }
  );

  return (
    <div ref={cardRef} className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/60 dark:border-[#FFF0DC]/[0.06] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#790B13] dark:text-[#FFF0DC]" />
            <span>MITRE ATT&amp;CK Coverage</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Enterprise matrix detection rule telemetry
          </p>
        </div>

        {onViewDetails && (
          <button
            type="button"
            onClick={onViewDetails}
            className="h-7 px-3 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-xs font-mono font-medium text-foreground flex items-center gap-1.5 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.75} />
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
              className="text-[#4A111A]/[0.12] dark:text-[#FFF0DC]/[0.06]"
              strokeWidth={strokeWidth}
            />

            {/* Coverage Fill Arc */}
            <circle
              data-mitre-arc
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              className="stroke-[#790B13] dark:stroke-[#FFF0DC]"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              style={{ transition: isReduced ? 'none' : 'stroke-dashoffset 0.25s cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>

          {/* Center Percentage Display */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold font-mono tracking-tight text-foreground tabular-nums">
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
          <div className="text-base font-bold font-mono text-foreground tabular-nums">
            <span className="text-foreground">{coveredTechniques}</span>
            <span className="text-muted-foreground"> / {totalTechniques}</span>
          </div>
          <p className="text-[11px] font-mono text-muted-foreground leading-snug">
            High-fidelity correlation mapped against active enterprise threats.
          </p>
        </div>
      </div>

      {/* Bottom Tactics List */}
      <div className="pt-3 border-t border-[var(--line)] space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          Top Covered Tactics
        </div>
        <div className="flex flex-wrap gap-1.5">
          {topTactics.length === 0 ? (
            <span className="text-[11px] text-muted-foreground">
              No covered MITRE tactics recorded yet.
            </span>
          ) : (
            topTactics.map((t) => (
              <span
                key={t.name}
                data-mitre-pill
                className="text-[10px] font-mono px-2 py-0.5 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] text-foreground flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.color }} />
                <span>{t.name}</span>
                <span className="text-muted-foreground font-semibold">({t.count})</span>
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
