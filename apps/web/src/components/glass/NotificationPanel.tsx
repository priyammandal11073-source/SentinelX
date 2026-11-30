import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  AlertTriangle,
  Server,
  ShieldCheck,
  Clock,
  ExternalLink,
  X,
} from 'lucide-react';
import { dropdownVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { useLiquidGlassRef } from './LiquidGlassProvider';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  type: 'critical' | 'high' | 'warning' | 'info';
  source?: string;
  read: boolean;
}

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToAlerts?: () => void;
  onNavigateToEndpoints?: () => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  isOpen,
  onClose,
  onNavigateToAlerts,
  onNavigateToEndpoints,
}) => {
  // Sample live notifications for SOC awareness
  const notifications: NotificationItem[] = [
    {
      id: 'notif-1',
      title: 'Mimikatz Execution Detected',
      description: 'Host WIN-SEC-01 executed suspected LSASS memory dump command.',
      timestamp: 'Just now',
      type: 'critical',
      source: 'WIN-SEC-01',
      read: false,
    },
    {
      id: 'notif-2',
      title: 'Endpoint Status Degraded',
      description: 'Agent telemetry indicates spool backlog > 1,000 events on WIN-DB-02.',
      timestamp: '4m ago',
      type: 'warning',
      source: 'WIN-DB-02',
      read: false,
    },
    {
      id: 'notif-3',
      title: 'Suspicious PowerShell Download',
      description: 'DownloadString IEX observed in user session ID 2.',
      timestamp: '18m ago',
      type: 'high',
      source: 'WIN-CLIENT-09',
      read: true,
    },
    {
      id: 'notif-4',
      title: 'Detection Rules Cache Synced',
      description: 'Engine synchronized 14 offline Sigma/AST detection rules.',
      timestamp: '1h ago',
      type: 'info',
      read: true,
    },
  ];

  const isReduced = useReducedMotionPreference();
  const accessibleDropdown = getAccessibleVariants(dropdownVariants, isReduced);
  const panelRef = useLiquidGlassRef<HTMLDivElement>('ios', isOpen);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-transparent"
          onClick={onClose}
        >
          <motion.div
            key="notification-panel-dropdown"
            variants={accessibleDropdown}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ transformOrigin: 'top right' }}
            className="absolute right-4 top-20 w-80 sm:w-96 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div ref={panelRef} className="rounded-2xl border border-[var(--line-strong)] bg-[var(--card)] shadow-[var(--glass-shadow-prominent)] overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-[18px] w-[18px] text-foreground" strokeWidth={1.75} />
                  <h3 className="text-xs font-semibold text-foreground">
                    Security notifications
                  </h3>
                  <span className="text-[11px] py-0 px-1.5 font-mono text-severity-critical bg-severity-critical/10 rounded-md">
                    2 unread
                  </span>
                </div>
                <button
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-muted transition-colors"
                  title="Close"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>

              {/* Notification List */}
              <div className="max-h-96 overflow-y-auto divide-y divide-border">
                {notifications.map((n) => {
                  const isCritical = n.type === 'critical';
                  const isHigh = n.type === 'high';
                  const isWarning = n.type === 'warning';

                  return (
                    <div
                      key={n.id}
                      className={cn(
                        'p-3 transition-colors text-xs space-y-1',
                        !n.read ? 'bg-surface-elevated/70' : 'hover:bg-surface-elevated'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {isCritical ? (
                            <AlertTriangle className="h-3.5 w-3.5 text-severity-critical shrink-0" />
                          ) : isHigh ? (
                            <AlertTriangle className="h-3.5 w-3.5 text-severity-high shrink-0" />
                          ) : isWarning ? (
                            <Server className="h-3.5 w-3.5 text-severity-medium shrink-0" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5 text-status-online shrink-0" />
                          )}
                          <span className={cn('font-medium', !n.read ? 'text-foreground' : 'text-muted-foreground')}>
                            {n.title}
                          </span>
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono shrink-0 flex items-center gap-1">
                          <Clock className="h-2.5 w-2.5" />
                          {n.timestamp}
                        </span>
                      </div>

                      <p className="text-[11px] text-muted-foreground leading-relaxed pl-5">
                        {n.description}
                      </p>

                      {n.source && (
                        <div className="flex items-center justify-between pl-5 pt-0.5">
                          <span className="font-mono text-[10px] text-muted-foreground bg-surface border border-border px-1.5 py-0.5 rounded">
                            Host: {n.source}
                          </span>
                          <button
                            onClick={() => {
                              onClose();
                              if (isCritical || isHigh) {
                                onNavigateToAlerts?.();
                              } else {
                                onNavigateToEndpoints?.();
                              }
                            }}
                            className="text-[11px] text-primary hover:underline inline-flex items-center gap-1 font-medium"
                          >
                            Investigate <ExternalLink className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-border bg-surface px-4 py-2 text-[11px]">
                <button
                  onClick={() => {
                    onClose();
                    onNavigateToAlerts?.();
                  }}
                  className="text-primary hover:underline font-medium"
                >
                  View all security alerts →
                </button>
                <span className="text-muted-foreground text-[10px]">Real-time feed</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
