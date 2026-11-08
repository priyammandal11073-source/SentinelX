import React from 'react';
import {
  Bell,
  AlertTriangle,
  Server,
  ShieldCheck,
  Clock,
  ExternalLink,
  X,
} from 'lucide-react';
import { GlassSurface } from './GlassSurface';
import { GlassBadge } from './GlassBadge';
import { cn } from '../../lib/utils';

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

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-transparent"
      onClick={onClose}
    >
      <div
        className="absolute right-4 top-16 w-80 sm:w-96 animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <GlassSurface
          variant="floating"
          className="rounded-2xl border border-black/[0.1] dark:border-white/[0.15] shadow-glass-floating overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] px-4 py-3 bg-black/[0.02] dark:bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Security Notifications
              </h3>
              <GlassBadge variant="critical" className="text-[10px] py-0 px-1.5 font-mono font-bold">
                2 new
              </GlassBadge>
            </div>
            <button
              onClick={onClose}
              className="rounded-full p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white transition-all active:scale-[0.98]"
              title="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Notification List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {notifications.map((n) => {
              const isCritical = n.type === 'critical';
              const isHigh = n.type === 'high';
              const isWarning = n.type === 'warning';

              return (
                <div
                  key={n.id}
                  className={cn(
                    'p-3.5 transition-colors text-xs space-y-1.5',
                    !n.read
                      ? 'bg-blue-500/[0.05] dark:bg-blue-500/[0.1] hover:bg-blue-500/[0.08] dark:hover:bg-blue-500/[0.15]'
                      : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {isCritical ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                      ) : isHigh ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      ) : isWarning ? (
                        <Server className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <span className={cn('font-bold', !n.read ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300')}>
                        {n.title}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono font-semibold shrink-0 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {n.timestamp}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium leading-relaxed pl-5">
                    {n.description}
                  </p>

                  {n.source && (
                    <div className="flex items-center justify-between pl-5 pt-1">
                      <span className="font-mono text-[10px] text-slate-600 dark:text-slate-400 bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] px-1.5 py-0.5 rounded font-semibold">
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
                        className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-bold"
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
          <div className="flex items-center justify-between border-t border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] px-4 py-2.5 text-[11px]">
            <button
              onClick={() => {
                onClose();
                onNavigateToAlerts?.();
              }}
              className="text-blue-600 dark:text-blue-400 hover:underline font-bold"
            >
              View All Security Alerts →
            </button>
            <span className="text-slate-500 dark:text-slate-400 text-[10px] font-semibold">Real-time Feed</span>
          </div>
        </GlassSurface>
      </div>
    </div>
  );
};
