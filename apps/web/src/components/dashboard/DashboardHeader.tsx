import React from 'react';
import { Plus } from 'lucide-react';
import { cn } from '../../lib/utils';

export type TimeRange = '1h' | '6h' | '24h' | '7d' | '30d';

interface DashboardHeaderProps {
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
  onCreateIncident: () => void;
  onOpenAuditLog?: () => void;
  isLoading?: boolean;
}

const TIME_RANGES: { label: string; value: TimeRange }[] = [
  { label: '1h', value: '1h' },
  { label: '6h', value: '6h' },
  { label: '24h', value: '24h' },
  { label: '7d', value: '7d' },
  { label: '30d', value: '30d' },
];

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  timeRange,
  onTimeRangeChange,
  onCreateIncident,
  isLoading,
}) => {

  return (
    <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
      {/* Left: Heading + Subtitle */}
      <div className="space-y-1">
        <div className="text-xs font-mono font-medium text-muted-foreground">
          SOC overview
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Security Operations Console
        </h1>

        <p className="text-xs sm:text-sm text-muted-foreground font-mono">
          Real-time telemetry and incident command center
        </p>
      </div>

      {/* Right: Rectangular time-range switcher + Quick Actions */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <div
          role="tablist"
          aria-label="Time range selector"
          className="relative flex items-center p-1 rounded-xl bg-[var(--card-subtle)] border border-[var(--line)] text-xs font-mono select-none"
        >
          {TIME_RANGES.map((r) => {
            const isActive = timeRange === r.value;
            return (
              <button
                key={r.value}
                role="tab"
                aria-selected={isActive}
                disabled={isLoading}
                onClick={() => onTimeRangeChange(r.value)}
                className={cn(
                  'relative px-3 py-1 text-xs font-medium rounded-lg whitespace-nowrap select-none leading-none inline-flex items-center justify-center transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] cursor-pointer active:scale-[0.98]',
                  isActive
                    ? 'bg-primary text-primary-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {r.label}
              </button>
            );
          })}
        </div>

        {/* Create Incident Button */}
        <button
          onClick={onCreateIncident}
          className="h-9 px-4 sm:px-5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap select-none shadow-xs transition-colors duration-150 active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span className="leading-none">New Incident</span>
        </button>
      </div>
    </div>
  );
};
