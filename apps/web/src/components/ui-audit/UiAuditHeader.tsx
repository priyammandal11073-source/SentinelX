import React from 'react';
import {
  RefreshCw,
  Clock,
  Layers,
  Wrench,
  History,
  AlertTriangle,
  CheckCircle2,
  ListFilter,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export type UiAuditTabId = 'overview' | 'issues' | 'proposals' | 'history';

interface UiAuditHeaderProps {
  activeTab: UiAuditTabId;
  onTabChange: (tab: UiAuditTabId) => void;
  lastTimestamp: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  totalIssuesCount: number;
  pendingProposalsCount: number;
  hasCriticalOrHigh: boolean;
}

export const UiAuditHeader: React.FC<UiAuditHeaderProps> = ({
  activeTab,
  onTabChange,
  lastTimestamp,
  onRefresh,
  isRefreshing,
  totalIssuesCount,
  pendingProposalsCount,
  hasCriticalOrHigh,
}) => {
  const formattedTimestamp = lastTimestamp
    ? new Date(lastTimestamp).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
    : 'No audit records';

  const tabs: Array<{ id: UiAuditTabId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'overview', label: 'Posture Overview', icon: Layers },
    { id: 'issues', label: 'Issue Explorer', icon: ListFilter, badge: totalIssuesCount },
    { id: 'proposals', label: 'Repair Proposal Centre', icon: Wrench, badge: pendingProposalsCount },
    { id: 'history', label: 'Audit Sessions & Backups', icon: History },
  ];

  return (
    <div className="relative z-10 space-y-4 pb-2">
      {/* Top Banner & Status Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          <div className="text-xs font-mono font-medium text-muted-foreground">
            Continuous Verification &amp; Self-Repair
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            UI Self-Audit &amp; Repair Center
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-muted-foreground font-mono max-w-3xl">
            Continuous WCAG 2.2 AA inspection, layout bounding verification, component-aware issue intelligence, and cryptographic self-repair workflows.
          </p>
        </div>

        {/* Global Actions & Status Badge */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Posture Badge */}
          <div
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-medium transition-colors select-none',
              hasCriticalOrHigh
                ? 'bg-rose-500/10 border-red-500/25 text-[var(--red)]'
                : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
            )}
          >
            {hasCriticalOrHigh ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Action Required</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Zero Critical Defects</span>
              </>
            )}
          </div>

          {/* Last Run Timestamp */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-muted-foreground text-xs font-mono">
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{formattedTimestamp}</span>
          </div>

          {/* Refresh Button */}
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh UI Audit Data"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-foreground text-xs font-mono font-medium whitespace-nowrap select-none transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 shrink-0', isRefreshing && 'animate-spin')} strokeWidth={1.75} />
            <span className="leading-none">Refresh</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Audit Center Navigation Tabs"
        className="relative flex flex-wrap items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] text-xs font-mono select-none gap-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'relative inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-mono font-medium whitespace-nowrap select-none leading-none transition-colors duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] cursor-pointer',
                isActive
                  ? 'bg-primary text-primary-foreground font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <span className="inline-flex items-center gap-2">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="leading-none">{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono shrink-0',
                      isActive
                        ? 'bg-white/15 text-primary-foreground'
                        : 'bg-[var(--card)] text-muted-foreground'
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

