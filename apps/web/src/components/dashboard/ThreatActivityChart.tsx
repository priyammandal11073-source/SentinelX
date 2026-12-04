import React, { useState } from 'react';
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

  const activeTrends: AlertTrendPoint[] = trends;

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--line)] pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight">
              Threat Activity &amp; Ingestion Curve
            </h3>
            {/* Dual Legend Indicators */}
            <div className="flex items-center gap-2 pl-2 border-l border-[var(--line)] text-[10px] font-mono text-muted-foreground">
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
          <button
            onClick={onViewAlerts}
            className="h-7 px-3 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors duration-150 shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <span>View Alerts</span>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Interactive SVG Chart Container */}
      {activeTrends.length === 0 ? (
        <div className="flex-1 min-h-[220px] sm:min-h-[240px] flex flex-col items-center justify-center text-center px-4">
          <p className="text-xs font-medium text-foreground">No alert trend data for this window</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Detection volume over time will populate automatically as events are evaluated.
          </p>
        </div>
      ) : (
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
            <path
              d={critPathD}
              fill="none"
              stroke="#FF762E"
              strokeWidth="1.75"
              strokeDasharray="4 2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Primary Crimson Curve Stroke (Total Volume) */}
          {pathD && (
            <path
              d={pathD}
              fill="none"
              stroke="#F04444"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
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
                r="4.5"
                fill="#F04444"
              />
              <circle
                cx={hoveredPoint.x}
                cy={hoveredPoint.y}
                r="8"
                fill="none"
                stroke="#F04444"
                strokeWidth="1.5"
                opacity="0.35"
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
            className="absolute inset-0 pointer-events-none z-30 overflow-visible"
            style={{
              transform: `translate3d(${(hoveredPoint.x / chartWidth) * 100}%, ${Math.max(10, (hoveredPoint.y / chartHeight) * 100 - 35)}%, 0)`,
              transition: isReduced
                ? 'opacity 150ms var(--motion-ease-out)'
                : 'transform 150ms var(--motion-ease-out), opacity 150ms var(--motion-ease-out)',
            }}
          >
            <div className="inline-block -translate-x-1/2">
              <div className="rounded-xl border border-border/80 dark:border-white/10 bg-surface/95 dark:bg-[#11141C]/95 p-2.5 shadow-xl text-[10px] font-mono whitespace-nowrap space-y-1">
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
      )}
    </div>
  );
};
