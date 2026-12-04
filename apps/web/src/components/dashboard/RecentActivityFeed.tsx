import React from 'react';
import { ArrowRight, Clock } from 'lucide-react';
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
          return 'bg-[#FF4545]';
        case 'HIGH':
          return 'bg-[#FF762E]';
        case 'MEDIUM':
          return 'bg-[#F5B83D]';
        case 'LOW':
          return 'bg-[#4C9BFF]';
        default:
          return 'bg-[#4C9BFF]';
      }
    }
    return item.status === 'SUCCESS' ? 'bg-[#27C58B]' : 'bg-[#4C9BFF]';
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
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <Clock className="w-[18px] h-[18px] text-muted-foreground" strokeWidth={1.75} />
            <span>Recent Activity Stream</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Real-time audit log &amp; triage event stream
          </p>
        </div>

        {onViewActivity && (
          <button
            onClick={onViewActivity}
            className="h-7 px-3 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-xs font-mono font-medium text-foreground flex items-center gap-1.5 transition-colors duration-150 shrink-0 cursor-pointer"
          >
            <span>Log</span>
            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Chronological Vertical Timeline Feed */}
      <div
        className="divide-y divide-[var(--line)] flex-1 overflow-y-auto max-h-[220px] pr-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] rounded-lg"
        tabIndex={0}
        role="region"
        aria-label="Recent activity feed"
      >
        {items.length === 0 ? (
          <div className="py-10 text-center space-y-1">
            <Clock className="w-6 h-6 text-muted-foreground/60 mx-auto" strokeWidth={1.75} />
            <p className="text-xs font-medium text-foreground">No recent activity</p>
            <p className="text-[11px] text-muted-foreground">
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
                  <div className="text-xs font-mono font-medium text-foreground truncate group-hover:text-[#E52D20] dark:group-hover:text-[#F04444] transition-colors">
                    {item.title}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground mt-0.5">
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
                className="w-full text-left flex items-start gap-3 py-2.5 px-2 rounded-lg hover:bg-[var(--card-subtle)]/50 transition-colors duration-150 cursor-pointer group"
              >
                {inner}
              </button>
            ) : (
              <div
                key={item.id}
                className="flex items-start gap-3 py-2.5 px-2 rounded-lg"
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
