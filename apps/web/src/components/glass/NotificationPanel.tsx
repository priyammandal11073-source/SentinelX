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
} from '../icons';
import { dropdownVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
import { cn } from '../../lib/utils';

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
            className="absolute right-4 top-[72px] w-80 sm:w-96 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              role="dialog"
              aria-modal="false"
              aria-label="Security notifications"
              className="rounded-2xl border border-[#4A111A]/15 dark:border-[#FFF0DC]/12 bg-[#FFF0DC] dark:bg-[#171416] shadow-[0_18px_46px_-8px_rgba(11,9,10,0.22)] dark:shadow-[0_24px_56px_-12px_rgba(11,9,10,0.72)] overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#4A111A]/10 dark:border-[#FFF0DC]/[0.08] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-foreground" strokeWidth={1.75} />
                  <h3 className="text-[12.5px] font-semibold text-foreground">
                    Security notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="text-[10.5px] py-0.5 px-1.5 font-mono font-semibold tabular-nums text-[#FFF0DC] bg-[#790B13] rounded-[6px]">
                      {unreadCount} unread
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {unreadCount > 0 && onMarkAllRead && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="rounded-[7px] px-2 py-1 text-[11px] font-medium text-[#4A111A]/75 dark:text-[#FFF0DC]/65 hover:text-foreground hover:bg-[#4A111A]/[0.06] dark:hover:bg-[#FFF0DC]/[0.08] transition-colors inline-flex items-center gap-1 cursor-pointer"
                      title="Mark all notifications read"
                    >
                      <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>Clear</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-[7px] p-1.5 text-[#4A111A]/70 dark:text-[#FFF0DC]/60 hover:text-foreground hover:bg-[#4A111A]/[0.06] dark:hover:bg-[#FFF0DC]/[0.08] transition-colors cursor-pointer"
                    title="Close"
                    aria-label="Close notifications"
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              {/* Notification List */}
              <div className="max-h-96 overflow-y-auto divide-y divide-[#4A111A]/8 dark:divide-[#FFF0DC]/[0.06]">
                {notifications.length === 0 ? (
                  <div className="py-10 px-4 text-center space-y-1.5">
                    <ShieldCheck className="h-6 w-6 text-[#4A111A]/60 dark:text-[#FFF0DC]/60 mx-auto" strokeWidth={1.75} />
                    <p className="text-xs font-medium text-foreground">No active notifications</p>
                    <p className="text-[11px] text-[#4A111A]/65 dark:text-[#FFF0DC]/50">
                      Incoming high-severity alerts and endpoint status changes appear here in real time.
                    </p>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                    {notifications.map((n) => {
                      const isCritical = n.type === 'critical';
                      const isHigh = n.type === 'high';
                      const isWarning = n.type === 'warning';

                      return (
                        <motion.div
                          key={n.id}
                          layout={isReduced ? false : 'position'}
                          initial={isReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={isReduced ? { opacity: 0 } : { opacity: 0, x: 16, scale: 0.98 }}
                          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                          className={cn(
                            'p-3 transition-colors text-xs space-y-1',
                            !n.read
                              ? 'bg-[#4A111A]/[0.04] dark:bg-[#2B090E]/35'
                              : 'hover:bg-[#4A111A]/[0.03] dark:hover:bg-[#FFF0DC]/[0.03]'
                          )}
                        >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isCritical ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-[#790B13] dark:text-[#FFF0DC] shrink-0" strokeWidth={1.75} />
                            ) : isHigh ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-[#790B13] dark:text-[#FFF0DC]/85 shrink-0" strokeWidth={1.75} />
                            ) : isWarning ? (
                              <Server className="h-3.5 w-3.5 text-[#4A111A] dark:text-[#FFF0DC]/70 shrink-0" strokeWidth={1.75} />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5 text-[#4A111A]/75 dark:text-[#FFF0DC]/60 shrink-0" strokeWidth={1.75} />
                            )}
                            <span className={cn('font-medium truncate', !n.read ? 'text-foreground' : 'text-[#4A111A]/70 dark:text-[#FFF0DC]/60')}>
                              {n.title}
                            </span>
                          </div>
                          <span className="text-[10px] text-[#4A111A]/60 dark:text-[#FFF0DC]/45 font-mono tabular-nums shrink-0 flex items-center gap-1">
                            <Clock className="h-2.5 w-2.5" />
                            {formatRelative(n.timestamp)}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#4A111A]/75 dark:text-[#FFF0DC]/60 leading-relaxed pl-5 select-text">
                          {n.description}
                        </p>

                        <div className="flex items-center justify-between pl-5 pt-0.5">
                          {n.source ? (
                            <span className="font-mono text-[10px] text-[#4A111A]/75 dark:text-[#FFF0DC]/65 bg-[#4A111A]/[0.05] dark:bg-[#0B090A] border border-[#4A111A]/12 dark:border-[#FFF0DC]/10 px-1.5 py-0.5 rounded-[5px] select-text">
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
                            className="text-[11px] text-[#790B13] dark:text-[#FFF0DC] hover:underline inline-flex items-center gap-1 font-medium cursor-pointer"
                          >
                            Investigate <ExternalLink className="h-2.5 w-2.5" />
                          </button>
                        </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-[#4A111A]/10 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC]/45 dark:bg-[#0B090A]/80 px-4 py-2.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToAlerts?.();
                  }}
                  className="text-[#790B13] dark:text-[#FFF0DC] hover:underline font-medium cursor-pointer"
                >
                  View all security alerts →
                </button>
                <span className="text-[#4A111A]/60 dark:text-[#FFF0DC]/45 font-mono text-[10px]">Real-time feed</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
