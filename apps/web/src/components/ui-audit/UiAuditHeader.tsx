import React from 'react';
import {
  ShieldCheck,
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
import { LivePulse } from '../common/LivePulse';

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
    <header className="space-y-4 pb-2 border-b border-neutral-200 dark:border-neutral-800">
      {/* Top Banner & Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Administration & Operations
            </span>
            <span className="text-neutral-300 dark:text-neutral-700">•</span>
            <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <LivePulse />
              <span>Human-in-the-Loop Self-Repair Engine</span>
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>UI Self-Audit & Self-Repair Center</span>
          </h1>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-2xl">
            Continuous WCAG 2.2 AA inspection, layout bounding verification, component-aware issue intelligence, and cryptographic human-approved self-repair workflows.
          </p>
        </div>

        {/* Global Actions & Status Badge */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Posture Badge */}
          <div
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors',
              hasCriticalOrHigh
                ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
            )}
          >
            {hasCriticalOrHigh ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Action Required</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Zero Critical Defects</span>
              </>
            )}
          </div>

          {/* Last Run Timestamp */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 text-neutral-600 dark:text-neutral-400 text-xs font-mono">
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
            <span>{formattedTimestamp}</span>
          </div>

          {/* Refresh Button */}
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh UI Audit Data"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800/80 text-neutral-700 dark:text-neutral-200 text-xs font-medium transition-all shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isRefreshing && 'animate-spin text-blue-500')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav
        aria-label="Audit Center Navigation Tabs"
        className="flex items-center gap-1 overflow-x-auto pt-2 scrollbar-none"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all shrink-0 select-none relative',
                isActive
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25 font-semibold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800/50'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span
                  className={cn(
                    'px-1.5 py-0.2 rounded-full text-[10px] font-bold shrink-0',
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
};

