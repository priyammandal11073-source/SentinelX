import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { AlertTrendPoint } from '../../types/dashboard';
import { useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

interface ThreatActivityChartProps {
  trends: AlertTrendPoint[];
  onViewAlerts?: () => void;
  className?: string;
}

export const ThreatActivityChart: React.FC<ThreatActivityChartProps> = ({
  trends,
  onViewAlerts,
  className,
}) => {
  const isReduced = useReducedMotionPreference();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // If no trend data exists, render a clean fallback baseline
  const activeTrends: AlertTrendPoint[] =
    trends.length > 0
      ? trends
      : [
          { timestamp: '00:00', total: 4, CRITICAL: 1, HIGH: 1, MEDIUM: 1, LOW: 1, INFORMATIONAL: 0 },
          { timestamp: '04:00', total: 7, CRITICAL: 2, HIGH: 2, MEDIUM: 2, LOW: 1, INFORMATIONAL: 0 },
          { timestamp: '08:00', total: 16, CRITICAL: 3, HIGH: 5, MEDIUM: 5, LOW: 3, INFORMATIONAL: 0 },
          { timestamp: '12:00', total: 28, CRITICAL: 6, HIGH: 9, MEDIUM: 8, LOW: 5, INFORMATIONAL: 0 },
          { timestamp: '16:00', total: 22, CRITICAL: 4, HIGH: 8, MEDIUM: 7, LOW: 3, INFORMATIONAL: 0 },
          { timestamp: '20:00', total: 18, CRITICAL: 3, HIGH: 6, MEDIUM: 6, LOW: 3, INFORMATIONAL: 0 },
          { timestamp: 'Now', total: 24, CRITICAL: 5, HIGH: 8, MEDIUM: 7, LOW: 4, INFORMATIONAL: 0 },
        ];

  const maxVal = Math.max(...activeTrends.map((t) => t.total), 1);
  const chartHeight = 220;
  const chartWidth = 600;
  const paddingX = 24;
  const paddingY = 24;

  const points = activeTrends.map((t, i) => {
    const x = paddingX + (i / Math.max(activeTrends.length - 1, 1)) * (chartWidth - 2 * paddingX);
    const y = chartHeight - paddingY - (t.total / maxVal) * (chartHeight - 2 * paddingY);
    return { x, y, data: t };
  });

  const critPoints = activeTrends.map((t, i) => {
    const critTotal = (t.CRITICAL || 0) + (t.HIGH || 0);
    const x = paddingX + (i / Math.max(activeTrends.length - 1, 1)) * (chartWidth - 2 * paddingX);
    const y = chartHeight - paddingY - (critTotal / maxVal) * (chartHeight - 2 * paddingY);
    return { x, y, val: critTotal };
  });

  const pathD = points.length > 0 ? `M ${points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}` : '';
  const areaD =
    points.length > 0
      ? `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)} L ${points
          .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' L ')} L ${points[points.length - 1].x.toFixed(1)},${chartHeight - paddingY} L ${points[0].x.toFixed(
          1
        )},${chartHeight - paddingY} Z`
      : '';

  const critPathD =
    critPoints.length > 0 ? `M ${critPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}` : '';
  const critAreaD =
    critPoints.length > 0
      ? `M ${critPoints[0].x.toFixed(1)},${critPoints[0].y.toFixed(1)} L ${critPoints
          .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' L ')} L ${critPoints[critPoints.length - 1].x.toFixed(1)},${chartHeight - paddingY} L ${critPoints[0].x.toFixed(
          1
        )},${chartHeight - paddingY} Z`
      : '';

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 dark:border-white/[0.06] pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-[#E52D20] dark:bg-[#F04444] animate-pulse" />
            <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight">
              Threat Activity &amp; Ingestion Curve
            </h3>
            {/* Dual Legend Indicators */}
            <div className="flex items-center gap-2 pl-2 border-l border-border/80 dark:border-white/10 text-[10px] font-mono text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#F04444]" />
                <span>Total</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#FF762E]" />
                <span>Crit/High</span>
              </span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Dual time-series of total ingestion telemetry vs critical threat escalations
          </p>
        </div>

        {onViewAlerts && (
          <motion.button
            whileHover={{ scale: 1.04, y: -1 }}
            whileTap={{ scale: 0.95, y: 1 }}
            onClick={onViewAlerts}
            className="group h-7 px-3 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] hover:bg-surface-elevated text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors shadow-xs shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <span className="transition-transform duration-150 group-hover:translate-x-0.5">View Alerts</span>
            <ArrowRight className="h-3 w-3 text-muted-foreground transition-transform duration-150 group-hover:translate-x-1 group-hover:text-primary" />
          </motion.button>
        )}
      </div>

      {/* Interactive SVG Chart Container */}
      <div className="relative flex-1 min-h-[220px] sm:min-h-[240px] flex flex-col justify-end pt-2">
        {/* Subtle Horizontal Dashed Grid Lines & Y-Axis Markers */}
        <div className="absolute inset-x-0 inset-y-6 flex flex-col justify-between pointer-events-none opacity-40 dark:opacity-25">
          <div className="flex items-center gap-2 w-full">
            <span className="text-[9px] font-mono text-muted-foreground w-6 text-right">{maxVal}</span>
            <div className="border-b border-dashed border-border dark:border-[#292E3A] flex-1" />
          </div>
          <div className="flex items-center gap-2 w-full">
            <span className="text-[9px] font-mono text-muted-foreground w-6 text-right">
              {Math.round(maxVal / 2)}
            </span>
            <div className="border-b border-dashed border-border dark:border-[#292E3A] flex-1" />
          </div>
          <div className="flex items-center gap-2 w-full">
            <span className="text-[9px] font-mono text-muted-foreground w-6 text-right">0</span>
            <div className="border-b border-dashed border-border dark:border-[#292E3A] flex-1" />
          </div>
        </div>

        {/* SVG Area & Stroke Curve */}
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-full overflow-visible relative z-10"
          preserveAspectRatio="none"
        >
          <defs>
            {/* Primary Crimson Area Gradient */}
            <linearGradient id="socThreatGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F04444" stopOpacity="0.28" />
              <stop offset="60%" stopColor="#F04444" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#F04444" stopOpacity="0.00" />
            </linearGradient>

            {/* Secondary Ember Area Gradient for Critical/High */}
            <linearGradient id="socCritGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF762E" stopOpacity="0.22" />
              <stop offset="60%" stopColor="#FF762E" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#FF762E" stopOpacity="0.00" />
            </linearGradient>
          </defs>

          {/* Dual Area Fills */}
          {areaD && <path d={areaD} fill="url(#socThreatGrad)" />}
          {critAreaD && <path d={critAreaD} fill="url(#socCritGrad)" />}

          {/* Secondary Ember Curve Stroke (Critical & High) */}
          {critPathD && (
            <motion.path
              d={critPathD}
              fill="none"
              stroke="#FF762E"
              strokeWidth="1.6"
              strokeDasharray="4 2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={isReduced ? { pathLength: 1 } : { pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: false }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
            />
          )}

          {/* Primary Crimson Curve Stroke (Total Volume) */}
          {pathD && (
            <motion.path
              d={pathD}
              fill="none"
              stroke="#F04444"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={isReduced ? { pathLength: 1 } : { pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: false }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            />
          )}

          {/* Interactive Hover Crosshair */}
          {hoveredPoint && (
            <g className="pointer-events-none">
              <line
                x1={hoveredPoint.x}
                y1={paddingY}
                x2={hoveredPoint.x}
                y2={chartHeight - paddingY}
                stroke="#F04444"
                strokeWidth="1"
                strokeDasharray="3 3"
                opacity="0.75"
              />
              <circle
                cx={hoveredPoint.x}
                cy={hoveredPoint.y}
                r="5"
                fill="#F04444"
                className="shadow-lg"
              />
              <circle
                cx={hoveredPoint.x}
                cy={hoveredPoint.y}
                r="9"
                fill="none"
                stroke="#F04444"
                strokeWidth="1.5"
                opacity="0.4"
                className="animate-ping"
              />
            </g>
          )}

          {/* Invisible Interactive Columns for Hover Touch Target */}
          {points.map((p, idx) => {
            const colWidth = chartWidth / points.length;
            return (
              <rect
                key={idx}
                x={p.x - colWidth / 2}
                y={0}
                width={colWidth}
                height={chartHeight}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx((curr) => (curr === idx ? null : curr))}
              />
            );
          })}
        </svg>

        {/* Hover Crosshair Tooltip */}
        {hoveredPoint && (
          <div
            className="absolute z-30 pointer-events-none transition-all duration-150"
            style={{
              left: `${(hoveredPoint.x / chartWidth) * 100}%`,
              top: `${Math.max(10, (hoveredPoint.y / chartHeight) * 100 - 35)}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <div className="rounded-xl border border-border/80 dark:border-white/10 bg-surface/95 dark:bg-[#11141C]/95 backdrop-blur-md p-2.5 shadow-xl text-[10px] font-mono whitespace-nowrap space-y-1">
              <div className="font-semibold text-foreground text-[11px] border-b border-border/50 dark:border-white/10 pb-1">
                {hoveredPoint.data.timestamp}
              </div>
              <div className="text-[#E52D20] dark:text-[#F04444] font-medium flex items-center justify-between gap-3">
                <span>Total detections:</span>
                <span className="font-bold">{hoveredPoint.data.total}</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-muted-foreground">
                <span>Critical:</span>
                <span className="text-red-500 font-semibold">{hoveredPoint.data.CRITICAL}</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-muted-foreground">
                <span>High:</span>
                <span className="text-orange-500 font-semibold">{hoveredPoint.data.HIGH}</span>
              </div>
            </div>
          </div>
        )}

        {/* X-Axis Timestamps */}
        <div className="flex justify-between items-center text-[10px] font-mono text-muted-foreground pt-2 px-6">
          {activeTrends.map((t, idx) => (
            <span key={idx} className="truncate">
              {t.timestamp.length > 10 ? t.timestamp.substring(11, 16) : t.timestamp}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
