import React from 'react';
import { motion } from 'motion/react';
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
  // Fallback demo activities if API response is empty
  const items: SecurityActivityItem[] =
    activity.length > 0
      ? activity
      : [
          {
            id: 'act-1',
            type: 'ALERT',
            title: 'LSASS Memory Extraction blocked on WIN-SRV-DC01',
            actor: 'System Engine',
            target: 'WIN-SRV-DC01',
            status: 'NEW',
            severity: 'CRITICAL',
            timestamp: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
          },
          {
            id: 'act-2',
            type: 'AUDIT',
            title: 'Endpoint Agent Registered: SECENG-WS01',
            actor: 'admin',
            target: 'SECENG-WS01',
            status: 'SUCCESS',
            timestamp: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
          },
          {
            id: 'act-3',
            type: 'ALERT',
            title: 'Suspicious PowerShell Command Execution',
            actor: 'priyam11073',
            target: 'PROD-DB-CLUSTER-01',
            status: 'UNDER_INVESTIGATION',
            severity: 'HIGH',
            timestamp: new Date(Date.now() - 32 * 60 * 1000).toISOString(),
          },
          {
            id: 'act-4',
            type: 'ALERT',
            title: 'Inbound Port Scan from External IP',
            actor: 'Network Sensor',
            target: 'K8S-INGRESS-GW',
            status: 'RESOLVED',
            severity: 'MEDIUM',
            timestamp: new Date(Date.now() - 55 * 60 * 1000).toISOString(),
          },
          {
            id: 'act-5',
            type: 'AUDIT',
            title: 'Incident Containment Action Executed',
            actor: 'admin',
            target: 'INC-2026-004',
            status: 'SUCCESS',
            timestamp: new Date(Date.now() - 85 * 60 * 1000).toISOString(),
          },
        ];

  const getSeverityDot = (item: SecurityActivityItem) => {
    if (item.type === 'ALERT') {
      switch (item.severity) {
        case 'CRITICAL':
          return 'bg-[#FF4545] shadow-[0_0_8px_#FF4545]';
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
      <div className="flex items-center justify-between border-b border-border/60 dark:border-white/[0.06] pb-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#E52D20] dark:text-[#F04444]" />
            <span>Recent Activity Stream</span>
          </h3>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Real-time audit log &amp; triage event stream
          </p>
        </div>

        {onViewActivity && (
          <motion.button
            whileHover={{ scale: 1.05, y: -1 }}
            whileTap={{ scale: 0.95, y: 1 }}
            onClick={onViewActivity}
            className="group h-7 px-3 rounded-md border border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.04] hover:bg-surface-elevated text-xs font-mono font-medium text-[#E52D20] dark:text-[#F04444] flex items-center gap-1.5 transition-colors shadow-xs shrink-0 cursor-pointer"
          >
            <span className="transition-transform duration-150 group-hover:translate-x-0.5">Log</span>
            <ArrowRight className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-1" />
          </motion.button>
        )}
      </div>

      {/* Chronological Vertical Timeline Feed */}
      <div
        className="space-y-3 flex-1 overflow-y-auto max-h-[220px] pr-1 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/50 rounded-md"
        tabIndex={0}
        role="region"
        aria-label="Recent activity feed"
      >
        {items.slice(0, 6).map((item) => {
          const isClickable = item.type === 'ALERT' && onSelectAlert;
          return (
            <div
              key={item.id}
              onClick={() => isClickable && onSelectAlert(item.id)}
              className={cn(
                'flex items-start gap-3 p-2 rounded-lg border border-transparent hover:border-border/50 hover:bg-surface-elevated/50 dark:hover:bg-white/[0.03] transition-colors',
                isClickable && 'cursor-pointer group'
              )}
            >
              {/* Colored Severity / Status Dot */}
              <div className="mt-1.5 shrink-0 flex items-center justify-center">
                <span className={cn('w-2 h-2 rounded-full', getSeverityDot(item))} />
              </div>

              {/* Event Content & Relative Timestamp */}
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
            </div>
          );
        })}
      </div>
    </div>
  );
};
