import React from 'react';
import { ArrowRight, Clock } from '../icons';
import { SecurityActivityItem } from '../../types/dashboard';
import { cn } from '../../lib/utils';

interface RecentActivityFeedProps {
  activity: SecurityActivityItem[];
  onSelectAlert?: (alertId: string) => void;
  onViewActivity?: () => void;
  className?: string;
}

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  activity,
  onSelectAlert,
  onViewActivity,
  className,
}) => {
  const items: SecurityActivityItem[] = activity;

  const getSeverityDot = (item: SecurityActivityItem) => {
    if (item.type === 'ALERT') {
      switch (item.severity) {
        case 'CRITICAL':
          return 'bg-[#790B13]';
        case 'HIGH':
          return 'bg-[#4A111A]';
        case 'MEDIUM':
          return 'bg-[#2B090E] dark:bg-[#FFF0DC]/75';
        case 'LOW':
          return 'bg-[#171416]/50 dark:bg-[#FFF0DC]/45';
        default:
          return 'bg-[#4A111A]';
      }
    }
    return item.status === 'SUCCESS' ? 'bg-[#171416] dark:bg-[#FFF0DC]' : 'bg-[#790B13]';
  };

  const formatRelativeTime = (timestamp: string) => {
    const diffSec = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  };

  return (
    <div className={cn('soc-card flex flex-col justify-between h-full space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--line)] pb-3.5">
        <div>
          <h3 className="text-[14px] sm:text-[15px] font-semibold text-foreground tracking-[-0.015em] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#4A111A]/75 dark:text-[#FFF0DC]/70" strokeWidth={1.75} />
            <span>Recent Activity Stream</span>
          </h3>
          <p className="text-[12px] text-[#4A111A]/70 dark:text-[#FFF0DC]/55 mt-0.5">
            Real-time audit log &amp; triage event stream
          </p>
        </div>

        {onViewActivity && (
          <button
            type="button"
            onClick={onViewActivity}
            className="group h-8 px-3 rounded-[8px] border border-[#4A111A]/14 dark:border-[#FFF0DC]/12 bg-[#FFF0DC] dark:bg-[#0B090A] hover:bg-[#4A111A]/[0.06] dark:hover:bg-[#FFF0DC]/[0.08] text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-[background-color,border-color,color] duration-150 shrink-0 cursor-pointer"
          >
            <span>Log</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#4A111A]/65 dark:text-[#FFF0DC]/55 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#790B13] dark:group-hover:text-[#FFF0DC]" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Chronological Vertical Timeline Feed */}
      <div
        className="divide-y divide-[#4A111A]/8 dark:divide-[#FFF0DC]/[0.06] flex-1 overflow-y-auto max-h-[220px] pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC] rounded-lg"
        tabIndex={0}
        role="region"
        aria-label="Recent activity feed"
      >
        {items.length === 0 ? (
          <div className="py-10 text-center space-y-1">
            <Clock className="w-5 h-5 text-[#4A111A]/45 dark:text-[#FFF0DC]/35 mx-auto" strokeWidth={1.75} />
            <p className="text-xs font-medium text-foreground">No recent activity</p>
            <p className="text-[11px] text-[#4A111A]/65 dark:text-[#FFF0DC]/50">
              Alerts and analyst audit actions will appear here as they happen.
            </p>
          </div>
        ) : (
          items.slice(0, 6).map((item) => {
            const isClickable = item.type === 'ALERT' && onSelectAlert;
            const inner = (
              <>
                <div className="mt-1.5 shrink-0 flex items-center justify-center">
                  <span className={cn('w-2 h-2 rounded-full', getSeverityDot(item))} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-medium text-foreground truncate group-hover:text-[#790B13] dark:group-hover:text-[#FFF0DC] transition-colors">
                    {item.title}
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#4A111A]/65 dark:text-[#FFF0DC]/50 mt-0.5 tabular-nums">
                    <span className="truncate">{item.actor}</span>
                    {item.target && (
                      <>
                        <span>&bull;</span>
                        <span className="truncate text-foreground/80">{item.target}</span>
                      </>
                    )}
                    <span>&bull;</span>
                    <span className="shrink-0">{formatRelativeTime(item.timestamp)}</span>
                  </div>
                </div>
              </>
            );

            return isClickable ? (
              <button
                type="button"
                key={item.id}
                onClick={() => onSelectAlert(item.id)}
                className="w-full text-left flex items-start gap-3 py-2.5 px-2 rounded-[8px] hover:bg-[#4A111A]/[0.04] dark:hover:bg-[#FFF0DC]/[0.04] transition-colors duration-150 cursor-pointer group"
              >
                {inner}
              </button>
            ) : (
              <div
                key={item.id}
                className="flex items-start gap-3 py-2.5 px-2 rounded-[8px]"
              >
                {inner}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
