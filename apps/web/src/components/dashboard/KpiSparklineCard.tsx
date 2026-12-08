import React from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from '../icons';
import { AnimatedCounter } from '../common';
import { cn } from '../../lib/utils';

export interface KpiSparklineCardProps {
  title: string;
  value: number;
  valuePrefix?: string;
  valueSuffix?: string;
  icon: LucideIcon;
  iconColor: string; // e.g. '#FF4545'
  sparklineColor: string; // e.g. '#FF4545'
  sparklineData: number[]; // e.g. [12, 14, 18, 15, 22, 28, 24, 38]
  badge?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
  };
  supportingText?: string;
  onClick?: () => void;
  className?: string;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}

export const KpiSparklineCard: React.FC<KpiSparklineCardProps> = ({
  title,
  value,
  valuePrefix = '',
  valueSuffix = '',
  icon: Icon,
  iconColor,
  sparklineColor,
  sparklineData,
  trend,
  supportingText,
  onClick,
  className,
}) => {

  // Generate SVG path from sparklineData points
  const width = 110;
  const height = 36;
  const padding = 3;

  const safeData = (sparklineData || []).map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0));
  const minVal = Math.min(...safeData, 0);
  const maxVal = Math.max(...safeData, 1);
  const range = maxVal - minVal || 1;

  const points = safeData.map((val, idx) => {
    const x = padding + (idx / Math.max(safeData.length - 1, 1)) * (width - 2 * padding);
    const y = height - padding - ((val - minVal) / range) * (height - 2 * padding);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const pathD = points.length > 0 ? `M ${points.join(' L ')}` : '';
  const areaD =
    points.length > 0
      ? `M ${points[0]} L ${points.join(' L ')} L ${width - padding},${height} L ${padding},${height} Z`
      : '';

  const gradientId = `spark-grad-${title.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

  return (
    <div
      data-lg-surface="true"
      onClick={onClick}
      className={cn(
        'soc-card relative flex flex-col justify-between overflow-hidden group select-none',
        onClick && 'cursor-pointer hover:-translate-y-0.5 hover:border-[var(--line-strong)] hover:bg-[var(--card-elevated)] transition-[background-color,border-color,box-shadow,transform] duration-150',
        className
      )}
    >
      {/* Top Row: Clean Icon + Metric Title */}
      <div className="flex items-center gap-2.5">
        <div
          className="w-8 h-8 rounded-lg border border-[var(--line)] flex items-center justify-center bg-[var(--card-subtle)] shrink-0"
          style={{ color: iconColor }}
        >
          <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
        <div className="text-xs sm:text-sm font-semibold text-muted-foreground tracking-tight">
          {title}
        </div>
      </div>

      {/* Middle Row: Large Bold Value on Left + Multi-Peak SVG Sparkline on Right */}
      <div className="mt-4 flex items-baseline justify-between gap-2">
        <div className="text-3xl font-bold tracking-tight text-foreground font-mono tabular-nums">
          {valuePrefix}
          <AnimatedCounter value={value} />
          {valueSuffix}
        </div>

        {/* Inline Sparkline */}
        <div className="w-[105px] h-[36px] shrink-0 overflow-hidden">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={sparklineColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={sparklineColor} stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Area Fill */}
            {areaD && (
              <path d={areaD} fill={`url(#${gradientId})`} />
            )}

            {/* Main Sparkline Stroke */}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke={sparklineColor}
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* End Point Dot */}
            {points.length > 0 && (
              <circle
                cx={points[points.length - 1].split(',')[0]}
                cy={points[points.length - 1].split(',')[1]}
                r="2.5"
                fill={sparklineColor}
              />
            )}
          </svg>
        </div>
      </div>

      {/* Bottom Row: Delta & Supporting Text */}
      <div className="mt-3 pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-mono">
        {trend && (
          <div
            className={cn(
              'flex items-center gap-1 font-medium shrink-0',
              trend.isNeutral
                ? 'text-muted-foreground'
                : trend.isPositive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-[var(--red)]'
            )}
          >
            {trend.isPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : trend.isNeutral ? null : (
              <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            <span>{trend.value}</span>
          </div>
        )}

        {supportingText && (
          <span className="text-[11px] text-muted-foreground ml-auto text-right">
            {supportingText}
          </span>
        )}
      </div>
    </div>
  );
};
