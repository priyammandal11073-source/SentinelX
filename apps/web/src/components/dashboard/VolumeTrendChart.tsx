import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BarChart3 } from 'lucide-react';
import { AlertTrendPoint } from '../../types/dashboard';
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
  const maxTrendValue = Math.max(...trends.map((t) => t.total), 1);

  return (
    <div className="glass-card flex flex-col justify-between h-full space-y-6">
      {/* Header Left + Header Right Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              Security Event &amp; Alert Volume
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              +12.4% vs window
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Real-time telemetry triage &amp; automated detection engine velocity
          </p>
        </div>

        {/* Right Controls: Segmented Pill Switcher + View Alerts Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Segmented Time-Range Pill Switcher */}
          <div className="flex items-center p-1 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-100/70 dark:bg-white/5 text-xs font-mono select-none">
            {(['24h', '7d', '30d'] as const).map((r) => {
              const isSelected = timeRange === r;
              return (
                <button
                  key={r}
                  onClick={() => onTimeRangeChange(r)}
                  className={cn(
                    'relative px-3 py-1 text-xs font-medium rounded-lg transition-all duration-150',
                    isSelected
                      ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950 font-semibold shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-foreground'
                  )}
                >
                  {r}
                </button>
              );
            })}
          </div>

          {onViewAlerts && (
            <button
              onClick={onViewAlerts}
              className="h-8 px-3 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-zinc-800/80 hover:bg-slate-50 dark:hover:bg-zinc-700 text-xs font-medium text-foreground flex items-center gap-1.5 transition-all shadow-xs"
            >
              <span>View Alerts</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
          )}
        </div>
      </div>

      {/* Chart Body with Background Track Bars & Horizontal Dashed Grid */}
      <div className="relative flex-1 min-h-[220px] sm:min-h-[260px] flex flex-col justify-end pt-4 pb-2">
        {/* Subtle Horizontal Dashed Grid Lines */}
        <div className="absolute inset-x-0 inset-y-4 flex flex-col justify-between pointer-events-none opacity-40 dark:opacity-20">
          <div className="border-b border-dashed border-slate-300 dark:border-white/20 w-full" />
          <div className="border-b border-dashed border-slate-300 dark:border-white/20 w-full" />
          <div className="border-b border-dashed border-slate-300 dark:border-white/20 w-full" />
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
                  <div className="absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center z-30 pointer-events-none">
                    <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md p-2.5 shadow-xl text-[10px] font-mono whitespace-nowrap space-y-1">
                      <div className="font-semibold text-foreground text-[11px]">{t.timestamp}</div>
                      <div className="text-sky-500 font-medium">{t.total} total detections</div>
                      <div className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 pt-1 border-t border-slate-100 dark:border-white/10">
                        <span className="text-rose-500 font-semibold">Crit: {t.CRITICAL}</span>
                        <span>&bull;</span>
                        <span className="text-amber-500 font-semibold">High: {t.HIGH}</span>
                        <span>&bull;</span>
                        <span>Med: {t.MEDIUM}</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-1.5 rotate-45 bg-white dark:bg-zinc-900 border-r border-b border-slate-200 dark:border-white/10 -mt-1" />
                  </div>

                  {/* Soft Background Track Bar */}
                  <div className="w-full h-full rounded-t-lg bg-slate-100/80 dark:bg-white/5 relative overflow-hidden flex items-end">
                    {/* Vibrant Animated Fill Bar */}
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${pct}%` }}
                      transition={{ type: 'spring', stiffness: 350, damping: 28, delay: idx * 0.03 }}
                      className={cn(
                        'w-full rounded-t-lg transition-colors duration-200 cursor-pointer',
                        isPeak
                          ? 'bg-sky-500 shadow-[0_0_12px_rgba(14,165,233,0.5)]'
                          : 'bg-sky-500/85 hover:bg-sky-400 group-hover:bg-sky-500'
                      )}
                    />
                  </div>

                  {/* Axis Label */}
                  <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-500 mt-2 truncate w-full text-center">
                    {t.timestamp.split(' ')[1] || t.timestamp}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="h-32 flex flex-col items-center justify-center text-xs text-slate-400 dark:text-zinc-500 font-mono">
            <BarChart3 className="h-6 w-6 text-slate-300 dark:text-zinc-600 mb-2" />
            <span>Telemetry volume baseline accumulating...</span>
          </div>
        )}
      </div>
    </div>
  );
};
