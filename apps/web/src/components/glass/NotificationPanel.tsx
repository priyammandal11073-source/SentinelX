import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  AlertTriangle,
  Server,
  ShieldCheck,
  Clock,
  ExternalLink,
  CheckCheck,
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
  category?: 'soc' | 'account-security';
}

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkRead?: (id: string) => void;
  onMarkAllRead?: () => void;
  onNavigateToAlerts?: () => void;
  onNavigateToEndpoints?: () => void;
  onNavigateToAccountSecurity?: () => void;
}

function formatRelative(timestamp: string): string {
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) return timestamp;
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigateToAlerts,
  onNavigateToEndpoints,
  onNavigateToAccountSecurity,
}) => {
  const isReduced = useReducedMotionPreference();
  const accessibleDropdown = getAccessibleVariants(dropdownVariants, isReduced);
  const panelRef = useLiquidGlassRef<HTMLDivElement>('menu', isOpen);
  const unreadCount = notifications.filter((n) => !n.read).length;

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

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
            <div
              ref={panelRef}
              data-lg-adaptive="true"
              role="dialog"
              aria-modal="false"
              aria-label="Security notifications"
              className="lg rounded-2xl border border-[var(--line-strong)] bg-[var(--card)] shadow-[var(--glass-shadow-prominent)] overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-[18px] w-[18px] text-foreground" strokeWidth={1.75} />
                  <h3 className="text-xs font-semibold text-foreground">
                    Security notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="text-[11px] py-0 px-1.5 font-mono text-severity-critical bg-severity-critical/10 rounded-md">
                      {unreadCount} unread
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {unreadCount > 0 && onMarkAllRead && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-surface-muted transition-colors inline-flex items-center gap-1 cursor-pointer"
                      title="Mark all notifications read"
                    >
                      <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Clear</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer"
                    title="Close"
                    aria-label="Close notifications"
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              {/* Notification List */}
              <div className="max-h-96 overflow-y-auto divide-y divide-border">
                {notifications.length === 0 ? (
                  <div className="py-10 px-4 text-center space-y-1.5">
                    <ShieldCheck className="h-6 w-6 text-status-online mx-auto" strokeWidth={1.75} />
                    <p className="text-xs font-medium text-foreground">No active notifications</p>
                    <p className="text-[11px] text-muted-foreground">
                      Incoming high-severity alerts and endpoint status changes appear here in real time.
                    </p>
                  </div>
                ) : (
                  notifications.map((n) => {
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
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isCritical ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-severity-critical shrink-0" />
                            ) : isHigh ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-severity-high shrink-0" />
                            ) : isWarning ? (
                              <Server className="h-3.5 w-3.5 text-severity-medium shrink-0" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5 text-status-online shrink-0" />
                            )}
                            <span className={cn('font-medium truncate', !n.read ? 'text-foreground' : 'text-muted-foreground')}>
                              {n.title}
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground font-mono shrink-0 flex items-center gap-1">
                            <Clock className="h-2.5 w-2.5" />
                            {formatRelative(n.timestamp)}
                          </span>
                        </div>

                        <p className="text-[11px] text-muted-foreground leading-relaxed pl-5 select-text">
                          {n.description}
                        </p>

                        <div className="flex items-center justify-between pl-5 pt-0.5">
                          {n.source ? (
                            <span className="font-mono text-[10px] text-muted-foreground bg-surface border border-border px-1.5 py-0.5 rounded select-text">
                              Host: {n.source}
                            </span>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onMarkRead?.(n.id);
                              onClose();
                              if (n.category === 'account-security') {
                                onNavigateToAccountSecurity?.();
                              } else if (isCritical || isHigh) {
                                onNavigateToAlerts?.();
                              } else {
                                onNavigateToEndpoints?.();
                              }
                            }}
                            className="text-[11px] text-primary hover:underline inline-flex items-center gap-1 font-medium cursor-pointer"
                          >
                            Investigate <ExternalLink className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-border bg-surface px-4 py-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToAlerts?.();
                  }}
                  className="text-primary hover:underline font-medium cursor-pointer"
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
