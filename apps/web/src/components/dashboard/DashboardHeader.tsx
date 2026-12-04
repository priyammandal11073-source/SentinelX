import React from 'react';
import { Plus } from 'lucide-react';
import { AnimatedTabs } from '../common/AnimatedTabs';
import { SocPageHeader } from '../common/SocPageHeader';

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
}) => {
  return (
    <SocPageHeader
      eyebrow="SOC overview"
      title="Security Operations Console"
      description="Real-time telemetry and incident command center"
      actions={
        <>
          <AnimatedTabs
            tabs={TIME_RANGES.map((r) => ({ id: r.value, label: r.label }))}
            activeId={timeRange}
            onChange={onTimeRangeChange}
            layoutId="dashboard-timerange-pill"
            ariaLabel="Time range selector"
            size="sm"
          />

          <button
            type="button"
            onClick={onCreateIncident}
            className="h-9 px-4 sm:px-5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap select-none shadow-xs transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="leading-none">New Incident</span>
          </button>
        </>
      }
    />
  );
};
