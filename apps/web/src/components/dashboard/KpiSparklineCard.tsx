import React from 'react';
import { motion } from 'motion/react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { AnimatedCounter } from '../common';
import { useReducedMotionPreference } from '../../lib/motion';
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
  scrollContainerRef,
}) => {
  const isReduced = useReducedMotionPreference();

  // Generate SVG path from sparklineData points
  const width = 110;
  const height = 36;
  const padding = 3;

  const minVal = Math.min(...sparklineData, 0);
  const maxVal = Math.max(...sparklineData, 1);
  const range = maxVal - minVal || 1;

  const points = sparklineData.map((val, idx) => {
    const x = padding + (idx / Math.max(sparklineData.length - 1, 1)) * (width - 2 * padding);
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
    <motion.div
      whileHover={isReduced ? {} : { y: -3 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      onClick={onClick}
      className={cn(
        'soc-card relative flex flex-col justify-between overflow-hidden group select-none',
        onClick && 'cursor-pointer hover:border-[#E52D20]/40 dark:hover:border-[#F04444]/40',
        className
      )}
    >
      {/* Top Row: Rounded-xl Tinted Icon Badge + Metric Title Right Next to It */}
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center border border-border/80 dark:border-white/10 bg-surface-elevated/70 dark:bg-white/[0.04] shadow-xs group-hover:scale-105 transition-transform shrink-0"
          style={{ color: iconColor }}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="text-xs sm:text-sm font-semibold text-[#4A5160] dark:text-[#D4DAE8] tracking-tight">
          {title}
        </div>
      </div>

      {/* Middle Row: Large Bold Value on Left + Multi-Peak SVG Sparkline on Right */}
      <div className="mt-4 flex items-baseline justify-between gap-2">
        <div className="text-3xl font-bold tracking-tight text-[#181A20] dark:text-[#F4F5F8] font-mono">
          {valuePrefix}
          <AnimatedCounter value={value} />
          {valueSuffix}
        </div>

        {/* Inline Animated Sparkline with scroll-triggered path drawing */}
        <div className="w-[105px] h-[36px] shrink-0 overflow-hidden">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={sparklineColor} stopOpacity="0.28" />
                <stop offset="100%" stopColor={sparklineColor} stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Gradient Area Fill */}
            {areaD && (
              <path d={areaD} fill={`url(#${gradientId})`} />
            )}

            {/* Main Sparkline Stroke with viewport trigger */}
            {pathD && (
              <motion.path
                d={pathD}
                fill="none"
                stroke={sparklineColor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={isReduced ? { pathLength: 1 } : { pathLength: 0 }}
                whileInView={{ pathLength: 1 }}
                viewport={{ root: scrollContainerRef, once: false }}
                transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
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

      {/* Bottom Row: Clean Single-Line Delta & Supporting Text */}
      <div className="mt-3 pt-3 border-t border-[#E4E2DC] dark:border-white/[0.06] flex items-center justify-between text-xs font-mono">
        {trend && (
          <div
            className={cn(
              'flex items-center gap-1 font-medium',
              trend.isNeutral
                ? 'text-[#646C7B] dark:text-[#A6AFBF]'
                : trend.isPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            )}
          >
            {trend.isPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : trend.isNeutral ? null : (
              <ArrowDownRight className="w-3.5 h-3.5" />
            )}
            <span>{trend.value}</span>
          </div>
        )}

        {supportingText && (
          <span className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] truncate ml-auto">
            {supportingText}
          </span>
        )}
      </div>
    </motion.div>
  );
};
