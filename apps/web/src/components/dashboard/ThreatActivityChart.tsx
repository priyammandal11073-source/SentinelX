import React, { useRef, useState } from 'react';
import { ArrowRight } from '../icons';
import { AlertTrendPoint } from '../../types/dashboard';
import { useReducedMotionPreference } from '../../lib/motion';
import { gsap, useGSAP, GSAP_EASE } from '../../lib/gsap';
import { cn } from '../../lib/utils';

interface ThreatActivityChartProps {
  trends: AlertTrendPoint[];
  onViewAlerts?: () => void;
  className?: string;
}

interface ChartCoord {
  x: number;
  y: number;
}

/**
 * Generates a smooth cubic-bezier SVG path (Catmull-Rom to Bezier)
 * so telemetry curves flow like the Sample 1 Editorial High-Contrast spec.
 */
function buildSmoothCurvePath(pts: ChartCoord[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)},${pts[1].y.toFixed(1)}`;
  }

  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function buildSmoothAreaPath(pts: ChartCoord[], baselineY: number): string {
  if (pts.length < 2) return '';
  const curve = buildSmoothCurvePath(pts);
  const last = pts[pts.length - 1];
  const first = pts[0];
  return `${curve} L ${last.x.toFixed(1)},${baselineY.toFixed(1)} L ${first.x.toFixed(1)},${baselineY.toFixed(1)} Z`;
}

export const ThreatActivityChart: React.FC<ThreatActivityChartProps> = ({
  trends,
  onViewAlerts,
  className,
}) => {
  const isReduced = useReducedMotionPreference();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const chartCardRef = useRef<HTMLDivElement>(null);

  // If API returns a single bucket, mirror it across start & end so the curve renders cleanly across the canvas
  const activeTrends: AlertTrendPoint[] =
    trends.length === 1
      ? [
          { ...trends[0], timestamp: 'Start' },
          trends[0],
        ]
      : trends;

  const maxRaw = Math.max(...activeTrends.map((t) => t.total), 1);
  const maxVal = Math.max(Math.ceil(maxRaw / 2) * 2, 2);

  const chartHeight = 230;
  const chartWidth = 640;
  const paddingLeft = 36;
  const paddingRight = 18;
  const paddingTop = 20;
  const paddingBottom = 22;
  const plotW = chartWidth - paddingLeft - paddingRight;
  const plotH = chartHeight - paddingTop - paddingBottom;
  const baselineY = chartHeight - paddingBottom;

  const points = activeTrends.map((t, i) => {
    const x = paddingLeft + (i / Math.max(activeTrends.length - 1, 1)) * plotW;
    const y = paddingTop + plotH - (t.total / maxVal) * plotH;
    return { x, y, data: t };
  });

  const critPoints = activeTrends.map((t, i) => {
    const critTotal = (t.CRITICAL || 0) + (t.HIGH || 0);
    const x = paddingLeft + (i / Math.max(activeTrends.length - 1, 1)) * plotW;
    const y = paddingTop + plotH - (critTotal / maxVal) * plotH;
    return { x, y, val: critTotal };
  });

  const pathD = buildSmoothCurvePath(points);
  const areaD = buildSmoothAreaPath(points, baselineY);
  const critPathD = buildSmoothCurvePath(critPoints);
  const critAreaD = buildSmoothAreaPath(critPoints, baselineY);

  const yTicks = [maxVal, Math.round(maxVal * 0.66), Math.round(maxVal * 0.33), 0];
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  // GSAP SVG curve draw-in & staggered node pop on data load
  useGSAP(
    () => {
      if (isReduced || !chartCardRef.current || activeTrends.length === 0) return;
      const root = chartCardRef.current;

      const primaryLine = root.querySelector<SVGPathElement>('[data-chart-primary]');
      if (primaryLine) {
        const len = primaryLine.getTotalLength?.() ?? 0;
        if (len > 0) {
          gsap.fromTo(
            primaryLine,
            { strokeDasharray: len, strokeDashoffset: len },
            {
              strokeDashoffset: 0,
              duration: 0.72,
              ease: GSAP_EASE.emphasized,
              clearProps: 'strokeDasharray,strokeDashoffset',
            }
          );
        }
      }

      const areas = root.querySelectorAll<SVGPathElement>('[data-chart-area]');
      if (areas.length > 0) {
        gsap.fromTo(
          areas,
          { opacity: 0 },
          { opacity: 1, duration: 0.55, delay: 0.08, ease: GSAP_EASE.standard }
        );
      }

      const nodes = root.querySelectorAll<SVGCircleElement>('[data-chart-node]');
      if (nodes.length > 0) {
        gsap.fromTo(
          nodes,
          { scale: 0.5, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            transformOrigin: 'center center',
            duration: 0.24,
            stagger: 0.02,
            delay: 0.14,
            ease: 'back.out(1.7)',
            overwrite: 'auto',
            clearProps: 'transform,opacity',
          }
        );
      }
    },
    { scope: chartCardRef, dependencies: [pathD, isReduced] }
  );

  return (
    <div ref={chartCardRef} className={cn('soc-card flex flex-col justify-between h-full p-5 sm:p-6 space-y-4', className)}>
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-2">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-[15px] sm:text-base font-bold text-foreground tracking-tight">
              Threat Activity &amp; Ingestion Curve
            </h3>
            {/* Dual Legend Indicators */}
            <div className="flex items-center gap-3 pl-3 border-l border-[var(--line)] text-[11px] font-mono text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#790B13] dark:bg-[#FFF0DC]" />
                <span>Total</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#4A111A] dark:bg-[#790B13]" />
                <span>Crit/High</span>
              </span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground font-mono mt-1">
            Dual time-series of total ingestion telemetry vs critical threat escalations
          </p>
        </div>

        {onViewAlerts && (
          <button
            type="button"
            onClick={onViewAlerts}
            className="h-8 px-3.5 rounded-lg bg-[var(--card-subtle)] hover:bg-[var(--card-elevated)] text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors duration-150 shrink-0 self-start sm:self-auto cursor-pointer"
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
        <div className="relative flex-1 min-h-[225px] sm:min-h-[245px] flex flex-col justify-end">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-[215px] sm:h-[230px] overflow-visible relative z-10"
            preserveAspectRatio="none"
          >
            <defs>
              {/* Primary Editorial Crimson Area Gradient */}
              <linearGradient id="socThreatGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#790B13" stopOpacity="0.42" />
                <stop offset="55%" stopColor="#4A111A" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#2B090E" stopOpacity="0.00" />
              </linearGradient>

              {/* Secondary Deep Burgundy Area Gradient for Critical/High */}
              <linearGradient id="socCritGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#790B13" stopOpacity="0.52" />
                <stop offset="70%" stopColor="#4A111A" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#2B090E" stopOpacity="0.00" />
              </linearGradient>
            </defs>

            {/* Horizontal Dashed Gridlines + Y-Axis Labels */}
            {yTicks.map((tick, idx) => {
              const yPos = paddingTop + (idx / (yTicks.length - 1)) * plotH;
              return (
                <g key={idx}>
                  <line
                    x1={paddingLeft}
                    y1={yPos}
                    x2={chartWidth - paddingRight}
                    y2={yPos}
                    stroke="currentColor"
                    className="text-[#4A111A]/15 dark:text-[#FFF0DC]/10"
                    strokeWidth="1"
                    strokeDasharray={idx === yTicks.length - 1 ? undefined : '3 4'}
                    vectorEffect="non-scaling-stroke"
                  />
                  <text
                    x={paddingLeft - 10}
                    y={yPos + 3.5}
                    textAnchor="end"
                    className="fill-muted-foreground font-mono text-[10px]"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Dual Area Fills */}
            {areaD && <path data-chart-area d={areaD} fill="url(#socThreatGrad)" />}
            {critAreaD && <path data-chart-area d={critAreaD} fill="url(#socCritGrad)" />}

            {/* Secondary Curve Stroke (Critical & High) — Deep Crimson */}
            {critPathD && (
              <path
                data-chart-area
                d={critPathD}
                fill="none"
                stroke="#790B13"
                strokeOpacity="0.92"
                strokeWidth="2"
                strokeDasharray="4 3"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Primary Editorial Curve Stroke — Warm Ivory in Dark Mode / Deep Crimson in Light Mode */}
            {pathD && (
              <path
                data-chart-primary
                d={pathD}
                fill="none"
                className="stroke-[#790B13] dark:stroke-[#FFF0DC]"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Subtle Data Node Markers (visible when <= 16 buckets) */}
            {points.length <= 16 &&
              points.map((p, idx) => (
                <circle
                  key={`node-${idx}`}
                  data-chart-node
                  cx={p.x}
                  cy={p.y}
                  r={hoveredIdx === idx ? 4.5 : 2.8}
                  className="fill-[#790B13] dark:fill-[#FFF0DC] stroke-[#FFF0DC] dark:stroke-[#171416]"
                  strokeWidth="1.5"
                />
              ))}

            {/* Interactive Hover Crosshair */}
            {hoveredPoint && (
              <g className="pointer-events-none">
                <line
                  x1={hoveredPoint.x}
                  y1={paddingTop}
                  x2={hoveredPoint.x}
                  y2={baselineY}
                  className="stroke-[#790B13] dark:stroke-[#FFF0DC]"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.65"
                  vectorEffect="non-scaling-stroke"
                />
                <circle
                  cx={hoveredPoint.x}
                  cy={hoveredPoint.y}
                  r="7.5"
                  fill="none"
                  className="stroke-[#790B13] dark:stroke-[#FFF0DC]"
                  strokeWidth="1.5"
                  opacity="0.38"
                />
              </g>
            )}

            {/* Invisible Interactive Columns for Hover Touch Target */}
            {points.map((p, idx) => {
              const colWidth = plotW / Math.max(points.length, 1);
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
                transform: `translate3d(${Math.min(82, Math.max(14, (hoveredPoint.x / chartWidth) * 100))}%, ${Math.max(6, (hoveredPoint.y / chartHeight) * 100 - 36)}%, 0)`,
                transition: isReduced
                  ? 'opacity 150ms var(--motion-ease-out)'
                  : 'transform 150ms var(--motion-ease-out), opacity 150ms var(--motion-ease-out)',
              }}
            >
              <div className="inline-block -translate-x-1/2">
                <div className="rounded-xl bg-[var(--card-elevated)] p-2.5 shadow-xl text-[10px] font-mono whitespace-nowrap space-y-1">
                  <div className="font-semibold text-foreground text-[11px] pb-1">
                    {hoveredPoint.data.timestamp}
                  </div>
                  <div className="text-[#790B13] dark:text-[#FFF0DC] font-medium flex items-center justify-between gap-3">
                    <span>Total detections:</span>
                    <span className="font-bold">{hoveredPoint.data.total}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-muted-foreground">
                    <span>Critical:</span>
                    <span className="text-[#790B13] dark:text-[#FFF0DC] font-semibold">{hoveredPoint.data.CRITICAL}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-muted-foreground">
                    <span>High:</span>
                    <span className="text-[#4A111A] dark:text-[#FFF0DC]/80 font-semibold">{hoveredPoint.data.HIGH}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* X-Axis Timestamps */}
          <div className="flex justify-between items-center text-[10px] font-mono text-muted-foreground pt-1.5 pl-9 pr-4">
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
