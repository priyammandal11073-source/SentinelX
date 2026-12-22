import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BarChart3 } from '../icons';
import { AlertTrendPoint } from '../../types/dashboard';
import { DURATION, EASING, SPRINGS, useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

interface VolumeTrendChartProps {
  trends: AlertTrendPoint[];
  timeRange: '24h' | '7d' | '30d';
  onTimeRangeChange: (range: '24h' | '7d' | '30d') => void;
  onViewAlerts?: () => void;
}

export const VolumeTrendChart: React.FC<VolumeTrendChartProps> = ({
  trends,
  timeRange,
  onTimeRangeChange,
  onViewAlerts,
}) => {
  const isReduced = useReducedMotionPreference();
  const maxTrendValue = Math.max(...trends.map((t) => t.total), 1);

  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 shadow-sm flex flex-col justify-between h-full space-y-6">
      {/* Header Left + Header Right Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              Security Event &amp; Alert Volume
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold bg-[#171416]/10 dark:bg-[#FFF0DC]/12 text-[#171416] dark:text-[#FFF0DC] border border-transparent">
              +12.4% vs window
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Real-time telemetry triage &amp; automated detection engine velocity
          </p>
        </div>

        {/* Right Controls: Segmented Switcher + View Alerts Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Segmented Time-Range Switcher */}
          <div className="flex items-center p-1 rounded-xl bg-[var(--card-subtle)] border border-[var(--line)] text-xs font-mono select-none">
            {(['24h', '7d', '30d'] as const).map((r) => {
              const isSelected = timeRange === r;
              return (
                <button
                  key={r}
                  onClick={() => onTimeRangeChange(r)}
                  className={cn(
                    'relative px-3 py-1 text-xs font-medium rounded-lg transition-colors duration-150 cursor-pointer',
                    isSelected
                      ? 'text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={isReduced ? undefined : 'volume-trend-range-pill'}
                      transition={SPRINGS.tab}
                      className="absolute inset-0 rounded-lg bg-primary z-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{r}</span>
                </button>
              );
            })}
          </div>

          {onViewAlerts && (
            <button
              onClick={onViewAlerts}
              className="h-8 px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors duration-150 cursor-pointer"
            >
              <span>View Alerts</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>

      {/* Chart Body with Background Track Bars & Horizontal Dashed Grid */}
      <div className="relative flex-1 min-h-[220px] sm:min-h-[260px] flex flex-col justify-end pt-4 pb-2">
        {/* Subtle Horizontal Dashed Grid Lines */}
        <div className="absolute inset-x-0 inset-y-4 flex flex-col justify-between pointer-events-none opacity-40 dark:opacity-20">
          <div className="border-b border-dashed border-[var(--line)] w-full" />
          <div className="border-b border-dashed border-[var(--line)] w-full" />
          <div className="border-b border-dashed border-[var(--line)] w-full" />
        </div>

        {trends.length > 0 ? (
          <div className="relative z-10 h-full w-full flex items-end gap-2 sm:gap-3 px-1">
            {trends.map((t, idx) => {
              const pct = Math.max(10, Math.round((t.total / maxTrendValue) * 100));
              const isPeak = t.total === maxTrendValue;

              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center group relative h-full justify-end"
                >
                  {/* Hover Micro-Card Tooltip */}
                  <div
                    className={cn(
                      'absolute bottom-full mb-2 flex flex-col items-center z-30 pointer-events-none',
                      isReduced
                        ? 'opacity-0 transition-opacity duration-100 group-hover:opacity-100 group-focus-within:opacity-100'
                        : 'opacity-0 scale-95 translate-y-1 origin-bottom transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:opacity-100 group-hover:scale-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:scale-100 group-focus-within:translate-y-0'
                    )}
                  >
                    <div className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-2.5 shadow-md text-[10px] font-mono whitespace-nowrap space-y-1">
                      <div className="font-semibold text-foreground text-[11px]">{t.timestamp}</div>
                      <div className="text-[#4A111A] dark:text-[#FFF0DC]/85 font-medium">{t.total} total detections</div>
                      <div className="flex items-center gap-2 text-muted-foreground pt-1 border-t border-[var(--line)]">
                        <span className="text-[#790B13] font-semibold">Crit: {t.CRITICAL}</span>
                        <span>&bull;</span>
                        <span className="text-[#4A111A] dark:text-[#FFF0DC]/90 font-semibold">High: {t.HIGH}</span>
                        <span>&bull;</span>
                        <span>Med: {t.MEDIUM}</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-1.5 rotate-45 bg-[#FFF0DC] dark:bg-[#0B090A] border-r border-b border-[#4A111A]/25 dark:border-[#FFF0DC]/10 -mt-1" />
                  </div>

                  {/* Soft Background Track Bar */}
                  <div className="w-full h-full rounded-t-lg bg-[#FFF0DC]/80 dark:bg-[#FFF0DC]/5 relative overflow-hidden flex items-end">
                    {/* Vibrant Animated Fill Bar */}
                    <motion.div
                      style={{ height: `${pct}%`, transformOrigin: 'bottom' }}
                      initial={isReduced ? { opacity: 0 } : { scaleY: 0, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={
                        isReduced
                          ? { duration: DURATION.fast, ease: EASING.enter }
                          : { duration: DURATION.standard, ease: EASING.enter, delay: Math.min(idx * 0.025, 0.18) }
                      }
                      className={cn(
                        'w-full rounded-t-lg transition-colors duration-200 cursor-pointer',
                        isPeak
                          ? 'bg-[#4A111A]'
                          : 'bg-[#4A111A]/85 hover:bg-[#4A111A] group-hover:bg-[#4A111A]'
                      )}
                    />
                  </div>

                  {/* Axis Label */}
                  <span className="text-[10px] font-mono text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mt-2 truncate w-full text-center">
                    {t.timestamp.split(' ')[1] || t.timestamp}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="h-32 flex flex-col items-center justify-center text-xs text-[#4A111A]/60 dark:text-[#FFF0DC]/70 font-mono">
            <BarChart3 className="h-6 w-6 text-[#4A111A]/60 dark:text-[#FFF0DC]/50 mb-2" />
            <span>Telemetry volume baseline accumulating...</span>
          </div>
        )}
      </div>
    </div>
  );
};
