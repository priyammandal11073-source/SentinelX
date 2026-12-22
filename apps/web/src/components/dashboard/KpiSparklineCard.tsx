import React, { useRef } from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from '../icons';
import { AnimatedCounter } from '../common';
import { gsap, useGSAP, GSAP_EASE } from '../../lib/gsap';
import { useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface KpiSparklineCardProps {
  title: string;
  value: number;
  valuePrefix?: string;
  valueSuffix?: string;
  icon: LucideIcon;
  iconColor: string;
  sparklineColor: string;
  sparklineData: number[];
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
  sparklineData,
  trend,
  supportingText,
  onClick,
  className,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotionPreference();
  const width = 120;
  const height = 40;
  const padX = 4;
  const padY = 6;

  const raw = (sparklineData || []).map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0));
  const safeData = raw.length >= 2 ? raw : [value, value];
  const minVal = Math.min(...safeData);
  const maxVal = Math.max(...safeData);
  const isFlat = maxVal === minVal;
  const range = isFlat ? 1 : maxVal - minVal;

  const coords = safeData.map((val, idx) => {
    const x = padX + (idx / Math.max(safeData.length - 1, 1)) * (width - 2 * padX);
    const norm = isFlat ? 0.55 : (val - minVal) / range;
    const y = height - padY - norm * (height - 2 * padY);
    return { x, y };
  });

  // Smooth cubic bezier path
  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const primaryPath = buildSmoothPath(coords);
  const secondaryCoords = coords.map((p, idx) => ({
    x: p.x,
    y: Math.min(height - 3, p.y + (idx % 2 === 0 ? 5 : 3)),
  }));
  const secondaryPath = buildSmoothPath(secondaryCoords);
  const areaD =
    coords.length > 0
      ? `${primaryPath} L ${coords[coords.length - 1].x.toFixed(1)},${height} L ${coords[0].x.toFixed(1)},${height} Z`
      : '';

  const gradientId = `spark-grad-${title.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

  // GSAP SVG sparkline stroke-draw entrance
  useGSAP(
    () => {
      if (isReduced || !cardRef.current) return;
      const strokes = cardRef.current.querySelectorAll<SVGPathElement>('[data-spark-stroke]');
      strokes.forEach((path, i) => {
        const len = path.getTotalLength?.() ?? 0;
        if (len > 0) {
          gsap.fromTo(
            path,
            { strokeDasharray: len, strokeDashoffset: len },
            {
              strokeDashoffset: 0,
              duration: 0.6,
              delay: i * 0.06,
              ease: GSAP_EASE.emphasized,
              clearProps: 'strokeDasharray,strokeDashoffset',
            }
          );
        }
      });
      const area = cardRef.current.querySelector<SVGPathElement>('[data-spark-area]');
      if (area) {
        gsap.fromTo(
          area,
          { opacity: 0 },
          { opacity: 1, duration: 0.45, delay: 0.1, ease: GSAP_EASE.standard }
        );
      }
    },
    { scope: cardRef, dependencies: [primaryPath, isReduced] }
  );

  return (
    <div
      ref={cardRef}
      data-lg-surface="true"
      onClick={onClick}
      className={cn(
        'soc-card relative flex flex-col justify-between overflow-hidden group select-none !p-5',
        onClick && 'cursor-pointer hover:bg-[var(--card-elevated)] transition-[background-color,box-shadow] duration-150',
        className
      )}
    >
      {/* Delicate Architectural Accent Rail (Burgundy in Light; Warm Ivory in Dark) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-4 right-10 h-[1.5px] rounded-full bg-gradient-to-r from-[#790B13] via-[rgba(121,11,19,0.34)] to-transparent dark:from-[#FFF0DC] dark:via-[#FFF0DC]/40 dark:to-transparent shadow-[0_1px_0_rgba(255,240,220,0.85)] dark:shadow-none"
      />
      {/* Top Row: Clean Editorial Title (No Boxy Icon Frame) */}
      <div className="text-[13px] font-medium text-muted-foreground tracking-tight">
        {title}
      </div>

      {/* Middle Row: Oversized Tabular Number Left + Dual-Stroke Sparkline Right */}
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <div className="text-[30px] sm:text-[32px] leading-none font-bold tracking-[-0.03em] text-foreground tabular-nums whitespace-nowrap shrink-0">
          {valuePrefix}
          <AnimatedCounter value={value} />
          {valueSuffix}
        </div>

        {/* Crisp Dual-Tone Sparkline (Warm Ivory / Deep Crimson) */}
        <div className="w-[76px] sm:w-[88px] h-[36px] shrink-0 overflow-visible">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#790B13" stopOpacity="0.46" />
                <stop offset="65%" stopColor="#4A111A" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#790B13" stopOpacity="0" />
              </linearGradient>
            </defs>

            {areaD && <path data-spark-area d={areaD} fill={`url(#${gradientId})`} />}

            {secondaryPath && (
              <path
                data-spark-stroke
                d={secondaryPath}
                fill="none"
                stroke="#790B13"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.9"
              />
            )}

            {primaryPath && (
              <path
                data-spark-stroke
                d={primaryPath}
                fill="none"
                className="stroke-[#790B13] dark:stroke-[#FFF0DC]"
                strokeWidth="1.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {coords.length > 0 && (
              <>
                <circle
                  cx={coords[coords.length - 1].x}
                  cy={coords[coords.length - 1].y}
                  r="4.2"
                  className="fill-[rgba(255,240,220,0.92)] dark:fill-[rgba(121,11,19,0.45)]"
                />
                <circle
                  cx={coords[coords.length - 1].x}
                  cy={coords[coords.length - 1].y}
                  r="2.1"
                  className="fill-[#790B13] dark:fill-[#FFF0DC]"
                />
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Full-Width Sub-Metric Line (prevents aggressive truncation) */}
      {(trend || supportingText) && (
        <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground min-w-0">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 font-semibold shrink-0 whitespace-nowrap',
                trend.isNeutral
                  ? 'text-[#790B13] dark:text-[#FFF0DC]/80'
                  : trend.isPositive
                    ? 'text-foreground'
                    : 'text-[#790B13] dark:text-[#FFF0DC]'
              )}
            >
              {trend.isPositive ? (
                <ArrowUpRight className="w-3 h-3" strokeWidth={2} />
              ) : trend.isNeutral ? null : (
                <ArrowDownRight className="w-3 h-3" strokeWidth={2} />
              )}
              <span>{trend.value}</span>
            </span>
          )}
          {trend && supportingText && <span className="opacity-40 shrink-0">&bull;</span>}
          {supportingText && <span className="truncate" title={supportingText}>{supportingText}</span>}
        </div>
      )}
    </div>
  );
};
